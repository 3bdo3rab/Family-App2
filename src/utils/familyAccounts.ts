import { FamilyMember, Role } from '../types';

const TAG_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Adult roles default to having an app account (with their own device & personal invite code).
 * Children ('ابن' / 'ابنة') default to family-only profiles until enabled manually.
 */
export function isAdultAccountRole(role?: Role): boolean {
  return role === 'أب' || role === 'أم' || role === 'جد' || role === 'جدة';
}

export function isMemberAppUser(member: Pick<FamilyMember, 'role' | 'hasAccount'>): boolean {
  if (typeof member.hasAccount === 'boolean') {
    return member.hasAccount;
  }
  return isAdultAccountRole(member.role);
}

/**
 * Generates a short 4-character unambiguous personal tag (e.g., "B3K9")
 * appended to the workspace invite code (e.g., "A7K9M2P4-B3K9") so entering
 * the code on another device automatically opens that exact member's profile.
 */
export function generateMemberInviteTag(existingTags?: Set<string>): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    let tag = '';
    const bytes = new Uint8Array(4);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(bytes);
      for (let i = 0; i < 4; i++) {
        tag += TAG_ALPHABET[bytes[i] % TAG_ALPHABET.length];
      }
    } else {
      for (let i = 0; i < 4; i++) {
        tag += TAG_ALPHABET[Math.floor(Math.random() * TAG_ALPHABET.length)];
      }
    }
    if (!existingTags || !existingTags.has(tag)) {
      return tag;
    }
  }
  return 'M249';
}

export function ensureMemberInviteTags(members: FamilyMember[]): FamilyMember[] {
  const usedTags = new Set<string>();
  for (const m of members) {
    if (m.inviteTag) {
      usedTags.add(m.inviteTag.toUpperCase());
    }
  }

  let changed = false;
  const next = members.map((m) => {
    if (isMemberAppUser(m) && !m.inviteTag) {
      changed = true;
      const tag = generateMemberInviteTag(usedTags);
      usedTags.add(tag);
      return { ...m, inviteTag: tag };
    }
    return m;
  });

  return changed ? next : members;
}

export function formatMemberInviteCode(
  workspaceInviteCode?: string | null,
  memberTag?: string
): string {
  const base = (workspaceInviteCode || '').trim().toUpperCase();
  if (!base) return '';
  const cleanTag = (memberTag || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return cleanTag ? `${base}-${cleanTag}` : base;
}

/**
 * Parses either a personal member code ("A7K9M2P4-B3K9") or a general workspace code ("A7K9M2P4").
 */
export function parseMemberInviteCode(rawInput: string): {
  workspaceCode: string;
  memberTag?: string;
} {
  const cleaned = rawInput.trim().toUpperCase();
  const dashParts = cleaned
    .split(/[-\s]+/)
    .map((p) => p.replace(/[^A-Z0-9]/g, ''))
    .filter(Boolean);

  if (dashParts.length >= 2 && dashParts[0].length >= 6 && dashParts[1].length >= 3) {
    return {
      workspaceCode: dashParts[0].slice(0, 12),
      memberTag: dashParts[1].slice(0, 6)
    };
  }

  const single = cleaned.replace(/[^A-Z0-9]/g, '');
  // Handle pasted 12-char personal code without dash (8-char workspace + 4-char tag)
  if (single.length === 12) {
    return {
      workspaceCode: single.slice(0, 8),
      memberTag: single.slice(8, 12)
    };
  }

  return {
    workspaceCode: single.slice(0, 12)
  };
}
