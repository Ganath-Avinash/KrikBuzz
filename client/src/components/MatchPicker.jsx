import { Link } from '../router.jsx';
import { useMatches } from '../useMatches.js';
import { teamLook } from '../teams.js';
import { battingSide, sideScore } from '../matchStatus.js';

// A strip of every live match, to switch without going back home. `to` builds the link for a match id.
export default function MatchPicker({ current, to, label = 'Other live matches' }) {
  const { matches } = useMatches(6000);
  if (!matches || matches.length < 2) return null;
  return (
    <nav className="picker" aria-label={label}>
      {matches.map((m) => {
        const innings = m.live?.innings ?? [];
        const s = sideScore(innings, battingSide(innings));
        return (
          <Link key={m.id} to={to(m.id)} className="pick" aria-current={m.id === current ? 'page' : undefined}>
            <span className="dots" aria-hidden="true"><i style={{ background: teamLook(m.teamA).color }} /><i style={{ background: teamLook(m.teamB).color }} /></span>
            <span><b>{teamLook(m.teamA).code} v {teamLook(m.teamB).code}</b><small>{s ? `${s.runs}/${s.wickets} (${s.overs})` : 'Starting'}</small></span>
          </Link>
        );
      })}
    </nav>
  );
}
