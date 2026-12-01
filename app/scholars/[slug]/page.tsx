import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { findExecutiveLeaderBySlug } from '@/lib/leaders';
import { logoPath } from '@/lib/preview';

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> { const leader = await findExecutiveLeaderBySlug(params.slug); if (!leader) return { title: 'Leader not found', description: 'The requested LULS executive leader could not be found.', robots: { index: false, follow: false }, alternates: { canonical: '/scholars' } }; return { title: `${leader.name} · LULS executive leader`, description: `${leader.name}, ${leader.role} in the Laikipia University Language Scholars Community executive leadership team.`, alternates: { canonical: `/scholars/${leader.slug}` }, openGraph: { title: `${leader.name} · LULS executive leader`, description: leader.bio, images: [leader.photo || logoPath] } }; }

export default async function LeaderProfile({ params }: { params: { slug: string } }) { const leader = await findExecutiveLeaderBySlug(params.slug); if (!leader) notFound(); return <div className="profile"><div><img src={leader.photo || logoPath} alt={`${leader.name} · ${leader.role}`} /></div><div><div className="eyebrow">LULS executive leadership</div><div className="tag">Public leadership profile</div><h1>{leader.name}</h1><h2>{leader.role}</h2><p>{leader.bio}</p>{leader.phone ? <p><strong>Phone:</strong> <a href={`tel:${leader.phone}`}>{leader.phone}</a></p> : <p className="helper">Phone contact will be added by the administrator.</p>}<div className="actions" style={{ marginTop: 28 }}><Link className="button" href="/scholars">Back to leaders ↗</Link><Link className="button alt" href="/">LULS homepage</Link></div></div></div>; }
