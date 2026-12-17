import { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function History() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/attempts/mine').then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p className="muted">Loading…</p>;

  const { stats, attempts } = data;
  return (
    <>
      <h1>My results</h1>
      <div className="grid stats">
        <div className="card center"><h2>{stats.attempts}</h2><p className="muted">Attempts</p></div>
        <div className="card center"><h2>{stats.averagePercentage}%</h2><p className="muted">Average</p></div>
        <div className="card center"><h2>{stats.bestPercentage}%</h2><p className="muted">Best</p></div>
      </div>

      {!attempts.length ? (
        <p className="muted">No attempts yet. Pick a quiz from the library to get started.</p>
      ) : (
        <table>
          <thead>
            <tr><th>Quiz</th><th>Type</th><th>Correct</th><th>Score</th><th>%</th><th>Date</th></tr>
          </thead>
          <tbody>
            {attempts.map((a) => (
              <tr key={a._id}>
                <td>{a.quiz?.title || <span className="muted">(deleted quiz)</span>}</td>
                <td>{a.mode}</td>
                <td>{a.correctAnswers}/{a.totalQuestions}</td>
                <td>{a.score}/{a.totalMarks}</td>
                <td>{a.percentage}%</td>
                <td>{new Date(a.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
