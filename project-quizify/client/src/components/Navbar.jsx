import { Link, NavLink, useNavigate } from 'react-router-dom';
import { homeFor, useAuth } from '../auth.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const out = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="nav">
      <Link to={user ? homeFor(user.role) : '/'} className="brand">
        Quiz<span>ify</span>
      </Link>
      <nav className="nav-links">
        {user?.role === 'student' && (
          <>
            <NavLink to="/library">Quizzes</NavLink>
            <NavLink to="/history">My results</NavLink>
          </>
        )}
        {(user?.role === 'host' || user?.role === 'admin') && <NavLink to="/host">My quizzes</NavLink>}
        {user?.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
        <NavLink to="/join">Join live</NavLink>
      </nav>
      <div className="nav-user">
        {user ? (
          <>
            <span className="muted">
              {user.name} <em>({user.role})</em>
            </span>
            <button className="btn small ghost" onClick={out}>Log out</button>
          </>
        ) : (
          <>
            <Link className="btn small ghost" to="/login">Log in</Link>
            <Link className="btn small" to="/register">Sign up</Link>
          </>
        )}
      </div>
    </header>
  );
}
