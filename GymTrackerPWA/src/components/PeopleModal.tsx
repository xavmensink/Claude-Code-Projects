import { useState } from 'react';
import { getPeople, getActivePersonId, addPerson, switchPerson, renamePerson, deletePerson, DEFAULT_PERSON_ID } from '../storage/people';

// Switching reloads the app so every screen re-reads the new person's data
function goTo(id: string) {
  switchPerson(id);
  window.location.hash = '#/';
  window.location.reload();
}

export default function PeopleModal({ onClose }: { onClose: () => void }) {
  const [people, setPeople] = useState(getPeople);
  const activeId = getActivePersonId();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [copyFrom, setCopyFrom] = useState('');
  const [error, setError] = useState('');

  const handleAdd = () => {
    const res = addPerson(name, copyFrom || undefined);
    if (res.error || !res.person) { setError(res.error ?? 'Could not add person.'); return; }
    goTo(res.person.id);
  };

  const handleRename = (id: string, current: string) => {
    const next = window.prompt('Rename', current);
    if (next === null) return;
    const err = renamePerson(id, next);
    if (err) { alert(err); return; }
    setPeople(getPeople());
  };

  const handleDelete = (id: string, personName: string) => {
    if (!confirm(`Delete ${personName} and ALL of their workouts, templates and settings? This can't be undone.`)) return;
    const err = deletePerson(id);
    if (err) { alert(err); return; }
    if (id === activeId) goTo(DEFAULT_PERSON_ID);
    else setPeople(getPeople());
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-sheet" onClick={e => e.stopPropagation()} style={{ maxHeight: '85dvh', overflowY: 'auto' }}>
        <div className="modal-title">Who's training?</div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
          {people.map(p => {
            const isActive = p.id === activeId;
            return (
              <div key={p.id} style={{
                display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', borderRadius: 12,
                border: `1px solid ${isActive ? 'var(--accent)' : 'var(--border)'}`,
                background: isActive ? 'var(--accent-dim)' : 'none',
              }}>
                <button onClick={() => isActive ? onClose() : goTo(p.id)}
                  style={{ flex: 1, textAlign: 'left', background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: 'var(--text-primary)' }}>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>👤 {p.name}</div>
                  <div style={{ fontSize: 11, color: isActive ? 'var(--accent)' : 'var(--text-secondary)', marginTop: 1 }}>
                    {isActive ? 'Using now' : 'Tap to switch'}
                  </div>
                </button>
                <button onClick={() => handleRename(p.id, p.name)} title="Rename"
                  style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontSize: 16, cursor: 'pointer', padding: 6 }}>✎</button>
                {p.id !== DEFAULT_PERSON_ID && (
                  <button onClick={() => handleDelete(p.id, p.name)} title="Delete"
                    style={{ background: 'none', border: 'none', color: 'var(--danger)', fontSize: 16, cursor: 'pointer', padding: 6 }}>🗑</button>
                )}
              </div>
            );
          })}
        </div>

        {adding ? (
          <div style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 12 }}>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 4 }}>Name</div>
            <input className="input" value={name} autoFocus maxLength={30} placeholder="e.g. Sam"
              onChange={e => { setName(e.target.value); setError(''); }} style={{ marginBottom: 12 }} />

            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 4 }}>Start with</div>
            <select className="input" value={copyFrom} onChange={e => setCopyFrom(e.target.value)} style={{ marginBottom: 6 }}>
              <option value="">No templates (empty)</option>
              {people.map(p => <option key={p.id} value={p.id}>Copy {p.name}'s templates</option>)}
            </select>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 12, lineHeight: 1.5 }}>
              Everyone gets the full exercise list. Workouts, weights, PRs and settings always start empty.
            </div>

            {error && <div style={{ color: 'var(--danger)', fontSize: 13, marginBottom: 10 }}>✗ {error}</div>}
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn-ghost" style={{ flex: 1 }} onClick={() => { setAdding(false); setError(''); }}>Cancel</button>
              <button className="btn-primary" style={{ flex: 2 }} onClick={handleAdd}>Add &amp; switch</button>
            </div>
          </div>
        ) : (
          <button onClick={() => setAdding(true)} style={{
            width: '100%', padding: 14, border: '1px dashed var(--accent)', borderRadius: 12,
            background: 'none', color: 'var(--accent)', fontSize: 15, fontWeight: 600, cursor: 'pointer',
          }}>+ Add person</button>
        )}

        <button onClick={onClose} style={{ width: '100%', marginTop: 12, padding: 12, background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: 15 }}>
          Close
        </button>
      </div>
    </div>
  );
}
