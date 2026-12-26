import { Empty } from './Bits.jsx';
export default function Leaderboard({ state, user }) {
  const rows = state.leaderboard;
  return (
    <section className="card" aria-labelledby="lb-h">
      <h2 className="h" id="lb-h">Prediction leaderboard</h2>
      {rows.length === 0 ? <Empty title="No scored predictions yet">Be the first: predict the next over and your name lands here when it ends.</Empty> : (
        <table className="table">
          <caption className="sr-only">Top predictors</caption>
          <thead><tr><th scope="col">#</th><th scope="col">Fan</th><th scope="col" className="num">Points</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.userId} className={user?.id === r.userId ? 'me' : ''}>
                <td>{r.rank}</td><td>{r.name}{user?.id === r.userId ? ' (you)' : ''}</td><td className="num">{r.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
