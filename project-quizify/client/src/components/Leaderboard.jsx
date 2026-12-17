export default function Leaderboard({ rows, highlightId }) {
  if (!rows?.length) return <p className="muted">No scores yet.</p>;
  return (
    <table className="leaderboard">
      <thead>
        <tr><th>#</th><th>Player</th><th>Correct</th><th>Score</th></tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.playerId} className={r.playerId === highlightId ? 'me' : ''}>
            <td>{r.rank}</td>
            <td>{r.nickname}</td>
            <td>{r.correctAnswers}</td>
            <td>{r.score}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
