import { Navigate, Route, Routes } from 'react-router-dom';
import { homeFor, useAuth } from './auth.jsx';
import Navbar from './components/Navbar.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Library from './pages/Library.jsx';
import TakeQuiz from './pages/TakeQuiz.jsx';
import History from './pages/History.jsx';
import Join from './pages/Join.jsx';
import Play from './pages/Play.jsx';
import MyQuizzes from './pages/MyQuizzes.jsx';
import QuizEditor from './pages/QuizEditor.jsx';
import QuizPerformance from './pages/QuizPerformance.jsx';
import HostGame from './pages/HostGame.jsx';
import Admin from './pages/Admin.jsx';

function Guard({ roles, children }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="center muted">Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return children;
}

function Landing() {
  const { user, loading } = useAuth();
  if (loading) return <p className="center muted">Loading…</p>;
  return <Navigate to={user ? homeFor(user.role) : '/login'} replace />;
}

export default function App() {
  return (
    <>
      <Navbar />
      <main className="container">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          {/* Joining a live game works without an account on guest games */}
          <Route path="/join" element={<Join />} />
          <Route path="/play/:pin" element={<Play />} />

          <Route path="/library" element={<Guard roles={['student']}><Library /></Guard>} />
          <Route path="/quiz/:id" element={<Guard roles={['student']}><TakeQuiz /></Guard>} />
          <Route path="/history" element={<Guard roles={['student']}><History /></Guard>} />

          <Route path="/host" element={<Guard roles={['host', 'admin']}><MyQuizzes /></Guard>} />
          <Route path="/host/quiz/new" element={<Guard roles={['host', 'admin']}><QuizEditor /></Guard>} />
          <Route path="/host/quiz/:id" element={<Guard roles={['host', 'admin']}><QuizEditor /></Guard>} />
          <Route path="/host/quiz/:id/performance" element={<Guard roles={['host', 'admin']}><QuizPerformance /></Guard>} />
          <Route path="/host/live/:gameId" element={<Guard roles={['host', 'admin']}><HostGame /></Guard>} />

          <Route path="/admin" element={<Guard roles={['admin']}><Admin /></Guard>} />
          <Route path="*" element={<Landing />} />
        </Routes>
      </main>
    </>
  );
}
