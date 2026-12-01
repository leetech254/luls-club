import type { ExecutiveLeader } from '@/lib/leaders';

export function leaderIdentityKey(value: string) { return value.toLowerCase().replace(/[^a-z0-9]/g, ''); }

export function excludeExecutiveMembers<T extends { name: string }>(members: T[], leaders: ExecutiveLeader[]) {
  const executiveNames = new Set(leaders.map((leader) => leaderIdentityKey(leader.name)));
  return members.filter((member) => !executiveNames.has(leaderIdentityKey(member.name)));
}
