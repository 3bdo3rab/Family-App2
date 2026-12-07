import React from 'react';
import { FamilyMember } from '../../types';
import { Cloud, Pencil, Plus, ShieldCheck, Trash2, Users } from 'lucide-react';
import { formatDisplayDate, useDisplayPrefs } from '../../utils/formatPrefs';
import { isMemberAppUser } from '../../utils/familyAccounts';

interface UsersPageProps {
  members: FamilyMember[];
  activeUserId?: string;
  cloudConnected?: boolean;
  onOpenAddMember: () => void;
  onEditMember: (memberId: string) => void;
  onDeleteMember: (memberId: string) => void;
  onOpenCloudSync: () => void;
}

export const UsersPage: React.FC<UsersPageProps> = ({
  members,
  activeUserId,
  cloudConnected = false,
  onOpenAddMember,
  onEditMember,
  onDeleteMember,
  onOpenCloudSync
}) => {
  const { numeralStyle, dateDisplayMode, hijriAdjustment } = useDisplayPrefs();

  return (
    <div className="space-y-4 text-right animate-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-black text-[#1553b8] flex items-center gap-2">
            <Users className="h-6 w-6 text-[#1f6fe0]" />
            المستخدمون والأعضاء
          </h2>
          <p className="text-xs font-bold text-[#7b8496]">
            تحكم كامل بأفراد العائلة وحساباتهم (إضافة، تعديل، حذف)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenCloudSync}
            className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-blue-200 bg-blue-50 px-3 py-2 text-xs font-black text-[#1553b8] hover:bg-blue-100 transition"
          >
            <Cloud className="h-4 w-4" />
            <span>{cloudConnected ? 'إدارة المزامنة' : 'ربط الشريك'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddMember}
            className="toy-btn toy-btn-green text-xs py-2 px-3.5"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة عضو</span>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border-2 border-white bg-[#fffaf0] p-3 text-center shadow-xs">
          <div className="text-[11px] font-bold text-slate-500">إجمالي الأعضاء</div>
          <div className="font-display text-lg font-black text-[#1553b8] tabular-nums">
            {members.length}
          </div>
        </div>
        <div className="rounded-2xl border-2 border-white bg-emerald-50/80 p-3 text-center shadow-xs">
          <div className="text-[11px] font-bold text-emerald-700">حسابات مفعّلة</div>
          <div className="font-display text-lg font-black text-emerald-800 tabular-nums">
            {members.filter(isMemberAppUser).length}
          </div>
        </div>
        <div className="rounded-2xl border-2 border-white bg-amber-50/80 p-3 text-center shadow-xs">
          <div className="text-[11px] font-bold text-amber-800">متصل سحابياً</div>
          <div className="font-display text-lg font-black text-amber-900 tabular-nums">
            {members.filter((m) => Boolean(m.linkedUid)).length}
          </div>
        </div>
      </div>

      {/* Members List with Full CRUD Controls */}
      <div className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-4 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.08)] space-y-2.5">
        {members.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <div className="text-4xl">👨‍👩‍👧</div>
            <p className="text-xs font-bold text-slate-400">
              لا يوجد أعضاء مسجلون بعد. اضغط على «إضافة عضو» للبدء.
            </p>
          </div>
        ) : (
          members.map((member) => {
            const isCurrent = member.id === activeUserId;
            const hasAccount = isMemberAppUser(member);
            const canDelete = !isCurrent || members.length > 1;
            const birthText = member.birthDate
              ? formatDisplayDate(member.birthDate, {
                  mode: dateDisplayMode,
                  hijriAdjustment,
                  numeralStyle
                })
              : 'غير محدد';

            return (
              <div
                key={member.id}
                className={`flex items-center justify-between gap-2.5 rounded-2xl border-2 px-3 py-2.5 transition ${
                  isCurrent
                    ? 'border-[#1f6fe0] bg-blue-50/50'
                    : 'border-[#e9dec4] bg-white'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-amber-200 bg-amber-50 text-2xl">
                    {member.photo ? (
                      <img
                        src={member.photo}
                        alt={member.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      member.emoji || '👤'
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <b className="text-sm font-black text-slate-900 truncate">{member.name}</b>
                      {member.role && (
                        <span className="rounded-lg bg-amber-100 px-1.5 py-0.5 text-[10px] font-black text-amber-900">
                          {member.role}
                        </span>
                      )}
                      {isCurrent && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-[#1f6fe0] px-2 py-0.5 text-[9.5px] font-black text-white">
                          <ShieldCheck className="h-2.5 w-2.5" />
                          أنت
                        </span>
                      )}
                    </div>

                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] font-bold text-slate-500">
                      <span>🎂 {birthText}</span>
                      <span>·</span>
                      <span
                        className={
                          member.linkedUid
                            ? 'text-emerald-700'
                            : hasAccount
                            ? 'text-blue-700'
                            : 'text-slate-400'
                        }
                      >
                        {member.linkedUid
                          ? 'متصل سحابياً ✓'
                          : hasAccount
                          ? 'حساب محلي'
                          : 'عضو بدون حساب'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Edit & Delete Buttons */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onEditMember(member.id)}
                    title="تعديل"
                    aria-label={`تعديل ${member.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-[#1553b8] hover:bg-blue-100 transition"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={!canDelete}
                    onClick={() => onDeleteMember(member.id)}
                    title={canDelete ? 'حذف' : 'لا يمكن حذف العضو الوحيد'}
                    aria-label={`حذف ${member.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 transition disabled:opacity-35"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
