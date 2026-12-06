'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

const whatsapp = 'https://chat.whatsapp.com/GQmAeNvM95P2ht4HOsjzke?s=cl&p=a&iam=2';

export function SiteNavigation() {
  const [open, setOpen] = useState(false);
  useEffect(() => { const close = () => setOpen(false); window.addEventListener('luls:navigate', close); return () => window.removeEventListener('luls:navigate', close); }, []);
  function closeMenu() { setOpen(false); }
  function openInstall() { window.dispatchEvent(new Event('luls:open-install')); setOpen(false); }
  return <div className="site-navigation"><button className="mobile-menu-toggle" type="button" aria-expanded={open} aria-controls="luls-main-nav" onClick={() => setOpen((value) => !value)}><span>{open ? '×' : '☰'}</span><strong>{open ? 'Close menu' : 'Menu'}</strong></button><Link className="mobile-join-cta" href="/register">Join LULS <span>↗</span></Link><nav id="luls-main-nav" className={open ? 'main-nav is-open' : 'main-nav'} aria-label="Main navigation"><Link href="/scholars" onClick={closeMenu}>Executive leaders</Link><Link href="/research" onClick={closeMenu}>Research & updates</Link><Link href="/#events" onClick={closeMenu}>Events</Link><a href={whatsapp} target="_blank" rel="noreferrer" onClick={closeMenu}>WhatsApp group ↗</a><Link href="/account" onClick={closeMenu}>Check account</Link><button className="app-nav-button" type="button" onClick={openInstall}>Download app <span>↓</span></button><Link className="nav-cta" href="/register" onClick={closeMenu}>Join LULS <span>↗</span></Link></nav></div>;
}
