import type { ExecutiveLeader } from '@/lib/leaders';
import { earlierExecutiveNames } from '@/lib/executive-roster';

export function leaderIdentityKey(value: string) { return value.toLowerCase().replace(/[^a-z0-9]/g, ''); }

export function excludeExecutiveMembers<T extends { name: string }>(members: T[], leaders: ExecutiveLeader[]) {
  const executiveNames = new Set([...earlierExecutiveNames, ...leaders.map((leader) => leader.name)].map(leaderIdentityKey));
  return members.filter((member) => {
    const role = String((member as T & { role?: string }).role || '').toLowerCase();
    const executiveRole = /chairperson|secretary|treasurer|organizing|coordinator|representative|publicity|partnership|\bcs\b|\bpcs\b/.test(role);
    return !executiveNames.has(leaderIdentityKey(member.name)) && !executiveRole;
  });
}
