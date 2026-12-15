'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { logoPath } from '@/lib/preview';
import { LulsAiChat } from '@/components/LulsAiChat';
import { PwaInstallPrompt } from '@/components/PwaInstallPrompt';
import { SiteNavigation } from '@/components/SiteNavigation';

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === '/admin') return <div className="site-shell workspace-shell"><main>{children}</main></div>;

  return <div className="site-shell">
    <div className="topline"><span>LAIKIPIA UNIVERSITY</span><span>LANGUAGE · CULTURE · CONNECTION</span></div>
    <div className="deadline-banner" role="status" aria-label="Registration deadline announcement"><div className="deadline-track"><span>Registration deadline: 15th January 2027 · Register with LULS before the deadline ↗</span><span aria-hidden="true">Registration deadline: 15th January 2027 · Register with LULS before the deadline ↗</span></div></div>
    <header className="nav-wrap">
      <Link className="brand" href="/"><img src={logoPath} alt="LULS crest" /><span><b>LULS</b><small>Language Scholars Community</small></span></Link>
      <SiteNavigation />
    </header>
    <main>{children}</main><LulsAiChat /><PwaInstallPrompt />
    <footer className="footer"><div className="footer-intro"><div className="footer-mark">LULS</div><p>A welcoming home for Laikipia University students who research, share, and learn languages together.</p></div><div className="footer-group"><strong className="footer-group-title">Explore LULS</strong><nav className="footer-links" aria-label="LULS footer links"><Link href="/about">Our founding story <span aria-hidden="true">→</span></Link><Link href="/register">Membership <span aria-hidden="true">→</span></Link><Link href="/scholars">Executive leaders <span aria-hidden="true">→</span></Link><Link href="/research">Research & updates <span aria-hidden="true">→</span></Link><a href="https://chat.whatsapp.com/GQmAeNvM95P2ht4HOsjzke?s=cl&p=a&iam=2" target="_blank" rel="noreferrer">WhatsApp group <span aria-hidden="true">↗</span></a></nav></div><Link className="footer-executive-card" href="/admin"><span className="footer-link-badge">Private workspace</span><strong>Executive login</strong><span>Sign in or create your executive account <b aria-hidden="true">→</b></span></Link><div className="support-links"><strong>Need support?</strong><a href="https://wa.me/254723617436" target="_blank" rel="noreferrer">WhatsApp support <span aria-hidden="true">↗</span></a><a href="tel:+254723617436">Call +254 723 617 436 <span aria-hidden="true">→</span></a></div><small>© 2026 LULS · Laikipia University</small></footer>
  </div>;
}
