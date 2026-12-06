import React, { useMemo, useState } from 'react';
import { FamilyMember, UserProfile } from '../../types';
import { AtSign, BellRing, Check, Plus, X } from 'lucide-react';

interface MemberTagPickerProps {
  members: FamilyMember[];
  users?: UserProfile[];
  selectedTags: string[];
  onChange: (tags: string[]) => void;
  label?: string;
  compact?: boolean;
}

export const MemberTagPicker: React.FC<MemberTagPickerProps> = ({
  members,
  users = [],
  selectedTags,
  onChange,
  label = 'تاغ لأفراد العائلة (يصلهم إشعار فوري 🔔)',
  compact = false
}) => {
  const [customTagInput, setCustomTagInput] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);

  const availablePeople = useMemo(() => {
    const map = new Map<string, { name: string; emoji: string }>();
    map.set('كل العيلة', { name: 'كل العيلة', emoji: '🏡' });

    members.forEach((m) => {
      const clean = m.name.trim();
      if (clean && !map.has(clean)) {
        map.set(clean, { name: clean, emoji: m.emoji || '👤' });
      }
    });

    users.forEach((u) => {
      const clean = u.name.trim();
      if (clean && !map.has(clean)) {
        map.set(clean, { name: clean, emoji: u.avatar || '👤' });
      }
    });

    // Also include any already-selected custom names so they stay toggleable
    selectedTags.forEach((tag) => {
      const clean = tag.trim();
      if (clean && !map.has(clean)) {
        map.set(clean, { name: clean, emoji: '🏷️' });
      }
    });

    return Array.from(map.values());
  }, [members, users, selectedTags]);

  const toggleTag = (name: string) => {
    if (selectedTags.includes(name)) {
      onChange(selectedTags.filter((t) => t !== name));
    } else {
      onChange([...selectedTags, name]);
    }
  };

  const handleAddCustomTag = () => {
    const clean = customTagInput.trim().replace(/^@+/, '');
    if (!clean) return;
    if (!selectedTags.includes(clean)) {
      onChange([...selectedTags, clean]);
    }
    setCustomTagInput('');
    setShowCustomInput(false);
  };

  return (
    <div
      className={`rounded-2xl border-2 border-blue-200/80 bg-blue-50/50 ${
        compact ? 'p-2.5 space-y-2' : 'p-3 space-y-2.5'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <label className="flex items-center gap-1.5 text-xs font-black text-[#1553b8]">
          <AtSign className="h-3.5 w-3.5 text-[#1f6fe0]" />
          <span>{label}</span>
        </label>
        {selectedTags.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-[10px] font-black text-slate-400 hover:text-red-500 transition"
          >
            مسح التاغات
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {availablePeople.map((person) => {
          const isSelected = selectedTags.includes(person.name);
          return (
            <button
              key={person.name}
              type="button"
              onClick={() => toggleTag(person.name)}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2.5 py-1 text-[11px] font-black transition active:scale-95 ${
                isSelected
                  ? 'border-[#1f6fe0] bg-[#1f6fe0] text-white shadow-xs'
                  : 'border-blue-200/80 bg-white text-slate-700 hover:border-blue-400 hover:bg-blue-50'
              }`}
            >
              <span>{person.emoji}</span>
              <span>@{person.name}</span>
              {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setShowCustomInput(!showCustomInput)}
          className="inline-flex items-center gap-1 rounded-xl border-2 border-dashed border-blue-300 bg-white/80 px-2.5 py-1 text-[11px] font-black text-[#1f6fe0] hover:bg-blue-50 transition"
        >
          <Plus className="h-3 w-3" />
          <span>اسم آخر</span>
        </button>
      </div>

      {showCustomInput && (
        <div className="flex items-center gap-1.5 pt-1">
          <input
            type="text"
            value={customTagInput}
            onChange={(e) => setCustomTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddCustomTag();
              }
            }}
            placeholder="اكتب اسم فرد من العائلة..."
            className="flex-1 rounded-xl border-2 border-blue-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
          />
          <button
            type="button"
            onClick={handleAddCustomTag}
            className="rounded-xl bg-[#1f6fe0] px-3 py-1.5 text-xs font-black text-white hover:bg-[#1553b8]"
          >
            إضافة
          </button>
          <button
            type="button"
            onClick={() => setShowCustomInput(false)}
            className="p-1 text-slate-400 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {selectedTags.length > 0 && (
        <div className="flex items-center gap-1.5 rounded-xl bg-white/90 border border-blue-200/70 px-2.5 py-1.5 text-[10px] font-bold text-[#1553b8]">
          <BellRing className="h-3.5 w-3.5 text-amber-500 shrink-0" />
          <span>
            سيظهر إشعار «في حدا ذكرك» لـ:{' '}
            <b className="font-black">{selectedTags.map((t) => `@${t}`).join(' ، ')}</b>
          </span>
        </div>
      )}
    </div>
  );
};

interface TagBadgesProps {
  tags?: string[];
  className?: string;
}

export const TagBadges: React.FC<TagBadgesProps> = ({ tags, className = '' }) => {
  if (!tags || tags.length === 0) return null;
  return (
    <div className={`flex flex-wrap items-center gap-1 ${className}`}>
      {tags.map((name) => (
        <span
          key={name}
          className="inline-flex items-center gap-0.5 rounded-lg border border-blue-200 bg-blue-50/90 px-1.5 py-0.5 text-[10px] font-black text-[#1553b8]"
        >
          <span>@</span>
          <span>{name}</span>
        </span>
      ))}
    </div>
  );
};
