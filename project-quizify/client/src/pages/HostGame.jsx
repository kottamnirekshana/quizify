import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, getSocket, getToken } from '../api.js';
import Leaderboard from '../components/Leaderboard.jsx';
import useCountdown from '../components/useCountdown.js';

const POLICY_LABEL = {
  guest: 'Anyone can join',
  one: 'Logged-in, one attempt each',
  two: 'Logged-in, two attempts each',
};

export default function HostGame() {
  const { gameId } = useParams();
  const [game, setGame] = useState(null);
  const [phase, setPhase] = useState('lobby'); // lobby | question | reveal | over
  const [players, setPlayers] = useState([]);
  const [question, setQuestion] = useState(null);
  const [progress, setProgress] = useState({ answered: 0, total: 0 });
  const [reveal, setReveal] = useState(null);
  const [board, setBoard] = useState([]);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');

  const left = useCountdown(question?.endsAt, question?.serverNow);

  useEffect(() => {
    api(`/games/${gameId}`).then((d) => setGame(d.game)).catch((e) => setError(e.message));
  }, [gameId]);

  const pin = game?.pin;

  useEffect(() => {
    if (!pin) return undefined;
    const socket = getSocket();

    const onLobby = (d) => {
      setPlayers(d.players);
      if (d.status === 'lobby') setPhase('lobby');
    };
    const onPlayers = (d) => setPlayers(d.players);
    const onQuestion = (q) => { setQuestion(q); setReveal(null); setPhase('question'); };
    const onProgress = (d) => setProgress(d);
    const onEnd = (d) => { setReveal(d); setBoard(d.leaderboard); setPhase('reveal'); };
    const onOver = (d) => { setBoard(d.leaderboard); setPhase('over'); };
    const onError = (d) => setError(d.message);

    socket.on('game:lobby', onLobby);
    socket.on('game:players', onPlayers);
    socket.on('question:start', onQuestion);
    socket.on('question:progress', onProgress);
    socket.on('question:end', onEnd);
    socket.on('game:over', onOver);
    socket.on('error:message', onError);

    const join = () => socket.emit('host:join', { pin, token: getToken() });
    join();
    socket.io.on('reconnect', join);

    return () => {
      socket.off('game:lobby', onLobby);
      socket.off('game:players', onPlayers);
      socket.off('question:start', onQuestion);
      socket.off('question:progress', onProgress);
      socket.off('question:end', onEnd);
      socket.off('game:over', onOver);
      socket.off('error:message', onError);
      socket.io.off('reconnect', join);
    };
  }, [pin]);

  const send = (event) => getSocket().emit(event, { pin });

  const copy = async (label, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(''), 1500);
    } catch {
      window.prompt('Copy this:', text);
    }
  };

  if (error && !game) return <p className="error">{error}</p>;
  if (!game) return <p className="muted">Loading…</p>;

  const inviteLink = `${window.location.origin}/join?pin=${pin}`;
  const connected = players.filter((p) => p.connected);

  return (
    <>
      <p className="muted">{game.quiz?.title} · {POLICY_LABEL[game.accessPolicy]}</p>
      {error && <p className="error">{error}</p>}

      {phase === 'lobby' && (
        <div className="card center">
          <p className="muted">Players join at <strong>{window.location.origin}/join</strong> with PIN</p>
          <div className="pin">{pin}</div>
          <div className="row center-row">
            <button className="btn ghost" onClick={() => copy('pin', pin)}>{copied === 'pin' ? 'Copied!' : 'Copy PIN'}</button>
            <button className="btn ghost" onClick={() => copy('link', inviteLink)}>{copied === 'link' ? 'Copied!' : 'Copy invite link'}</button>
          </div>
          <h3>{connected.length} player{connected.length === 1 ? '' : 's'} in the lobby</h3>
          <div className="chips">
            {connected.map((p) => <span className="chip" key={p.playerId}>{p.nickname}</span>)}
          </div>
          <div className="row center-row">
            <button className="btn" disabled={!connected.length} onClick={() => send('host:start')}>Start game</button>
            <button className="btn ghost danger" onClick={() => send('host:end')}>Cancel game</button>
          </div>
        </div>
      )}

      {phase === 'question' && question && (
        <div className="card">
          <div className="row between">
            <span className="muted">Question {question.index + 1} / {question.total}</span>
            <span className={`timer ${left <= 5 ? 'low' : ''}`}>{left}s</span>
          </div>
          <p className="question">{question.text}</p>
          <div className="answers">
            {question.options.map((o, i) => <div key={i} className={`answer static c${i % 6}`}>{o}</div>)}
          </div>
          <p className="center"><strong>{progress.answered}</strong> / {progress.total} answered</p>
          <div className="row center-row">
            <button className="btn ghost" onClick={() => send('host:skip')}>Skip to results</button>
            <button className="btn ghost danger" onClick={() => send('host:end')}>End game</button>
          </div>
        </div>
      )}

      {phase === 'reveal' && reveal && (
        <div className="card">
          <h2 className="center">
            Answer: {question?.options[reveal.correctIndex]}
          </h2>
          <h3>Leaderboard</h3>
          <Leaderboard rows={board} />
          <p className="center muted">Next question starts automatically…</p>
          <div className="row center-row">
            <button className="btn ghost danger" onClick={() => send('host:end')}>End game</button>
          </div>
        </div>
      )}

      {phase === 'over' && (
        <div className="card">
          <h1 className="center">Final results</h1>
          <Leaderboard rows={board} />
          <p className="center"><Link className="btn" to="/host">Back to my quizzes</Link></p>
        </div>
      )}
    </>
  );
}
