import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';

export default function Join() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [pin, setPin] = useState(params.get('pin') || '');
  const [nickname, setNickname] = useState('');
  const [game, setGame] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user && !nickname) setNickname(user.name.slice(0, 20));
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  // Look the PIN up as soon as six digits are in, so we know whether login is needed.
  useEffect(() => {
    setGame(null);
    if (!/^\d{6}$/.test(pin)) return;
    api(`/games/lookup/${pin}`)
      .then((g) => { setGame(g); setError(''); })
      .catch((e) => setError(e.message));
  }, [pin]);

  const blocked = game?.requiresLogin && !user;

  const submit = (e) => {
    e.preventDefault();
    if (!game) return setError('Enter a valid six-digit PIN');
    sessionStorage.setItem(`quizify_nick_${pin}`, nickname.trim());
    navigate(`/play/${pin}`);
  };

  return (
    <form className="card narrow" onSubmit={submit}>
      <h1>Join a live quiz</h1>
      <label>Game PIN
        <input
          inputMode="numeric"
          maxLength={6}
          placeholder="123456"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
        />
      </label>
      {game && (
        <p className="muted">
          <strong>{game.quizTitle}</strong> · {game.subject}
          {game.accessPolicy === 'one' && ' · one attempt per account'}
          {game.accessPolicy === 'two' && ' · two attempts per account'}
        </p>
      )}
      {blocked && (
        <p className="error">
          This game needs an account. <Link to="/login">Log in</Link> or <Link to="/register">sign up</Link>, then come back.
        </p>
      )}
      <label>Nickname
        <input required maxLength={20} value={nickname} onChange={(e) => setNickname(e.target.value)} />
      </label>
      {error && <p className="error">{error}</p>}
      <button className="btn" disabled={!game || blocked || !nickname.trim()}>Join game</button>
    </form>
  );
}
