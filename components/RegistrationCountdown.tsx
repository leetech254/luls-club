'use client';

import { useEffect, useMemo, useState } from 'react';

type Remaining = { days: number; hours: number; minutes: number; seconds: number; complete: boolean };
const target = '2027-01-15T23:59:59+03:00';

function getRemaining(time: number): Remaining {
  const distance = Math.max(0, time - Date.now());
  return { days: Math.floor(distance / 86400000), hours: Math.floor((distance / 3600000) % 24), minutes: Math.floor((distance / 60000) % 60), seconds: Math.floor((distance / 1000) % 60), complete: distance === 0 };
}

export function RegistrationCountdown() {
  const targetTime = useMemo(() => Date.parse(target), []);
  const [remaining, setRemaining] = useState<Remaining | null>(null);
  const deadlineLabel = new Intl.DateTimeFormat('en-KE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Nairobi' }).format(targetTime);
  useEffect(() => { const update = () => setRemaining(getRemaining(targetTime)); update(); const timer = window.setInterval(update, 1000); return () => window.clearInterval(timer); }, [targetTime]);
  const active = remaining || { days: 0, hours: 0, minutes: 0, seconds: 0, complete: false };
  const units = [['Days', active.days], ['Hours', active.hours], ['Minutes', active.minutes], ['Seconds', active.seconds]] as const;
  return <div className="registration-countdown" aria-live="polite"><div className="countdown-heading"><span className="eyebrow">LULS registration deadline</span><strong>{active.complete ? 'Registration deadline reached' : 'Time left to register.'}</strong><small>Deadline: {deadlineLabel} · East Africa Time</small></div><div className="countdown-units">{units.map(([label, value]) => <div className="countdown-unit" key={label}><strong>{String(value).padStart(2, '0')}</strong><span>{label}</span></div>)}</div></div>;
}
