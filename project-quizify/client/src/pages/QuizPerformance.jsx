import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';

export default function QuizPerformance() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/quizzes/${id}/performance`).then(setData).catch((e) => setError(e.message));
  }, [id]);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p className="muted">Loading…</p>;

  return (
    <>
      <p><Link to="/host">← My quizzes</Link></p>
      <h1>Student performance</h1>
      <div className="grid stats">
        <div className="card center"><h2>{data.summary.attempts}</h2><p className="muted">Attempts</p></div>
        <div className="card center"><h2>{data.summary.averagePercentage}%</h2><p className="muted">Average score</p></div>
      </div>
      {!data.attempts.length ? <p className="muted">Nobody has attempted this quiz yet.</p> : (
        <table>
          <thead><tr><th>Student</th><th>Type</th><th>Correct</th><th>Score</th><th>%</th><th>Date</th></tr></thead>
          <tbody>
            {data.attempts.map((a) => (
              <tr key={a._id}>
                <td>{a.student?.name || '(removed)'} <span className="muted small-text">{a.student?.email}</span></td>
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
