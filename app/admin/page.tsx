import Link from 'next/link';
import type { Metadata } from 'next';
import { listMembers } from '@/lib/data';
import { getAdminSession, hasWorkspacePermission } from '@/lib/auth';
import { AdminDashboard } from '@/components/AdminDashboard';
import { logoPath } from '@/lib/preview';
import { listPosts } from '@/lib/content';
import { findExecutiveLeaderById, listExecutiveLeaders } from '@/lib/leaders';
import { ExecutiveWorkspaceAccess } from '@/components/ExecutiveWorkspaceAccess';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const metadata: Metadata = { title: 'Private workspace', robots: { index: false, follow: false, googleBot: { index: false, follow: false } } };

export default async function Admin({ searchParams }: { searchParams?: { error?: string; tab?: string; welcome?: string } }) {
  const [session, availableExecutives] = await Promise.all([getAdminSession(), listExecutiveLeaders()]);
  if (!session) return <div className="form-page admin-login-page"><div className="admin-login-nav"><Link className="brand" href="/"><img src={logoPath} alt="LULS crest" /><span><b>LULS</b><small>Language Scholars Community</small></span></Link><Link className="button alt" href="/">← Back to homepage</Link></div><div className="form-head"><div className="eyebrow">Private workspace</div><h1>Executive workspace access.</h1><p>Select your existing executive member record. The access form will automatically show whether you need to add an email, create an account, or sign in.</p></div><ExecutiveWorkspaceAccess leaders={availableExecutives} initialError={searchParams?.error} /></div>;
  const canSeeMembers = hasWorkspacePermission(session, 'members') || hasWorkspacePermission(session, 'search') || hasWorkspacePermission(session, 'payments') || hasWorkspacePermission(session, 'retreats') || hasWorkspacePermission(session, 'exports');
  const [members, leaders, posts, currentLeader] = await Promise.all([canSeeMembers ? listMembers(true) : Promise.resolve([]), hasWorkspacePermission(session, 'leaders') ? listExecutiveLeaders(false) : Promise.resolve([]), listPosts(), session.role === 'executive' && session.leaderId ? findExecutiveLeaderById(session.leaderId) : Promise.resolve(null)]);
  return <AdminDashboard currentLeader={currentLeader || undefined} members={members} leaders={leaders} posts={posts} email={session.email} name={session.name} role={session.role} leaderRole={session.leaderRole} welcomeNotice={searchParams?.welcome} initialTab={(searchParams?.tab as 'overview' | 'content') || 'overview'} />;
}
