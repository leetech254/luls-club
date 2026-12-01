'use client';

import { useState } from 'react';
import type { ExecutiveLeader } from '@/lib/leaders';
import { executiveRoleRank } from '@/lib/leader-order';

type Form = { name: string; role: string; phone: string; email: string; bio: string; photo: string; sortOrder: string; published: boolean };
const blank: Form = { name: '', role: '', phone: '', email: '', bio: '', photo: '', sortOrder: '0', published: true };

function toForm(leader: ExecutiveLeader): Form {
  return { name: leader.name, role: leader.role, phone: leader.phone || '', email: leader.email || '', bio: leader.bio, photo: leader.photo || '', sortOrder: String(leader.sortOrder), published: leader.published };
}

function orderLeaders(leaders: ExecutiveLeader[]) {
  return [...leaders].sort((a, b) => executiveRoleRank(a.role) - executiveRoleRank(b.role) || a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt));
}

export function AdminLeaderManager({ initialLeaders }: { initialLeaders: ExecutiveLeader[] }) {
  const [leaders, setLeaders] = useState(initialLeaders);
  const [form, setForm] = useState<Form>(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [bulkText, setBulkText] = useState('');

  function update(key: keyof Form, value: string | boolean) { setForm((current) => ({ ...current, [key]: value })); }
  function reset() { setEditing(null); setForm(blank); }
  function edit(leader: ExecutiveLeader) { setEditing(leader._id || null); setForm(toForm(leader)); setMessage('Editing executive leader.'); window.scrollTo({ top: 0, behavior: 'smooth' }); }

  async function save(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/admin/leaders', { method: editing ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(editing ? { ...form, id: editing } : form) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || 'Unable to save executive leader.');
      const saved = body.leader as ExecutiveLeader;
      setLeaders((current) => orderLeaders(editing ? current.map((leader) => leader._id === editing ? saved : leader) : [saved, ...current]));
      setMessage(editing ? 'Executive leader changes saved.' : 'Executive leader added.'); reset();
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to save executive leader.'); }
    finally { setBusy(false); }
  }

  async function remove(leader: ExecutiveLeader) {
    if (!leader._id || !window.confirm(`Remove ${leader.name} from public executive leaders? This cannot be undone.`)) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/leaders?id=${encodeURIComponent(leader._id)}`, { method: 'DELETE' });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || 'Unable to remove leader.');
      setLeaders((current) => current.filter((item) => item._id !== leader._id));
      if (editing === leader._id) reset();
      setMessage('Executive leader removed from public listings.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to remove leader.'); }
    finally { setBusy(false); }
  }

  async function bulkImport(event: React.FormEvent) {
    event.preventDefault();
    if (!bulkText.trim()) { setMessage('Paste the executive register before importing.'); return; }
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/admin/leaders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'bulk-text', text: bulkText }) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || 'Unable to import the executive register.');
      setLeaders((current) => orderLeaders([...(body.added as ExecutiveLeader[]), ...current]));
      setBulkText('');
      setMessage(`Imported ${body.addedCount} executive leader${body.addedCount === 1 ? '' : 's'}${body.skippedCount ? `; skipped ${body.skippedCount} duplicate${body.skippedCount === 1 ? '' : 's'}` : ''}${body.invalidCount ? `; ignored ${body.invalidCount} invalid line${body.invalidCount === 1 ? '' : 's'}` : ''}. Missing phones or biographies can be added later with Edit.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to import the executive register.'); }
    finally { setBusy(false); }
  }

  return <section className="card admin-section-card">
    <div className="section-head"><div><div className="eyebrow">Public leadership only</div><h2 style={{ fontSize: 32 }}>{editing ? 'Edit executive leader' : 'Add executive leader'}</h2><p>This form saves only a public executive-directory record. It does not create, edit, or import an ordinary member record.</p></div><a className="button alt" href="/scholars">View public leaders ↗</a></div>
    <form className="form-card" onSubmit={bulkImport} style={{ marginTop: 18, padding: 0, border: 0, boxShadow: 'none' }}>
      <div className="field full"><label>Bulk executive register</label><textarea value={bulkText} onChange={(event) => setBulkText(event.target.value)} rows={8} placeholder={'Paste one leader per line, for example:\n1. Jane Doe _ Chairperson 0712 345 678\n2. John Smith _ Vice Chairperson\n3. Mary Wanjiku _ Secretary General'} /><small className="helper">Names, roles, and phone numbers are detected automatically. Phone, biography, email, and photo can be added later with Edit. This imports public leaders only.</small></div>
      <div className="actions" style={{ marginBottom: 24 }}><button className="button gold" type="submit" disabled={busy}>{busy ? 'Importing…' : 'Import executive register'}</button></div>
    </form>
    <form className="form-card" onSubmit={save} style={{ marginTop: 18, padding: 0, border: 0, boxShadow: 'none' }}>
      <div className="form-grid">
        <div className="field"><label>Leader name</label><input value={form.name} onChange={(event) => update('name', event.target.value)} required placeholder="Full name" /></div>
        <div className="field"><label>Executive role</label><input value={form.role} onChange={(event) => update('role', event.target.value)} required placeholder="Chairperson" /></div>
        <div className="field"><label>Public phone number (optional)</label><input value={form.phone} onChange={(event) => update('phone', event.target.value)} placeholder="Add later, e.g. 0723 617 436" /><small className="helper">Leaders without a number can be published and updated later.</small></div>
        <div className="field"><label>Email (optional)</label><input type="email" value={form.email} onChange={(event) => update('email', event.target.value)} placeholder="leader@example.com" /></div>
        <div className="field"><label>Display order</label><input type="number" value={form.sortOrder} onChange={(event) => update('sortOrder', event.target.value)} min="0" /></div>
        <div className="field"><label>Photo URL (optional)</label><input value={form.photo} onChange={(event) => update('photo', event.target.value)} placeholder="https://…" /></div>
        <div className="field full"><label>Public biography (optional)</label><textarea value={form.bio} onChange={(event) => update('bio', event.target.value)} placeholder="Add a short leadership biography later." /></div>
        <label className="field" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 10 }}><input type="checkbox" checked={form.published} onChange={(event) => update('published', event.target.checked)} /> Publish this leader publicly</label>
      </div>
      {message && <div className="notice" style={{ marginTop: 18 }} role="status">{message}</div>}
      <div className="actions" style={{ marginTop: 18 }}><button className="button gold" type="submit" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save leader changes' : 'Add public executive leader'}</button>{editing && <button className="button alt" type="button" onClick={reset}>Cancel edit</button>}</div>
    </form>
    <div className="admin-table" style={{ marginTop: 28 }}><table><thead><tr><th>Leader</th><th>Role</th><th>Phone</th><th>Public</th><th>Action</th></tr></thead><tbody>{leaders.map((leader) => <tr key={leader._id || leader.slug}><td><strong>{leader.name}</strong></td><td>{leader.role}</td><td>{leader.phone || <span className="helper">Not supplied</span>}</td><td><span className="status">{leader.published ? 'published' : 'hidden'}</span></td><td><button type="button" className="text-button" onClick={() => edit(leader)} disabled={busy}>Edit</button>{' '}<button type="button" className="text-button" onClick={() => void remove(leader)} disabled={busy}>Remove</button></td></tr>)}{leaders.length === 0 && <tr><td colSpan={5}>No executive leaders have been added yet.</td></tr>}</tbody></table></div>
  </section>;
}
