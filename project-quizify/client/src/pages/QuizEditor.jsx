import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';

const blankQuestion = () => ({
  text: '',
  options: ['', '', '', ''],
  correctIndex: 0,
  marks: 1,
  difficulty: 'medium',
  timeLimit: 20,
});

export default function QuizEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [quiz, setQuiz] = useState({
    title: '',
    description: '',
    subject: '',
    category: 'General',
    difficulty: 'medium',
    isPublished: true,
    questions: [blankQuestion()],
  });
  const [loading, setLoading] = useState(!!id);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    api(`/quizzes/${id}`)
      .then((d) => setQuiz(d.quiz))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  const setField = (k) => (e) => setQuiz({ ...quiz, [k]: e.target.value });
  const setQ = (i, patch) =>
    setQuiz({ ...quiz, questions: quiz.questions.map((q, qi) => (qi === i ? { ...q, ...patch } : q)) });
  const setOption = (qi, oi, value) =>
    setQ(qi, { options: quiz.questions[qi].options.map((o, k) => (k === oi ? value : o)) });
  const addOption = (qi) => setQ(qi, { options: [...quiz.questions[qi].options, ''] });
  const removeOption = (qi, oi) => {
    const q = quiz.questions[qi];
    if (q.options.length <= 2) return;
    const options = q.options.filter((_, k) => k !== oi);
    let correctIndex = q.correctIndex;
    if (oi === correctIndex) correctIndex = 0;
    else if (oi < correctIndex) correctIndex -= 1;
    setQ(qi, { options, correctIndex });
  };
  const removeQuestion = (i) =>
    setQuiz({ ...quiz, questions: quiz.questions.filter((_, qi) => qi !== i) });

  const totalMarks = quiz.questions.reduce((s, q) => s + (Number(q.marks) || 0), 0);

  const save = async (e) => {
    e.preventDefault();
    setError('');
    for (const [i, q] of quiz.questions.entries()) {
      if (!q.text.trim() || q.options.some((o) => !o.trim())) {
        return setError(`Question ${i + 1} needs text and every option filled in.`);
      }
    }
    setBusy(true);
    try {
      const body = {
        title: quiz.title,
        description: quiz.description,
        subject: quiz.subject,
        category: quiz.category,
        difficulty: quiz.difficulty,
        isPublished: quiz.isPublished,
        questions: quiz.questions.map((q) => ({
          ...(q._id ? { _id: q._id } : {}),
          text: q.text,
          options: q.options,
          correctIndex: Number(q.correctIndex),
          marks: Number(q.marks),
          difficulty: q.difficulty,
          timeLimit: Number(q.timeLimit),
        })),
      };
      if (id) await api(`/quizzes/${id}`, { method: 'PUT', body });
      else await api('/quizzes', { method: 'POST', body });
      navigate('/host');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  if (loading) return <p className="muted">Loading…</p>;

  return (
    <form onSubmit={save}>
      <h1>{id ? 'Edit quiz' : 'Create quiz'}</h1>
      <div className="card">
        <label>Title <input required value={quiz.title} onChange={setField('title')} /></label>
        <label>Description <textarea rows={2} value={quiz.description} onChange={setField('description')} /></label>
        <div className="row wrap">
          <label className="grow">Subject <input required value={quiz.subject} onChange={setField('subject')} /></label>
          <label className="grow">Category <input value={quiz.category} onChange={setField('category')} /></label>
          <label>Difficulty
            <select value={quiz.difficulty} onChange={setField('difficulty')}>
              <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
            </select>
          </label>
        </div>
        <label className="check">
          <input type="checkbox" checked={quiz.isPublished}
            onChange={(e) => setQuiz({ ...quiz, isPublished: e.target.checked })} />
          Published (visible in the student library)
        </label>
      </div>

      <h2>Questions <span className="muted">· {quiz.questions.length} · {totalMarks} marks</span></h2>
      {quiz.questions.map((q, qi) => (
        <div className="card" key={q._id || qi}>
          <div className="row between">
            <strong>Question {qi + 1}</strong>
            <button type="button" className="btn small danger" onClick={() => removeQuestion(qi)}>Remove</button>
          </div>
          <label>Question text
            <textarea rows={2} value={q.text} onChange={(e) => setQ(qi, { text: e.target.value })} />
          </label>
          <p className="muted small-text">Select the radio button next to the correct answer.</p>
          {q.options.map((o, oi) => (
            <div className="row option-row" key={oi}>
              <input type="radio" name={`correct-${qi}`} checked={Number(q.correctIndex) === oi}
                onChange={() => setQ(qi, { correctIndex: oi })} />
              <input className="grow" placeholder={`Option ${oi + 1}`} value={o}
                onChange={(e) => setOption(qi, oi, e.target.value)} />
              <button type="button" className="btn small ghost" disabled={q.options.length <= 2}
                onClick={() => removeOption(qi, oi)}>×</button>
            </div>
          ))}
          {q.options.length < 6 && (
            <button type="button" className="btn small ghost" onClick={() => addOption(qi)}>+ Add option</button>
          )}
          <div className="row wrap">
            <label>Marks
              <input type="number" min="0" value={q.marks} onChange={(e) => setQ(qi, { marks: e.target.value })} />
            </label>
            <label>Difficulty
              <select value={q.difficulty} onChange={(e) => setQ(qi, { difficulty: e.target.value })}>
                <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
              </select>
            </label>
            <label>Live timer (seconds)
              <input type="number" min="5" max="300" value={q.timeLimit}
                onChange={(e) => setQ(qi, { timeLimit: e.target.value })} />
            </label>
          </div>
        </div>
      ))}

      <button type="button" className="btn ghost"
        onClick={() => setQuiz({ ...quiz, questions: [...quiz.questions, blankQuestion()] })}>
        + Add question
      </button>
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button className="btn" disabled={busy || !quiz.questions.length}>{busy ? 'Saving…' : 'Save quiz'}</button>
        <button type="button" className="btn ghost" onClick={() => navigate('/host')}>Cancel</button>
      </div>
    </form>
  );
}
