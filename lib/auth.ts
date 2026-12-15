import { cookies } from 'next/headers';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import { SignJWT, jwtVerify } from 'jose';
import { executivePermissions, type WorkspacePermission } from '@/lib/workspace-permissions';
export { executivePermissions, type WorkspacePermission } from '@/lib/workspace-permissions';

const secret = () => new TextEncoder().encode(process.env.SESSION_SECRET || 'luls-preview-secret-change-in-vercel');

export type WorkspaceRole = 'admin' | 'executive';
export type WorkspaceSession = { email: string; name?: string; role: WorkspaceRole; leaderId?: string; leaderRole?: string };
export function hasWorkspacePermission(session: WorkspaceSession | null, permission: WorkspacePermission) {
  return Boolean(session && (session.role === 'admin' || executivePermissions(session.leaderRole).includes(permission)));
}

export async function requireWorkspacePermission(permission: WorkspacePermission) {
  const session = await getAdminSession();
  return hasWorkspacePermission(session, permission) ? session : null;
}

function digest(value: string) {
  return createHash('sha256').update(value).digest();
}

function passwordsMatch(password: string, configuredPassword: string) {
  if (!configuredPassword) return false;
  const supplied = digest(password);
  const expected = digest(configuredPassword);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export function hashWorkspacePassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return { passwordHash: hash, passwordSalt: salt };
}

export function verifyWorkspacePassword(password: string, passwordHash: string, passwordSalt: string) {
  if (!password || !passwordHash || !passwordSalt) return false;
  try {
    const supplied = scryptSync(password, passwordSalt, 64);
    const expected = Buffer.from(passwordHash, 'hex');
    return supplied.length === expected.length && timingSafeEqual(supplied, expected);
  } catch {
    return false;
  }
}

export function isAllowedAdmin(email: string) {
  const allowed = (process.env.ADMIN_EMAILS || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  return allowed.length > 0 && allowed.includes(email.trim().toLowerCase());
}

export function verifyAdminCredentials(email: string, password: string) {
  return Boolean(isAllowedAdmin(email) && passwordsMatch(password, process.env.ADMIN_PASSWORD || ''));
}

export function verifyExecutivePassword(password: string) {
  return passwordsMatch(password, process.env.ADMIN_PASSWORD || '');
}

export async function createAdminSession(user: { email: string; name?: string; role?: WorkspaceRole; leaderId?: string; leaderRole?: string }) {
  return new SignJWT({
    email: user.email.trim().toLowerCase(),
    name: user.name || user.email,
    role: user.role || 'admin',
    ...(user.leaderId ? { leaderId: user.leaderId } : {}),
    ...(user.leaderRole ? { leaderRole: user.leaderRole } : {}),
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(secret());
}

export async function getAdminSession(): Promise<WorkspaceSession | null> {
  const token = cookies().get('luls_admin_session')?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!['admin', 'executive'].includes(String(payload.role)) || typeof payload.email !== 'string') return null;
    return payload as WorkspaceSession;
  } catch {
    return null;
  }
}

export async function requireAdminSession() {
  const session = await getAdminSession();
  return session?.role === 'admin' ? session : null;
}
