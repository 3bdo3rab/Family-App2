import React, { useState } from 'react';
import { FamilyMember, Memory } from '../../types';
import {
  Plus,
  Users2,
  Calendar,
  Sparkles,
  Edit3,
  Check,
  KeyRound,
  Copy,
  Share2,
  Smartphone,
  Baby,
  Clock
} from 'lucide-react';
import { formatDisplayDate, useDisplayPrefs } from '../../utils/formatPrefs';
import { formatMemberInviteCode, isMemberAppUser } from '../../utils/familyAccounts';

interface FamilyPageProps {
  members: FamilyMember[];
  memories: Memory[];
  activeUserId?: string;
  cloudConnected?: boolean;
  workspaceInviteCode?: string | null;
  onCopyMemberCode?: (member: FamilyMember) => void;
  onInviteMember?: (member: FamilyMember) => void;
  onOpenAddMember: (memberId?: string) => void;
  onOpenUsersPage?: () => void;
  onShowToast: (msg: string) => void;
}

export const FamilyPage: React.FC<FamilyPageProps> = ({
  members,
  memories,
  activeUserId,
  cloudConnected = false,
  workspaceInviteCode = null,
  onCopyMemberCode,
  onInviteMember,
  onOpenAddMember,
  onOpenUsersPage
}) => {
  const { numeralStyle, dateDisplayMode, hijriAdjustment } = useDisplayPrefs();
  const [copiedMemberId, setCopiedMemberId] = useState<string | null>(null);

  const getAgeText = (birthDateStr: string) => {
    if (!birthDateStr) return '—';
    const birth = new Date(birthDateStr + 'T12:00:00');
    const now = new Date();
    let months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
    if (now.getDate() < birth.getDate()) months -= 1;
    if (months < 1) return 'مولود جديد';
    if (months < 12) return `${months} أشهر`;
    const years = Math.floor(months / 12);
    const rem = months % 12;
    return `${years} ${years === 1 ? 'سنة' : 'سنوات'}${rem ? ` و ${rem} أشهر` : ''}`;
  };

  const accountMembers = members.filter(isMemberAppUser);
  const familyOnlyMembers = members.filter((m) => !isMemberAppUser(m));

  const renderMemberCard = (member: FamilyMember) => {
    const hasAccount = isMemberAppUser(member);
    const isMyDeviceAccount = hasAccount && activeUserId === member.id;
    const isFemaleRole = member.role === 'أم' || member.role === 'جدة' || member.role === 'ابنة';
    const memberMemoriesCount = memories.filter((m) => m.child === member.name).length;
    const personalCode =
      hasAccount && !isMyDeviceAccount && workspaceInviteCode
        ? formatMemberInviteCode(workspaceInviteCode, member.inviteTag)
        : '';
    const birthDateFormatted = member.birthDate
      ? formatDisplayDate(member.birthDate, {
          mode: dateDisplayMode,
          hijriAdjustment,
          numeralStyle
        })
      : 'غير محدد';

    return (
      <div
        key={member.id}
        onClick={() => onOpenAddMember(member.id)}
        className={`group relative cursor-pointer rounded-[24px] border-4 p-4 text-center shadow-[0_0_0_1px_#e9dec4,0_10px_20px_rgba(120,95,40,0.1)] transition hover:-translate-y-1 hover:shadow-xl ${
          isMyDeviceAccount
            ? 'border-[#1f6fe0] bg-gradient-to-b from-[#eef5ff] to-[#fffaf0]'
            : 'border-white bg-[#fffaf0]'
        }`}
      >
        {/* Avatar Bubble */}
        <div className="mx-auto flex h-18 w-18 items-center justify-center overflow-hidden rounded-full bg-gradient-to-tr from-amber-200 to-amber-100 text-4xl shadow-inner border-2 border-white ring-4 ring-amber-100/60 transition group-hover:scale-105">
          {member.photo ? (
            <img src={member.photo} alt={member.name} className="h-full w-full object-cover" />
          ) : (
            member.emoji || '👶🏻'
          )}
        </div>

        {/* Name & Role */}
        <h3 className="mt-2.5 font-display text-xl font-black text-slate-800">{member.name}</h3>

        <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-xs font-black">
          {member.role && <span className="text-[#1553b8]">{member.role}</span>}
          {member.role && <span className="text-slate-300">·</span>}
          {hasAccount ? (
            isMyDeviceAccount ? (
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <Check className="h-3.5 w-3.5" />
                حسابك على هذا الجوال
              </span>
            ) : member.linkedUid ? (
              <span className="inline-flex items-center gap-1 text-teal-700">
                <Smartphone className="h-3.5 w-3.5" />
                {isFemaleRole ? 'متصلة من جوالها ✓' : 'متصل من جواله ✓'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-amber-700">
                <Clock className="h-3.5 w-3.5" />
                بانتظار الدخول بالكود
              </span>
            )
          ) : (
            <span className="text-slate-500">بدون حساب جهاز حالياً</span>
          )}
        </div>

        {/* Metadata */}
        <div className="mt-3 space-y-1.5 border-t border-amber-200/60 pt-2.5 text-xs font-bold text-slate-500">
          {member.birthDate && (
            <>
              <div className="flex items-center justify-center gap-1.5 text-slate-700">
                <span>🎂</span>
                <span>العمر: {getAgeText(member.birthDate)}</span>
              </div>
              <div className="flex items-center justify-center gap-1.5 text-slate-500">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                <span>الميلاد: {birthDateFormatted}</span>
              </div>
            </>
          )}
          <div className="flex items-center justify-center gap-1.5 text-purple-700">
            <Sparkles className="h-3.5 w-3.5 text-purple-500" />
            <span>
              {memberMemoriesCount} {memberMemoriesCount === 1 ? 'ذكرى مرتبطة' : 'ذكريات مرتبطة'}
            </span>
          </div>
        </div>

        {/* Personal Invite Code Box (No URLs — pure invite code for mobile app) */}
        {hasAccount && !isMyDeviceAccount && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="mt-3 rounded-2xl border-2 border-emerald-200/80 bg-emerald-50/50 p-2.5 space-y-2"
          >
            {personalCode ? (
              <>
                <div className="flex items-center justify-center gap-1 text-[11px] font-black text-emerald-900">
                  <KeyRound className="h-3.5 w-3.5 text-emerald-700" />
                  <span>كود دعوة {member.name} الخاص</span>
                </div>
                <div
                  dir="ltr"
                  className="rounded-xl border border-dashed border-emerald-300 bg-white px-2.5 py-1.5 font-mono text-sm font-black tracking-wider text-[#1553b8] select-all"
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
                    className="inline-flex items-center justify-center gap-1 rounded-xl border-2 border-blue-200 bg-white px-2.5 py-1.5 text-[11px] font-black text-[#1553b8] hover:bg-blue-50 active:scale-95 transition"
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
                    onClick={() => onInviteMember?.(member)}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border-2 border-emerald-300 bg-emerald-100/80 px-2.5 py-1.5 text-[11px] font-black text-emerald-900 hover:bg-emerald-200/70 active:scale-95 transition"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>مشاركة الكود</span>
                  </button>
                </div>
              </>
            ) : (
              onInviteMember && (
                <button
                  type="button"
                  onClick={() => onInviteMember(member)}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-emerald-300 bg-white px-3 py-1.5 text-xs font-black text-emerald-800 hover:bg-emerald-50 active:scale-95 transition"
                  title={
                    cloudConnected
                      ? `عرض كود دعوة خاص لـ ${member.name}`
                      : 'تفعيل المزامنة وتجهيز كود الدعوة'
                  }
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>تجهيز كود الدعوة 🔑</span>
                </button>
              )
            )}
          </div>
        )}

        {/* Edit Footer */}
        <div className="mt-2.5 flex items-center justify-center pt-2 border-t border-amber-200/50">
          <span className="inline-flex items-center gap-1 text-xs font-black text-blue-600 group-hover:underline px-2 py-1">
            <Edit3 className="h-3.5 w-3.5" />
            <span>
              {isMyDeviceAccount
                ? 'تعديل ملفي'
                : hasAccount
                ? 'تعديل البيانات'
                : 'تعديل / تفعيل حساب'}
            </span>
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-black text-[#1553b8] flex items-center gap-2">
            <Users2 className="h-6 w-6 text-[#1f6fe0]" />
            شجرة وأفراد العيلة
          </h2>
          <p className="text-xs font-bold text-[#7b8496]">
            الأب والأم لهما نفس الصلاحية وكل جوال مرتبط بحساب صاحبه فقط؛ الأطفال أفراد بالعيلة بدون حساب حتى تفعّله لهم
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenUsersPage && (
            <button
              type="button"
              onClick={onOpenUsersPage}
              className="toy-btn toy-btn-secondary text-xs py-2 px-3.5"
            >
              <Smartphone className="h-4 w-4 text-[#1553b8]" /> إدارة المستخدمين
            </button>
          )}
          <button onClick={() => onOpenAddMember()} className="toy-btn toy-btn-blue text-xs py-2 px-4">
            <Plus className="h-4 w-4" /> إضافة فرد للعيلة
          </button>
        </div>
      </div>

      {/* Section 1: App Users (Parents / Adults with their own phones) */}
      {accountMembers.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-[#1f6fe0]" />
              <h3 className="font-display text-base font-black text-slate-800">
                مستخدمو التطبيق ({accountMembers.length})
              </h3>
            </div>
            <span className="text-[11px] font-bold text-slate-500">
              كل شخص يفتح التطبيق على جواله ويدخل كود الدعوة الخاص به فيفتح حسابه وتفاصيله تلقائياً
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {accountMembers.map(renderMemberCard)}
          </div>
        </section>
      )}

      {/* Section 2: Family Members without App Account (Children) */}
      {familyOnlyMembers.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2">
              <Baby className="h-4 w-4 text-amber-600" />
              <h3 className="font-display text-base font-black text-slate-800">
                أفراد العيلة — الأطفال ({familyOnlyMembers.length})
              </h3>
            </div>
            <span className="text-[11px] font-bold text-slate-500">
              يظهرون في الذكريات والصحة والمدرسة بدون حساب دخول
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {familyOnlyMembers.map(renderMemberCard)}
          </div>
        </section>
      )}

      {/* Add New Member Card */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <button
          onClick={() => onOpenAddMember()}
          className="flex min-h-[160px] flex-col items-center justify-center rounded-[26px] border-4 border-dashed border-amber-300 bg-amber-50/40 p-5 text-center transition hover:bg-amber-100/50 hover:border-amber-400"
        >
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-200 text-2xl font-black text-amber-800 shadow-sm">
            ＋
          </div>
          <b className="mt-2.5 text-base font-black text-amber-900 font-display">إضافة فرد جديد</b>
          <span className="mt-1 text-xs font-bold text-amber-700">
            أب أو أم (كمستخدم بكود دعوة) أو طفل بالعيلة
          </span>
        </button>
      </div>
    </div>
  );
};
