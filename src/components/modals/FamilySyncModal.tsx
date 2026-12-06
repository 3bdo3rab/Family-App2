import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Cloud,
  CloudOff,
  Check,
  Copy,
  KeyRound,
  LogOut,
  RefreshCw,
  Share2,
  Sparkles,
  Users,
  X,
  Home,
  Unlink,
  Smartphone,
  ShieldCheck,
  UserCheck,
  Pencil
} from 'lucide-react';
import { FamilyMember, FamilyWorkspaceInfo, Role } from '../../types';
import { formatMemberInviteCode } from '../../utils/familyAccounts';
import { confirmDelete } from '../common/ConfirmDialog';

interface FamilySyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  authUser: User | null;
  authLoading: boolean;
  workspace: FamilyWorkspaceInfo | null;
  syncing: boolean;
  lastSyncedLabel: string | null;
  activeMember?: FamilyMember | null;
  accountMembers?: FamilyMember[];
  unclaimedMembers?: FamilyMember[];
  activeUserId?: string;
  inviteTargetMember?: FamilyMember | null;
  onClaimMemberProfile?: (memberId: string) => void;
  onCopyMemberCode?: (member: FamilyMember) => void;
  onShareMemberInvite?: (member: FamilyMember) => void;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onCreateWorkspace: (
    familyName: string,
    creatorProfile?: { name: string; role: Role }
  ) => Promise<void>;
  onJoinWorkspace: (inviteCode: string) => Promise<string | null>;
  onRotateInviteCode: () => Promise<void>;
  onLeaveWorkspace: () => Promise<void>;
  onRenameWorkspace?: (newName: string) => Promise<void>;
  onForceSyncNow: () => Promise<void>;
  onShowToast: (msg: string) => void;
}

