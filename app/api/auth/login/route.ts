import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { createAdminSession, verifyAdminCredentials, verifyExecutivePassword, verifyWorkspacePassword } from '@/lib/auth';
import { getDb } from '@/lib/data';

export async function POST(request: Request) {
  const form = await request.formData();
  const email = String(form.get('email') || '').trim().toLowerCase();
  const password = String(form.get('password') || '');
  const leaderId = String(form.get('leaderId') || '').trim();
  const accountType = String(form.get('accountType') || 'executive');
  const response = NextResponse.redirect(new URL('/admin?error=invalid', request.url));

  if (!email || !password) return response;

  if (accountType === 'admin' && verifyAdminCredentials(email, password)) {
    const loggedIn = NextResponse.redirect(new URL('/admin', request.url));
    loggedIn.cookies.set('luls_admin_session', await createAdminSession({ email, role: 'admin' }), {
      httpOnly: true, sameSite: 'none', secure: true, maxAge: 604800, path: '/',
    });
    return loggedIn;
  }

  if (accountType === 'executive') {
    const db = await getDb();
    const leader = db && ObjectId.isValid(leaderId) ? await db.collection('executiveLeaders').findOne({ _id: new ObjectId(leaderId), published: true }) : null;
    const accountPasswordValid = leader?.accountEnabled && leader.passwordHash && leader.passwordSalt
      ? verifyWorkspacePassword(password, String(leader.passwordHash), String(leader.passwordSalt))
      : verifyExecutivePassword(password);
    if (leader && leader.email?.toLowerCase() === email && accountPasswordValid) {
      const loggedIn = NextResponse.redirect(new URL('/admin?tab=content', request.url));
      loggedIn.cookies.set('luls_admin_session', await createAdminSession({ email, name: leader.name, role: 'executive', leaderId: leader._id.toString(), leaderRole: leader.role }), {
        httpOnly: true, sameSite: 'none', secure: true, maxAge: 604800, path: '/',
      });
      return loggedIn;
    }
  }

  return response;
}

export async function GET(request: Request) {
  return NextResponse.redirect(new URL('/admin', request.url));
}
