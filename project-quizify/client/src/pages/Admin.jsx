import { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function Admin() {
  const [stats, setStats] = useState(null);
  const [hosts, setHosts] = useState(null);
  const [error, setError] = useState('');

  const load = () => {
    api('/admin/stats').then(setStats).catch((e) => setError(e.message));
    api('/admin/hosts').then((d) => setHosts(d.hosts)).catch((e) => setError(e.message));
  };
  useEffect(load, []);

  const toggle = async (h) => {
    try {
      await api(`/admin/hosts/${h.id}/status`, { method: 'PATCH', body: { isActive: !h.isActive } });
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const remove = async (h) => {
    if (!window.confirm(`Remove host ${h.name}? Their account will be deleted.`)) return;
    try {
      await api(`/admin/hosts/${h.id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <>
      <h1>Admin dashboard</h1>
      {error && <p className="error">{error}</p>}
      {stats && (
        <div className="grid stats">
          {[
            ['Students', stats.students],
            ['Hosts', stats.hosts],
            ['Quizzes', stats.quizzes],
            ['Attempts', stats.attempts],
            ['Live games', stats.liveGames],
          ].map(([label, n]) => (
            <div className="card center" key={label}><h2>{n}</h2><p className="muted">{label}</p></div>
          ))}
        </div>
      )}

      <h2>Host accounts</h2>
      {!hosts ? <p className="muted">Loading…</p> : !hosts.length ? (
        <p className="muted">No hosts have registered yet.</p>
      ) : (
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Quizzes</th><th>Joined</th><th>Status</th><th /></tr></thead>
          <tbody>
            {hosts.map((h) => (
              <tr key={h.id}>
                <td>{h.name}</td>
                <td>{h.email}</td>
                <td>{h.quizCount}</td>
                <td>{new Date(h.createdAt).toLocaleDateString()}</td>
                <td>{h.isActive ? 'Active' : 'Disabled'}</td>
                <td className="row">
                  <button className="btn small ghost" onClick={() => toggle(h)}>{h.isActive ? 'Disable' : 'Enable'}</button>
                  <button className="btn small danger" onClick={() => remove(h)}>Remove</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
