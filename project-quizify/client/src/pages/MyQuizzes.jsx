import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';

export default function MyQuizzes() {
  const navigate = useNavigate();
  const [quizzes, setQuizzes] = useState(null);
  const [error, setError] = useState('');
  const [hosting, setHosting] = useState(null); // quiz being configured for a live game
  const [policy, setPolicy] = useState('guest');
  const [busy, setBusy] = useState(false);

  const load = () =>
    api('/quizzes/mine').then((d) => setQuizzes(d.quizzes)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const remove = async (q) => {
    if (!window.confirm(`Delete "${q.title}"? This cannot be undone.`)) return;
    try {
      await api(`/quizzes/${q._id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const startGame = async () => {
    setBusy(true);
    setError('');
    try {
      const g = await api('/games', { method: 'POST', body: { quizId: hosting._id, accessPolicy: policy } });
      navigate(`/host/live/${g.gameId}`);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <>
      <div className="row between">
        <h1>My quizzes</h1>
        <Link className="btn" to="/host/quiz/new">+ New quiz</Link>
      </div>
      {error && <p className="error">{error}</p>}
      {!quizzes ? <p className="muted">Loading…</p> : !quizzes.length ? (
        <p className="muted">You haven't created a quiz yet.</p>
      ) : (
        <div className="grid">
          {quizzes.map((q) => (
            <div className="card" key={q._id}>
              <span className={`pill ${q.difficulty}`}>{q.difficulty}</span>
              {!q.isPublished && <span className="pill draft">draft</span>}
              <h3>{q.title}</h3>
              <p className="muted">{q.subject} · {q.category} · {q.questions.length} questions</p>
              <div className="row wrap">
                <Link className="btn small" to={`/host/quiz/${q._id}`}>Edit</Link>
                <Link className="btn small ghost" to={`/host/quiz/${q._id}/performance`}>Performance</Link>
                <button className="btn small accent" disabled={!q.questions.length}
                  onClick={() => { setHosting(q); setPolicy('guest'); }}>Host live</button>
                <button className="btn small danger" onClick={() => remove(q)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {hosting && (
        <div className="modal" onClick={() => !busy && setHosting(null)}>
          <div className="card narrow" onClick={(e) => e.stopPropagation()}>
            <h2>Host "{hosting.title}" live</h2>
            <label>Who can join?
              <select value={policy} onChange={(e) => setPolicy(e.target.value)}>
                <option value="guest">Anyone with the PIN (guests, unlimited)</option>
                <option value="one">Logged-in users, one attempt each</option>
                <option value="two">Logged-in users, two attempts each</option>
              </select>
            </label>
            <div className="row">
              <button className="btn" disabled={busy} onClick={startGame}>{busy ? 'Creating…' : 'Create game'}</button>
              <button className="btn ghost" disabled={busy} onClick={() => setHosting(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