export const FamilySyncModal: React.FC<FamilySyncModalProps> = ({
  isOpen,
  onClose,
  authUser,
  authLoading,
  workspace,
  syncing,
  lastSyncedLabel,
  activeMember = null,
  accountMembers = [],
  unclaimedMembers = [],
  activeUserId,
  inviteTargetMember = null,
  onClaimMemberProfile,
  onCopyMemberCode,
  onShareMemberInvite,
  onSignInGoogle,
  onSignOut,
  onCreateWorkspace,
  onJoinWorkspace,
  onRotateInviteCode,
  onLeaveWorkspace,
  onRenameWorkspace,
  onForceSyncNow,
  onShowToast
}) => {
  const [familyNameInput, setFamilyNameInput] = useState('بيت العيلة');
  const [isEditingWorkspaceName, setIsEditingWorkspaceName] = useState(false);
  const [editWorkspaceNameInput, setEditWorkspaceNameInput] = useState('');
  const [creatorNameInput, setCreatorNameInput] = useState('');
  const [creatorRoleInput, setCreatorRoleInput] = useState<Role>('أب');
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedMemberId, setCopiedMemberId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const defaultName =
      activeMember?.name ||
      authUser?.displayName?.split(' ')[0] ||
      authUser?.displayName ||
      '';
    setCreatorNameInput(defaultName);
    setCreatorRoleInput(activeMember?.role || 'أب');
  }, [isOpen, activeMember?.id, activeMember?.name, activeMember?.role, authUser?.displayName]);

  if (!isOpen) return null;

  const invitableMembers = accountMembers.filter((m) => m.id !== activeUserId);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setBusyAction('signin');
    try {
      await onSignInGoogle();
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      if (msg.includes('GOOGLE_NATIVE_NO_ID_TOKEN')) {
        setErrorMsg('تعذر الحصول على رمز الدخول من Google. تأكد من إضافة بصمة SHA-1 وتفعيل Google Sign-In في Firebase.');
      } else if (!msg.includes('popup-closed-by-user') && !msg.toLowerCase().includes('cancel')) {
        setErrorMsg(
          msg
            ? `تعذر تسجيل الدخول بحساب Google، يرجى المحاولة مجدداً. (${msg})`
            : 'تعذر تسجيل الدخول بحساب Google، يرجى المحاولة مجدداً.'
        );
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmedFamily = familyNameInput.trim();
    const trimmedCreator = creatorNameInput.trim();
    if (!trimmedCreator) {
      setErrorMsg('يرجى كتابة اسمك في العيلة (مثلاً: عبد).');
      return;
    }
    if (!trimmedFamily) {
      setErrorMsg('يرجى كتابة اسم للبيت العائلي (مثلاً: بيت عبد وبشرى).');
      return;
    }
    setBusyAction('create');
    try {
      await onCreateWorkspace(trimmedFamily, {
        name: trimmedCreator,
        role: creatorRoleInput
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      if (msg.includes('unavailable') || msg.includes('offline')) {
        setErrorMsg('تعذر الوصول للسحابة حالياً، تأكد من اتصال الإنترنت وحاول مجدداً.');
      } else {
        setErrorMsg('حدث خطأ أثناء إنشاء البيت العائلي، حاول مجدداً.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const executeJoinWithCode = async (rawCode: string) => {
    setErrorMsg(null);
    const clean = rawCode.trim().toUpperCase();
    if (clean.replace(/[^A-Z0-9]/g, '').length < 6) {
      setErrorMsg('أدخل كود الدعوة الخاص بك (مثلاً: A7K9M2P4-B3K9).');
      return;
    }
    setBusyAction('join');
    try {
      const err = await onJoinWorkspace(clean);
      if (err) {
        setErrorMsg(err);
      } else {
        setInviteCodeInput('');
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      if (msg.includes('unavailable') || msg.includes('offline')) {
        setErrorMsg('تعذر الوصول للسحابة حالياً، تأكد من اتصال الإنترنت وحاول مجدداً.');
      } else {
        setErrorMsg('تعذر الانضمام للبيت العائلي، تأكد من كود الدعوة.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    await executeJoinWithCode(inviteCodeInput);
  };

  const handleCopyCode = async () => {
    if (!workspace?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(workspace.inviteCode);
      setCopied(true);
      onShowToast('تم نسخ كود الدعوة العائلي ✓');
      setTimeout(() => setCopied(false), 2200);
    } catch {
      onShowToast(`كود الدعوة: ${workspace.inviteCode}`);
    }
  };

  const handleShareInvite = async () => {
    if (!workspace?.inviteCode) return;
    const shareText = `🏡 انضم معي إلى «${workspace.name}» في تطبيق دفتر العيلة!\nافتح التطبيق وأدخل كود الدعوة:\n🔑 ${workspace.inviteCode}`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `دعوة إلى ${workspace.name}`,
          text: shareText
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    await handleCopyCode();
  };

  const handleLeave = async () => {
    const ok = await confirmDelete({
      title: 'فصل هذا الجوال عن البيت العائلي؟',
      itemName: workspace?.name,
      message: 'ستبقى بياناتك المحلية على جهازك، ويمكنك إعادة الربط لاحقاً بكود الدعوة.',
      confirmLabel: 'نعم، فصل الربط'
    });
    if (!ok) return;
    setBusyAction('leave');
    try {
      await onLeaveWorkspace();
    } finally {
      setBusyAction(null);
    }
  };

  const handleRotate = async () => {
    const ok = await confirmDelete({
      title: 'تغيير كود الدعوة؟',
      message: 'سيتم إيقاف الكود القديم وإنشاء كود جديد لدعوة أفراد العائلة.',
      confirmLabel: 'تجديد الكود'
    });
    if (!ok) return;
    setBusyAction('rotate');
    try {
      await onRotateInviteCode();
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3.5 backdrop-blur-xs animate-fade-in"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-[28px] border-4 border-white bg-[#fffdf8] p-5 shadow-2xl text-right space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-amber-200/80 pb-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-sm ${
                workspace
                  ? 'bg-gradient-to-b from-emerald-400 to-emerald-600'
                  : 'bg-gradient-to-b from-[#4a9aff] to-[#1f6fe0]'
              }`}
            >
              {workspace ? <Cloud className="h-5 w-5" /> : <Users className="h-5 w-5" />}
            </div>
            <div>
              <h3 className="font-display text-lg font-black text-[#1553b8]">
                مزامنة ودعوة أفراد العائلة
              </h3>
              <p className="text-[11px] font-bold text-slate-500">
                جوال لكل شخص بكود دعوة خاص مع صلاحيات كاملة للأب والأم
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-slate-700 hover:bg-amber-200 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Helpful Prompt for Sender who tapped "تجهيز كود الدعوة" before creating workspace */}
        {inviteTargetMember && !workspace && (
          <div className="rounded-2xl border-2 border-blue-200 bg-blue-50/70 p-3.5 space-y-1">
            <div className="flex items-center gap-2 text-xs font-black text-[#1553b8]">
              <KeyRound className="h-4 w-4 shrink-0" />
              <span>تجهيز كود دعوة خاص لـ «{inviteTargetMember.name}»</span>
            </div>
            <p className="text-xs font-bold text-slate-600 leading-relaxed">
              سجّل الدخول وأنشئ البيت العائلي مرة واحدة، وبعدها سيظهر كود الدعوة الخاص بـ «{inviteTargetMember.name}» فوراً لنسخه وإرساله لها.
            </p>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700">
            ⚠️ {errorMsg}
          </div>
        )}

        {authLoading ? (
          <div className="py-10 text-center space-y-2">
            <RefreshCw className="h-7 w-7 animate-spin text-[#1f6fe0] mx-auto" />
            <p className="text-xs font-bold text-slate-500">جارٍ التحقق من حالة الحساب السحابي...</p>
          </div>
        ) : !authUser ? (
          /* Step 1: Sign In with Google */
          <div className="space-y-4">
            <div className="rounded-2xl border-2 border-blue-100 bg-gradient-to-br from-blue-50/70 to-amber-50/50 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-black text-[#1553b8]">
                <Sparkles className="h-4 w-4 text-amber-500" />
                <span>كيف تعمل حسابات وأكواد الدعوة؟</span>
              </div>
              <ul className="space-y-1.5 text-xs font-bold text-slate-600 leading-relaxed">
                <li>1. سجّل الدخول بـ Google وأنشئ البيت العائلي ببطاقتك (أب / أم) مرة واحدة.</li>
                <li>2. أضف شريكك (مثلاً: بشرى — أم) فيظهر كود دعوتها الخاص على بطاقتها.</li>
                <li>3. تفتح التطبيق على جوالها وتدخل كود دعوتها فيفتح التطبيق بحسابها وتفاصيلها تلقائياً وبنفس صلاحيات الإدارة!</li>
              </ul>
            </div>

            <button
              type="button"
              disabled={busyAction === 'signin'}
              onClick={handleGoogleSignIn}
              className="toy-btn toy-btn-blue w-full justify-center py-3 text-sm"
            >
              {busyAction === 'signin' ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>جارٍ فتح تسجيل الدخول...</span>
                </>
              ) : (
                <>
                  <Cloud className="h-4 w-4" />
                  <span>تسجيل الدخول بحساب Google</span>
                </>
              )}
            </button>

            <p className="text-center text-[11px] font-bold text-slate-400">
              بيانات عائلتك محمية ومغلقة بالكامل — لا يراها إلا أفراد العيلة المدعوّون.
            </p>
          </div>
        ) : !workspace ? (
          /* Step 2: Join with Invite Code OR Create Family Workspace */
          <div className="space-y-4">
            {/* Signed-in badge */}
            <div className="flex items-center justify-between rounded-2xl border border-amber-200 bg-white px-3.5 py-2.5">
              <div className="min-w-0">
                <div className="text-xs font-black text-slate-800 truncate">
                  {authUser.displayName || 'مستخدم Google'}
                </div>
                <div className="text-[11px] font-bold text-slate-400 truncate">
                  {authUser.email}
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-black text-slate-600 hover:bg-rose-50 hover:text-rose-600 transition"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>خروج</span>
              </button>
            </div>

            {/* Option A: Join existing family workspace using personal invite code */}
            <form
              onSubmit={handleJoin}
              className="rounded-2xl border-2 border-blue-200 bg-blue-50/50 p-4 space-y-3"
            >
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#1553b8]" />
                <h4 className="text-sm font-black text-[#1553b8]">الدخول بكود الدعوة</h4>
              </div>
              <p className="text-[11px] font-bold text-slate-600 leading-relaxed">
                أدخل كود الدعوة الخاص بك ليفتح التطبيق بحسابك وتفاصيلك في بيت العيلة تلقائياً:
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  dir="ltr"
                  maxLength={18}
                  value={inviteCodeInput}
                  onChange={(e) =>
                    setInviteCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))
                  }
                  placeholder="A7K9M2P4-B3K9"
                  className="flex-1 rounded-xl border-2 border-blue-200 bg-white px-3 py-2 text-center font-mono text-sm font-black tracking-wider text-slate-800 focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="toy-btn toy-btn-blue px-4 py-2 text-xs"
                >
                  {busyAction === 'join' ? '...' : 'انضمام'}
                </button>
              </div>
            </form>

            {/* Option B: Create new family workspace + confirm personal profile in one step */}
            <form
              onSubmit={handleCreate}
              className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/50 p-4 space-y-3"
            >
              <div className="flex items-center gap-2">
                <Home className="h-4 w-4 text-emerald-700" />
                <h4 className="text-sm font-black text-emerald-950">إنشاء بيت عائلي جديد</h4>
              </div>
              <p className="text-[11px] font-bold text-emerald-800/80">
                أكمل بطاقتك واسم البيت مرة واحدة ليُربط حسابك بجوالك وتجهز أكواد الدعوة:
              </p>

              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  maxLength={40}
                  value={creatorNameInput}
                  onChange={(e) => setCreatorNameInput(e.target.value)}
                  placeholder="اسمك (مثلاً: عبد)"
                  className="col-span-2 rounded-xl border-2 border-emerald-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:border-emerald-500 focus:outline-none"
                />
                <select
                  value={creatorRoleInput}
                  onChange={(e) => setCreatorRoleInput(e.target.value as Role)}
                  className="rounded-xl border-2 border-emerald-200 bg-white px-2.5 py-2 text-xs font-black text-slate-800 focus:border-emerald-500 focus:outline-none"
                >
                  <option value="أب">أب</option>
                  <option value="أم">أم</option>
                  <option value="جد">جد</option>
                  <option value="جدة">جدة</option>
                </select>
              </div>

              <input
                type="text"
                maxLength={60}
                value={familyNameInput}
                onChange={(e) => setFamilyNameInput(e.target.value)}
                placeholder="اسم البيت (مثلاً: بيت عبد وبشرى)"
                className="w-full rounded-xl border-2 border-emerald-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:border-emerald-500 focus:outline-none"
              />

              <button
                type="submit"
                disabled={busyAction !== null}
                className="toy-btn toy-btn-green w-full justify-center py-2.5 text-xs"
              >
                {busyAction === 'create' ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    <span>جارٍ إنشاء البيت العائلي...</span>
                  </>
                ) : (
                  <span>إنشاء البيت وتجهيز أكواد الدعوة ✨</span>
                )}
              </button>
            </form>
          </div>
        ) : (
          /* Step 3: Connected Family Workspace */
          <div className="space-y-4">
            {/* One-time profile picker fallback if user joined with general code and >1 unclaimed adults exist */}
            {unclaimedMembers.length > 0 && onClaimMemberProfile && (
              <div className="rounded-2xl border-2 border-amber-400 bg-gradient-to-br from-amber-50 to-orange-50/60 p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-black text-amber-950">
                  <UserCheck className="h-4 w-4 text-amber-700 shrink-0" />
                  <span>اختر بطاقتك في العيلة لتثبيتها على هذا الجوال</span>
                </div>
                <p className="text-[11px] font-bold text-amber-900/80">
                  اضغط على اسمك مرة واحدة ليرتبط جوالك بملفك وتفاصيلك بشكل دائم:
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {unclaimedMembers.map((member) => (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => onClaimMemberProfile(member.id)}
                      className="flex items-center justify-between gap-2 rounded-xl border-2 border-amber-300 bg-white px-3.5 py-2.5 text-right hover:border-emerald-400 hover:bg-emerald-50/40 active:scale-[0.99] transition"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="text-2xl">{member.emoji || '👤'}</span>
                        <div>
                          <div className="text-sm font-black text-slate-800">{member.name}</div>
                          {member.role && (
                            <div className="text-[11px] font-bold text-[#1553b8]">{member.role}</div>
                          )}
                        </div>
                      </div>
                      <span className="rounded-lg bg-emerald-100 px-2.5 py-1 text-[11px] font-black text-emerald-800">
                        هذا أنا ✓
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Live Connection Banner */}
            <div className="rounded-2xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50/60 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="relative flex h-3 w-3 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
                  </span>
                  {isEditingWorkspaceName ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={editWorkspaceNameInput}
                        onChange={(e) => setEditWorkspaceNameInput(e.target.value)}
                        placeholder="اسم بيت العيلة..."
                        className="w-36 rounded-lg border border-emerald-300 bg-white px-2 py-1 text-xs font-black text-emerald-950 outline-none"
                      />
                      <button
                        type="button"
                        disabled={busyAction === 'rename'}
                        onClick={async () => {
                          if (!onRenameWorkspace || !editWorkspaceNameInput.trim()) return;
                          setBusyAction('rename');
                          try {
                            await onRenameWorkspace(editWorkspaceNameInput.trim());
                            setIsEditingWorkspaceName(false);
                          } finally {
                            setBusyAction(null);
                          }
                        }}
                        className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-black text-white"
                      >
                        حفظ
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsEditingWorkspaceName(false)}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-black text-slate-600"
                      >
                        إلغاء
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="text-sm font-black text-emerald-950 truncate">
                        {workspace.name}
                      </span>
                      {onRenameWorkspace && workspace.role === 'owner' && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditWorkspaceNameInput(workspace.name);
                            setIsEditingWorkspaceName(true);
                          }}
                          title="تعديل اسم بيت العيلة"
                          className="p-1 rounded-lg text-emerald-700 hover:bg-emerald-100 transition"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </>
                  )}
                </div>
                <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2 py-0.5 text-[10px] font-black text-emerald-800 shrink-0">
                  <ShieldCheck className="h-3 w-3 text-emerald-600" />
                  <span>صلاحية إدارة كاملة</span>
                </span>
              </div>

              <div className="flex items-center justify-between text-[11px] font-bold text-emerald-800/90">
                <span>
                  {syncing ? 'جارٍ المزامنة الآن...' : 'المزامنة الفورية مفعّلة ✓'}
                </span>
                {lastSyncedLabel && <span>آخر تحديث: {lastSyncedLabel}</span>}
              </div>
              <div className="text-[11px] font-bold text-emerald-900/75">
                الأب والأم يملكان نفس الصلاحية لإضافة الأطفال وإدارة بيانات البيت وإرسال أكواد الدعوة.
              </div>
            </div>

            {/* Personal Invite Codes for App-User Family Members (e.g. Mother) */}
            {invitableMembers.length > 0 && (
              <div className="rounded-2xl border-2 border-blue-200 bg-blue-50/40 p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-black text-[#1553b8]">
                  <KeyRound className="h-4 w-4 text-[#1f6fe0]" />
                  <span>أكواد الدعوة الخاصة لمستخدمي العيلة</span>
                </div>
                <p className="text-[11px] font-bold text-slate-600 leading-snug">
                  أعطِ الكود الخاص للشخص، وبمجرد إدخاله في التطبيق على جواله يفتح حسابه وتفاصيله تلقائياً:
                </p>
                <div className="space-y-2.5">
                  {invitableMembers.map((member) => {
                    const isHighlighted = inviteTargetMember?.id === member.id;
                    const isFemale =
                      member.role === 'أم' || member.role === 'جدة' || member.role === 'ابنة';
                    const personalCode = formatMemberInviteCode(
                      workspace.inviteCode,
                      member.inviteTag
                    );
                    return (
                      <div
                        key={member.id}
                        className={`rounded-xl border-2 bg-white p-3 space-y-2 ${
                          isHighlighted
                            ? 'border-emerald-400 ring-2 ring-emerald-200/70'
                            : 'border-amber-200/80'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xl shrink-0">{member.emoji || '👤'}</span>
                            <div className="min-w-0">
                              <div className="text-xs font-black text-slate-800 truncate">
                                {member.name} {member.role ? `(${member.role})` : ''}
                              </div>
                              <div className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                                {member.linkedUid ? (
                                  <span className="text-emerald-700 flex items-center gap-1">
                                    <Smartphone className="h-3 w-3" />{' '}
                                    {isFemale ? 'متصلة من جوالها ✓' : 'متصل من جواله ✓'}
                                  </span>
                                ) : (
                                  <span>بانتظار الدخول بالكود</span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div
                          dir="ltr"
                          className="rounded-xl border border-dashed border-blue-300 bg-blue-50/60 py-1.5 px-3 text-center font-mono text-base font-black tracking-wider text-[#1553b8] select-all"
                        >
                          {personalCode}
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onCopyMemberCode?.(member);
                              setCopiedMemberId(member.id);
                              setTimeout(() => {
                                setCopiedMemberId((prev) => (prev === member.id ? null : prev));
                              }, 2000);
                            }}
                            className="inline-flex items-center justify-center gap-1 rounded-xl border-2 border-blue-200 bg-blue-50/70 px-2.5 py-1.5 text-xs font-black text-[#1553b8] hover:bg-blue-100 active:scale-95 transition"
                          >
                            {copiedMemberId === member.id ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            <span>{copiedMemberId === member.id ? 'تم النسخ' : 'نسخ الكود'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onShareMemberInvite?.(member)}
                            className="inline-flex items-center justify-center gap-1 rounded-xl border-2 border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-black text-emerald-800 hover:bg-emerald-100 active:scale-95 transition"
                          >
                            <Share2 className="h-3.5 w-3.5" />
                            <span>مشاركة الكود</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* General Workspace Invite Code Card */}
            <div className="rounded-2xl border-2 border-amber-200 bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-700 flex items-center gap-1.5">
                  <KeyRound className="h-4 w-4 text-amber-600" />
                  كود الدعوة العام لبيت العيلة
                </span>
                {workspace.role === 'owner' && (
                  <button
                    type="button"
                    disabled={busyAction === 'rotate'}
                    onClick={handleRotate}
                    className="text-[11px] font-black text-[#1f6fe0] hover:underline"
                  >
                    تجديد الكود
                  </button>
                )}
              </div>

              <div
                dir="ltr"
                className="rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/60 py-2.5 text-center font-mono text-2xl font-black tracking-[0.22em] text-[#1553b8] select-all"
              >
                {workspace.inviteCode}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-blue-200 bg-blue-50 py-2 text-xs font-black text-[#1553b8] hover:bg-blue-100 active:scale-95 transition"
                >
                  {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                  <span>{copied ? 'تم النسخ' : 'نسخ الكود'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleShareInvite}
                  className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-emerald-200 bg-emerald-50 py-2 text-xs font-black text-emerald-800 hover:bg-emerald-100 active:scale-95 transition"
                >
                  <Share2 className="h-4 w-4" />
                  <span>مشاركة الكود</span>
                </button>
              </div>
            </div>

            {/* Force Push Local Data Now */}
            <button
              type="button"
              disabled={syncing}
              onClick={onForceSyncNow}
              className="toy-btn toy-btn-blue w-full justify-center py-2.5 text-xs"
            >
              <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
              <span>مزامنة جميع البيانات الآن</span>
            </button>

            {/* Account Footer Controls */}
            <div className="flex items-center justify-between border-t border-amber-200/80 pt-3">
              <div className="text-[11px] font-bold text-slate-500 truncate max-w-[52%]">
                {authUser.email}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleLeave}
                  className="flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-black text-amber-900 hover:bg-amber-100 transition"
                >
                  <Unlink className="h-3.5 w-3.5" />
                  <span>فصل الجوال</span>
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-black text-rose-700 hover:bg-rose-100 transition"
                >
                  <CloudOff className="h-3.5 w-3.5" />
                  <span>خروج</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
