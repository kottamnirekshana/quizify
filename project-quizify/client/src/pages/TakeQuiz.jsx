import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';

export default function TakeQuiz() {
  const { id } = useParams();
  const [quiz, setQuiz] = useState(null);
  const [picked, setPicked] = useState({}); // questionId -> selectedIndex
  const [current, setCurrent] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api(`/quizzes/${id}`).then((d) => setQuiz(d.quiz)).catch((e) => setError(e.message));
  }, [id]);

  if (error && !quiz) return <p className="error">{error}</p>;
  if (!quiz) return <p className="muted">Loading…</p>;

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const answers = quiz.questions.map((q) => ({
        questionId: q._id,
        selectedIndex: picked[q._id] ?? null,
      }));
      setResult(await api(`/attempts/quizzes/${id}/submit`, { method: 'POST', body: { answers } }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return (
      <>
        <div className="card center">
          <h1>{result.percentage}%</h1>
          <p>
            <strong>{result.correctAnswers}</strong> of {result.totalQuestions} correct ·{' '}
            <strong>{result.score}</strong> / {result.totalMarks} marks
          </p>
          <Link className="btn" to="/library">More quizzes</Link>{' '}
          <Link className="btn ghost" to="/history">My results</Link>
        </div>
        <h2>Review</h2>
        {result.review.map((r, i) => (
          <div className="card" key={r.questionId}>
            <p><strong>{i + 1}. {r.text}</strong></p>
            {r.options.map((o, oi) => {
              const cls = oi === r.correctIndex ? 'opt correct' : oi === r.selectedIndex ? 'opt wrong' : 'opt';
              return (
                <div className={cls} key={oi}>
                  {o}
                  {oi === r.correctIndex && ' ✓'}
                  {oi === r.selectedIndex && oi !== r.correctIndex && ' (your answer)'}
                </div>
              );
            })}
            {r.selectedIndex === null && <p className="muted">Not answered</p>}
          </div>
        ))}
      </>
    );
  }

  if (!quiz.questions.length) return <p className="muted">This quiz has no questions yet.</p>;

  const q = quiz.questions[current];
  const answeredCount = Object.keys(picked).length;

  return (
    <div className="card">
      <div className="row between">
        <h2>{quiz.title}</h2>
        <span className="muted">Question {current + 1} / {quiz.questions.length}</span>
      </div>
      <div className="bar"><div style={{ width: `${(answeredCount / quiz.questions.length) * 100}%` }} /></div>
      <p className="question">{q.text} <span className="muted">({q.marks} mark{q.marks === 1 ? '' : 's'})</span></p>
      {q.options.map((o, i) => (
        <button
          key={i}
          className={`opt btnlike ${picked[q._id] === i ? 'selected' : ''}`}
          onClick={() => setPicked({ ...picked, [q._id]: i })}
        >
          {o}
        </button>
      ))}
      {error && <p className="error">{error}</p>}
      <div className="row between">
        <button className="btn ghost" disabled={current === 0} onClick={() => setCurrent(current - 1)}>Back</button>
        {current < quiz.questions.length - 1 ? (
          <button className="btn" onClick={() => setCurrent(current + 1)}>Next</button>
        ) : (
          <button className="btn" disabled={busy} onClick={submit}>
            {busy ? 'Submitting…' : `Submit (${answeredCount}/${quiz.questions.length} answered)`}
          </button>
        )}
      </div>
    </div>
  );
}
