import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { getSocket, getToken } from '../api.js';
import Leaderboard from '../components/Leaderboard.jsx';
import useCountdown from '../components/useCountdown.js';

const COLORS = ['c0', 'c1', 'c2', 'c3', 'c4', 'c5'];

export default function Play() {
  const { pin } = useParams();
  const nickname = sessionStorage.getItem(`quizify_nick_${pin}`);

  const [phase, setPhase] = useState('joining'); // joining | lobby | question | reveal | over
  const [me, setMe] = useState(null);
  const [players, setPlayers] = useState([]);
  const [question, setQuestion] = useState(null);
  const [picked, setPicked] = useState(null);
  const [reveal, setReveal] = useState(null);
  const [board, setBoard] = useState([]);
  const [error, setError] = useState('');
  const meRef = useRef(null);

  const left = useCountdown(question?.endsAt, question?.serverNow);

  useEffect(() => {
    if (!nickname) return undefined;
    const socket = getSocket();

    const onJoined = (d) => {
      meRef.current = d.playerId;
      setMe(d);
      setPhase((p) => (p === 'joining' ? 'lobby' : p));
    };
    const onPlayers = (d) => setPlayers(d.players);
    const onQuestion = (q) => {
      setQuestion(q);
      setPicked(null);
      setReveal(null);
      setPhase('question');
    };
    const onEnd = (d) => {
      setReveal(d);
      setBoard(d.leaderboard);
      setPhase('reveal');
    };
    const onOver = (d) => {
      setBoard(d.leaderboard);
      setPhase('over');
    };
    const onError = (d) => setError(d.message);

    socket.on('joined', onJoined);
    socket.on('game:players', onPlayers);
    socket.on('question:start', onQuestion);
    socket.on('question:end', onEnd);
    socket.on('game:over', onOver);
    socket.on('error:message', onError);

    const join = () => socket.emit('player:join', { pin, nickname, token: getToken() });
    join();
    // After a network blip the socket reconnects with a new id: claim the seat again.
    socket.io.on('reconnect', join);

    return () => {
      socket.off('joined', onJoined);
      socket.off('game:players', onPlayers);
      socket.off('question:start', onQuestion);
      socket.off('question:end', onEnd);
      socket.off('game:over', onOver);
      socket.off('error:message', onError);
      socket.io.off('reconnect', join);
    };
  }, [pin, nickname]);

  if (!nickname) return <Navigate to={`/join?pin=${pin}`} replace />;

  if (error && phase === 'joining') {
    return (
      <div className="card narrow center">
        <h2>Couldn't join</h2>
        <p className="error">{error}</p>
        <Link className="btn" to={`/join?pin=${pin}`}>Back</Link>
      </div>
    );
  }

  const answer = (i) => {
    if (picked !== null || left <= 0) return;
    setPicked(i);
    getSocket().emit('player:answer', { pin, questionIndex: question.index, selectedIndex: i });
  };

  if (phase === 'joining') return <p className="center muted">Joining game {pin}…</p>;

  if (phase === 'lobby') {
    return (
      <div className="card center">
        <h1>You're in, {me?.nickname}!</h1>
        <p className="muted">Waiting for the host to start. {players.length} player{players.length === 1 ? '' : 's'} here.</p>
        <div className="chips">
          {players.map((p) => <span className="chip" key={p.playerId}>{p.nickname}</span>)}
        </div>
      </div>
    );
  }

  if (phase === 'question' && question) {
    return (
      <div className="card">
        <div className="row between">
          <span className="muted">Question {question.index + 1} / {question.total}</span>
          <span className={`timer ${left <= 5 ? 'low' : ''}`}>{left}s</span>
        </div>
        <p className="question">{question.text}</p>
        <div className="answers">
          {question.options.map((o, i) => (
            <button
              key={i}
              className={`answer ${COLORS[i % COLORS.length]} ${picked === i ? 'chosen' : ''}`}
              disabled={picked !== null || left <= 0}
              onClick={() => answer(i)}
            >
              {o}
            </button>
          ))}
        </div>
        {picked !== null && <p className="center muted">Answer locked in. Waiting for the others…</p>}
        {picked === null && left <= 0 && <p className="center muted">Time's up!</p>}
      </div>
    );
  }

  if (phase === 'reveal' && reveal) {
    const r = reveal.yourResult;
    return (
      <div className="card">
        <h2 className="center">
          {r?.isCorrect ? `Correct! +${r.pointsEarned}` : 'Not this time'}
        </h2>
        {question && (
          <p className="center muted">
            Correct answer: <strong>{question.options[reveal.correctIndex]}</strong>
          </p>
        )}
        {r && <p className="center">Your score: <strong>{r.totalScore}</strong></p>}
        <h3>Leaderboard</h3>
        <Leaderboard rows={board} highlightId={meRef.current} />
        <p className="center muted">Next question coming up…</p>
      </div>
    );
  }

  return (
    <div className="card">
      <h1 className="center">Game over</h1>
      <Leaderboard rows={board} highlightId={meRef.current} />
      <p className="center"><Link className="btn" to="/">Done</Link></p>
    </div>
  );
}
