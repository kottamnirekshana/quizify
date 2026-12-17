import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

export default function Library() {
  const [quizzes, setQuizzes] = useState([]);
  const [filters, setFilters] = useState({ subjects: [], categories: [] });
  const [query, setQuery] = useState({ q: '', subject: '', category: '', difficulty: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/quizzes/meta/filters').then(setFilters).catch(() => {});
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => v && params.set(k, v));
    setLoading(true);
    const t = setTimeout(() => {
      api(`/quizzes?${params}`)
        .then((d) => { setQuizzes(d.quizzes); setError(''); })
        .catch((e) => setError(e.message))
        .finally(() => setLoading(false));
    }, 200);
    return () => clearTimeout(t);
  }, [query]);

  const set = (k) => (e) => setQuery({ ...query, [k]: e.target.value });

  return (
    <>
      <h1>Quiz library</h1>
      <div className="filters">
        <input placeholder="Search by title…" value={query.q} onChange={set('q')} />
        <select value={query.subject} onChange={set('subject')}>
          <option value="">All subjects</option>
          {filters.subjects.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select value={query.category} onChange={set('category')}>
          <option value="">All categories</option>
          {filters.categories.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select value={query.difficulty} onChange={set('difficulty')}>
          <option value="">Any difficulty</option>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
      </div>

      {error && <p className="error">{error}</p>}
      {loading ? <p className="muted">Loading…</p> : !quizzes.length ? (
        <p className="muted">No quizzes match those filters yet.</p>
      ) : (
        <div className="grid">
          {quizzes.map((q) => (
            <div className="card" key={q.id}>
              <span className={`pill ${q.difficulty}`}>{q.difficulty}</span>
              <h3>{q.title}</h3>
              <p className="muted">{q.subject} · {q.category}</p>
              {q.description && <p>{q.description}</p>}
              <p className="muted">{q.questionCount} questions · {q.totalMarks} marks</p>
              <p className="muted small-text">by {q.createdBy?.name || 'unknown'}</p>
              <Link className="btn" to={`/quiz/${q.id}`}>Start quiz</Link>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
