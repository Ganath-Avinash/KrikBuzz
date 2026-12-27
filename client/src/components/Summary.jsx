import { useEffect, useState } from 'react';
import { api } from '../api.js';

// Appears once an innings has ended: a short summary and three highlights from the server.
export default function Summary({ state }) {
  const id = state.match.id;
  const [items, setItems] = useState([]);
  useEffect(() => {
    let gone = false;
    api(`/api/matches/${id}/summary`).then((r) => { if (!gone) setItems(r.summaries); }).catch(() => {}); // an older server has no summary
    return () => { gone = true; };
  }, [id, state.overTick]);

  const [latest] = items;
  if (!latest) return null;
  return (
    <section className="card summary" aria-labelledby="sum-h">
      <h2 className="h" id="sum-h">{latest.team} innings summary</h2>
      <p>{latest.text}</p>
      <ul className="takeaways">{latest.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
      <p className="muted sm-text">{latest.source === 'ai' ? 'Summary written by AI' : 'Summary written'} from the ball-by-ball record. Highlights are calculated from it.</p>
    </section>
  );
}
