export type WorkspacePermission = 'overview' | 'search' | 'members' | 'leaders' | 'payments' | 'retreats' | 'content' | 'exports';

export function executivePermissions(role = ''): WorkspacePermission[] {
  const value = role.toLowerCase();
  if (/chairperson|\bchair\b/.test(value) && !/vice/.test(value)) return ['overview', 'search', 'members', 'leaders', 'payments', 'retreats', 'content', 'exports'];
  if (/vice/.test(value)) return ['overview', 'search', 'members', 'leaders', 'payments', 'retreats', 'content', 'exports'];
  if (/treasurer|finance|account/.test(value)) return ['overview', 'search', 'payments', 'exports'];
  if (/secretary/.test(value)) return ['overview', 'search', 'members', 'content', 'exports'];
  if (/academic|research/.test(value)) return ['overview', 'content'];
  if (/organizing|organising|event|retreat/.test(value)) return ['overview', 'content', 'retreats'];
  if (/partnership|engagement|publicity|communication|media/.test(value)) return ['overview', 'content'];
  return ['overview', 'content'];
}
