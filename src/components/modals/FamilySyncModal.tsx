import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Calendar,
  Check,
  Cloud,
  Copy,
  Home,
  KeyRound,
  LogOut,
  Pencil,
  RefreshCw,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Unlink,
  UserCheck,
  Users,
  X
} from 'lucide-react';
import { FamilyMember, FamilyWorkspaceInfo, Role } from '../../types';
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
    creatorProfile?: { name: string; role: Role; birthDate?: string }
  ) => Promise<void>;
  onJoinWorkspace: (
    inviteCode: string,
    joinProfile?: { name: string; role: Role; birthDate: string }
  ) => Promise<string | null>;
  onRotateInviteCode: () => Promise<void>;
  onLeaveWorkspace: () => Promise<void>;
  onRenameWorkspace?: (newName: string) => Promise<void>;
  onForceSyncNow: () => Promise<void>;
  onShowToast: (msg: string) => void;
}

const ROLE_OPTIONS: { value: Role; label: string; emoji: string }[] = [
  { value: 'أب', label: 'أب', emoji: '👨🏻' },
  { value: 'أم', label: 'أم', emoji: '👩🏻' },
  { value: 'جد', label: 'جد', emoji: '👴🏻' },
  { value: 'جدة', label: 'جدة', emoji: '👵🏻' }
];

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
  onClaimMemberProfile,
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
  const [setupTab, setSetupTab] = useState<'create' | 'join'>('create');

  // Create Family fields
  const [familyNameInput, setFamilyNameInput] = useState('بيت العيلة');
  const [creatorNameInput, setCreatorNameInput] = useState('');
  const [creatorRoleInput, setCreatorRoleInput] = useState<Role>('أب');
  const [creatorBirthDateInput, setCreatorBirthDateInput] = useState('');

  // Join Family fields
  const [joinNameInput, setJoinNameInput] = useState('');
  const [joinRoleInput, setJoinRoleInput] = useState<Role>('أم');
  const [joinBirthDateInput, setJoinBirthDateInput] = useState('');
  const [inviteCodeInput, setInviteCodeInput] = useState('');

  // Connected workspace state
  const [isEditingWorkspaceName, setIsEditingWorkspaceName] = useState(false);
  const [editWorkspaceNameInput, setEditWorkspaceNameInput] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    const defaultName =
      activeMember?.name ||
      authUser?.displayName?.split(' ')[0] ||
      authUser?.displayName ||
      '';
    setCreatorNameInput(defaultName);
    setCreatorRoleInput(activeMember?.role || 'أب');
    setCreatorBirthDateInput(activeMember?.birthDate || '');

    setJoinNameInput(authUser?.displayName?.split(' ')[0] || authUser?.displayName || '');
    setJoinRoleInput('أم');
    setJoinBirthDateInput('');
  }, [
    isOpen,
    activeMember?.id,
    activeMember?.name,
    activeMember?.role,
    activeMember?.birthDate,
    authUser?.displayName
  ]);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setBusyAction('signin');
    try {
      await onSignInGoogle();
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      if (msg.includes('GOOGLE_NATIVE_NO_ID_TOKEN')) {
        setErrorMsg('تعذر الحصول على رمز الدخول من Google. تأكد من تفعيل Google Sign-In في Firebase.');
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
    const trimmedCreator = creatorNameInput.trim();
    const trimmedFamily = familyNameInput.trim() || 'بيت العيلة';
    if (!trimmedCreator) {
      setErrorMsg('يرجى كتابة اسمك (مثلاً: عبد).');
      return;
    }
    if (!creatorBirthDateInput) {
      setErrorMsg('يرجى تحديد تاريخ الميلاد.');
      return;
    }
    setBusyAction('create');
    try {
      await onCreateWorkspace(trimmedFamily, {
        name: trimmedCreator,
        role: creatorRoleInput,
        birthDate: creatorBirthDateInput
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      if (msg.includes('unavailable') || msg.includes('offline')) {
        setErrorMsg('تعذر الوصول للسحابة حالياً، تأكد من اتصال الإنترنت وحاول مجدداً.');
      } else {
        setErrorMsg('حدث خطأ أثناء إنشاء بيت العيلة، حاول مجدداً.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanName = joinNameInput.trim();
    const cleanCode = inviteCodeInput.trim().toUpperCase();
    if (!cleanName) {
      setErrorMsg('يرجى كتابة اسمك (مثلاً: بشرى).');
      return;
    }
    if (!joinBirthDateInput) {
      setErrorMsg('يرجى تحديد تاريخ الميلاد.');
      return;
    }
    if (cleanCode.replace(/[^A-Z0-9]/g, '').length < 6) {
      setErrorMsg('يرجى إدخال كود الدعوة المرسل من شريكك.');
      return;
    }
    setBusyAction('join');
    try {
      const err = await onJoinWorkspace(cleanCode, {
        name: cleanName,
        role: joinRoleInput,
        birthDate: joinBirthDateInput
      });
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
        setErrorMsg('تعذر الانضمام لبيت العيلة، تأكد من كود الدعوة.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyCode = async () => {
    if (!workspace?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(workspace.inviteCode);
      setCopied(true);
      onShowToast('تم نسخ كود الدعوة ✓');
      setTimeout(() => setCopied(false), 2200);
    } catch {
      onShowToast(`كود الدعوة: ${workspace.inviteCode}`);
    }
  };

  const handleShareInvite = async () => {
    if (!workspace?.inviteCode) return;
    const shareText = `🏡 انضم معي إلى «${workspace.name}» في تطبيق دفتر العيلة!\nسجّل الدخول بحساب Google، ثم اختر «لدي كود دعوة» وأدخل الكود:\n🔑 ${workspace.inviteCode}`;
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
      title: 'تجديد كود الدعوة؟',
      message: 'سيتم إيقاف الكود القديم وإنشاء كود جديد.',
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
                {workspace ? 'بيت العيلة المتصل' : 'تسجيل الدخول وربط العيلة'}
              </h3>
              <p className="text-[11px] font-bold text-slate-500">
                {workspace
                  ? 'مزامنة فورية بين جوالات العيلة'
                  : 'حساب خاص لكل شريك مع مزامنة فورية'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-slate-700 hover:bg-amber-200 transition"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {errorMsg && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700">
            ⚠️ {errorMsg}
          </div>
        )}

        {authLoading ? (
          <div className="py-10 text-center space-y-2">
            <RefreshCw className="h-7 w-7 animate-spin text-[#1f6fe0] mx-auto" />
            <p className="text-xs font-bold text-slate-500">جارٍ التحقق من حالة الحساب...</p>
          </div>
        ) : !authUser ? (
          /* Step 1: Clean Google Sign-In Screen */
          <div className="space-y-4">
            <div className="rounded-[24px] border-2 border-[#e9dec4] bg-gradient-to-br from-[#fffaf0] via-blue-50/50 to-amber-50/70 p-5 text-center space-y-3">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-white border-2 border-amber-200 text-4xl shadow-sm">
                🏡
              </div>
              <div className="space-y-1">
                <h4 className="font-display text-base font-black text-[#1553b8]">
                  أهلاً بكم في دفتر العيلة
                </h4>
                <p className="text-xs font-bold text-slate-600 leading-relaxed">
                  سجّل دخولك بحساب Google، واختر صفتك (أب / أم) وتاريخ ميلادك، ثم شارك كود الدعوة مع شريكك لينضم فوراً!
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl border border-[#e9dec4] bg-white p-2.5 space-y-1">
                <div className="text-lg">1️⃣</div>
                <div className="text-[11px] font-black text-slate-800">دخول Google</div>
              </div>
              <div className="rounded-2xl border border-[#e9dec4] bg-white p-2.5 space-y-1">
                <div className="text-lg">2️⃣</div>
                <div className="text-[11px] font-black text-slate-800">البيانات والكود</div>
              </div>
              <div className="rounded-2xl border border-[#e9dec4] bg-white p-2.5 space-y-1">
                <div className="text-lg">3️⃣</div>
                <div className="text-[11px] font-black text-slate-800">انضمام الشريك</div>
              </div>
            </div>

            <button
              type="button"
              disabled={busyAction === 'signin'}
              onClick={handleGoogleSignIn}
              className="w-full flex items-center justify-center gap-2.5 rounded-2xl border-2 border-[#1f6fe0] bg-gradient-to-b from-[#3b8df7] to-[#1f6fe0] py-3.5 px-4 text-sm font-black text-white shadow-md hover:brightness-105 active:scale-[0.99] transition disabled:opacity-60"
            >
              {busyAction === 'signin' ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>جارٍ فتح تسجيل الدخول...</span>
                </>
              ) : (
                <>
                  <Cloud className="h-5 w-5" />
                  <span>تسجيل الدخول بحساب Google</span>
                </>
              )}
            </button>

            <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              <span>بيانات العيلة محمية ولا يراها إلا أفراد العائلة فقط</span>
            </div>
          </div>
        ) : !workspace ? (
          /* Step 2: 2-Tab Clean Profile Setup (Create Family OR Join with Code) */
          <div className="space-y-4">
            {/* Signed-in user bar */}
            <div className="flex items-center justify-between rounded-2xl border border-[#e9dec4] bg-white px-3.5 py-2.5 shadow-xs">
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

            {/* Clean Mode Tabs */}
            <div className="grid grid-cols-2 gap-2 rounded-2xl border-2 border-[#e9dec4] bg-[#fffaf0] p-1.5">
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setSetupTab('create');
                }}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-black transition ${
                  setupTab === 'create'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                <Home className="h-3.5 w-3.5" />
                <span>إنشاء بيت جديد</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setSetupTab('join');
                }}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-black transition ${
                  setupTab === 'join'
                    ? 'bg-[#1f6fe0] text-white shadow-xs'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>لدي كود دعوة</span>
              </button>
            </div>

            {setupTab === 'create' ? (
              <form
                onSubmit={handleCreate}
                className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/45 p-4 space-y-3"
              >
                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">اسمك</label>
                  <input
                    type="text"
                    maxLength={40}
                    value={creatorNameInput}
                    onChange={(e) => setCreatorNameInput(e.target.value)}
                    placeholder="مثال: عبد"
                    className="w-full rounded-xl border-2 border-emerald-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">صفتك في العيلة</label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {ROLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setCreatorRoleInput(opt.value)}
                        className={`flex flex-col items-center justify-center rounded-xl border-2 py-2 text-[11px] font-black transition ${
                          creatorRoleInput === opt.value
                            ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                            : 'border-emerald-200 bg-white text-slate-700 hover:border-emerald-400'
                        }`}
                      >
                        <span className="text-base">{opt.emoji}</span>
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="flex items-center gap-1 text-xs font-black text-slate-700 mb-1">
                    <Calendar className="h-3.5 w-3.5 text-emerald-700" />
                    <span>تاريخ الميلاد (المواليد)</span>
                  </label>
                  <input
                    type="date"
                    value={creatorBirthDateInput}
                    onChange={(e) => setCreatorBirthDateInput(e.target.value)}
                    className="w-full rounded-xl border-2 border-emerald-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">
                    اسم البيت العائلي
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={familyNameInput}
                    onChange={(e) => setFamilyNameInput(e.target.value)}
                    placeholder="مثال: بيت العيلة"
                    className="w-full rounded-xl border-2 border-emerald-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="toy-btn toy-btn-green w-full justify-center py-3 text-xs font-black"
                >
                  {busyAction === 'create' ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>جارٍ الإنشاء وإصدار الكود...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>إنشاء البيت وإصدار كود الدعوة</span>
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form
                onSubmit={handleJoin}
                className="rounded-2xl border-2 border-blue-200 bg-blue-50/45 p-4 space-y-3"
              >
                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">اسمك</label>
                  <input
                    type="text"
                    maxLength={40}
                    value={joinNameInput}
                    onChange={(e) => setJoinNameInput(e.target.value)}
                    placeholder="مثال: بشرى"
                    className="w-full rounded-xl border-2 border-blue-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">صفتك في العيلة</label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {ROLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setJoinRoleInput(opt.value)}
                        className={`flex flex-col items-center justify-center rounded-xl border-2 py-2 text-[11px] font-black transition ${
                          joinRoleInput === opt.value
                            ? 'border-[#1f6fe0] bg-[#1f6fe0] text-white shadow-xs'
                            : 'border-blue-200 bg-white text-slate-700 hover:border-blue-400'
                        }`}
                      >
                        <span className="text-base">{opt.emoji}</span>
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="flex items-center gap-1 text-xs font-black text-slate-700 mb-1">
                    <Calendar className="h-3.5 w-3.5 text-[#1553b8]" />
                    <span>تاريخ الميلاد (المواليد)</span>
                  </label>
                  <input
                    type="date"
                    value={joinBirthDateInput}
                    onChange={(e) => setJoinBirthDateInput(e.target.value)}
                    className="w-full rounded-xl border-2 border-blue-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">
                    كود الدعوة من شريكك
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={18}
                    value={inviteCodeInput}
                    onChange={(e) =>
                      setInviteCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))
                    }
                    placeholder="A7K9M2P4"
                    className="w-full rounded-xl border-2 border-blue-300 bg-white px-3 py-2.5 text-center font-mono text-base font-black tracking-widest text-[#1553b8] focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="toy-btn toy-btn-blue w-full justify-center py-3 text-xs font-black"
                >
                  {busyAction === 'join' ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>جارٍ الانضمام لبيت العيلة...</span>
                    </>
                  ) : (
                    <>
                      <KeyRound className="h-4 w-4" />
                      <span>انضمام فوري لأفراد العيلة</span>
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        ) : (
          /* Step 3: Connected Family Workspace + Prominent Invite Code */
          <div className="space-y-4">
            {unclaimedMembers.length > 0 && onClaimMemberProfile && (
              <div className="rounded-2xl border-2 border-amber-400 bg-gradient-to-br from-amber-50 to-orange-50/60 p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-black text-amber-950">
                  <UserCheck className="h-4 w-4 text-amber-700 shrink-0" />
                  <span>اختر بطاقتك في العيلة</span>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {unclaimedMembers.map((member) => (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => onClaimMemberProfile(member.id)}
                      className="flex items-center justify-between gap-2 rounded-xl border-2 border-amber-300 bg-white px-3.5 py-2 text-right hover:border-emerald-400 transition"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{member.emoji || '👤'}</span>
                        <span className="text-xs font-black text-slate-800">{member.name}</span>
                      </div>
                      <span className="rounded-lg bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800">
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
                        className="w-36 rounded-lg border border-emerald-300 bg-white px-2 py-1 text-xs font-black text-slate-800"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (onRenameWorkspace && editWorkspaceNameInput.trim()) {
                            await onRenameWorkspace(editWorkspaceNameInput.trim());
                          }
                          setIsEditingWorkspaceName(false);
                        }}
                        className="rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-black text-white"
                      >
                        حفظ
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 min-w-0">
                      <b className="text-sm font-black text-emerald-950 truncate">
                        {workspace.name}
                      </b>
                      {onRenameWorkspace && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditWorkspaceNameInput(workspace.name);
                            setIsEditingWorkspaceName(true);
                          }}
                          className="text-emerald-700 hover:text-emerald-900"
                          title="تعديل اسم البيت"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void onForceSyncNow()}
                  disabled={syncing}
                  className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-black text-emerald-800 hover:bg-emerald-50 transition"
                >
                  <RefreshCw className={`h-3 w-3 ${syncing ? 'animate-spin' : ''}`} />
                  <span>{syncing ? 'يزامن...' : 'تحديث'}</span>
                </button>
              </div>
              <div className="text-[11px] font-bold text-emerald-800/80">
                {lastSyncedLabel
                  ? `آخر مزامنة: ${lastSyncedLabel}`
                  : 'المزامنة الفورية مفعّلة مع السحابة ✓'}
              </div>
            </div>

            {/* Family Invite Code Card */}
            <div className="rounded-2xl border-2 border-blue-200 bg-blue-50/55 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-[#1553b8] flex items-center gap-1.5">
                  <KeyRound className="h-4 w-4" />
                  كود دعوة الشريك
                </span>
                <button
                  type="button"
                  onClick={handleRotate}
                  disabled={busyAction !== null}
                  className="text-[10px] font-black text-slate-500 hover:text-rose-600 transition"
                >
                  تجديد الكود
                </button>
              </div>

              <div className="rounded-xl border-2 border-dashed border-blue-300 bg-white py-3 text-center font-mono text-xl font-black tracking-widest text-[#1553b8] select-all">
                {workspace.inviteCode}
              </div>

              <p className="text-[11px] font-bold text-slate-600 leading-relaxed text-center">
                أرسل هذا الكود لشريكك (الأم / الأب) ليدخل به بعد تسجيل دخوله بجوجل وينضم فوراً لأفراد العائلة.
              </p>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="toy-btn toy-btn-secondary py-2 text-xs justify-center"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'تم النسخ' : 'نسخ الكود'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleShareInvite}
                  className="toy-btn toy-btn-blue py-2 text-xs justify-center"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>إرسال للشريك</span>
                </button>
              </div>
            </div>

            {/* Connected Members List */}
            {accountMembers.length > 0 && (
              <div className="rounded-2xl border border-[#e9dec4] bg-white p-3.5 space-y-2">
                <div className="text-xs font-black text-slate-700 flex items-center gap-1.5">
                  <Smartphone className="h-3.5 w-3.5 text-[#1553b8]" />
                  <span>أفراد العيلة ({accountMembers.length})</span>
                </div>
                <div className="space-y-1.5">
                  {accountMembers.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between rounded-xl bg-[#fffaf0] px-3 py-2 border border-amber-100"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{m.emoji || '👤'}</span>
                        <div>
                          <div className="text-xs font-black text-slate-800">{m.name}</div>
                          <div className="text-[10px] font-bold text-slate-500">
                            {m.role}
                            {m.birthDate ? ` · ${m.birthDate}` : ''}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                          m.linkedUid
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {m.linkedUid ? 'متصل ✓' : 'بانتظار الانضمام'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Footer Actions */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={handleLeave}
                disabled={busyAction !== null}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 py-2 text-xs font-black text-amber-900 hover:bg-amber-100 transition"
              >
                <Unlink className="h-3.5 w-3.5" />
                <span>فصل الجوال</span>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 py-2 text-xs font-black text-rose-700 hover:bg-rose-100 transition"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
