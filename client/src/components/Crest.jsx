import { teamLook } from '../teams.js';

// Original crests: a shield in the team colour, a simple mark and the team's initials.
const MARKS = {
  crown: 'M13 17l5 4 6-8 6 8 5-4-2 10H15z',
  flame: 'M24 9c2 6 9 8 9 14a9 9 0 0 1-18 0c0-4 3-5 4-9 2 2 3 3 3 6 3-3 3-7 2-11z',
  wing: 'M10 15c10 0 14 4 14 12 0-8 4-12 14-12-2 6-6 8-9 9 1 2 0 4-5 6-5-2-6-4-5-6-3-1-7-3-9-9z',
  bolt: 'M27 9 15 26h8l-2 9 12-17h-8z',
  wave: 'M11 19c4-5 9-5 13 0s9 5 13 0v6c-4 5-9 5-13 0s-9-5-13 0zM11 29c4-4 9-4 13 0s9 4 13 0',
  stripes: 'M15 11l8 14-3 1zM24 9l4 17-4 1zM34 12l-4 15-3-2z',
  star: 'M24 9l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z',
  fang: 'M13 12c7 4 15 4 22 0-1 8-3 15-6 20l-2-12c-2 1-4 1-6 0l-2 12c-3-5-5-12-6-20z',
};

export default function Crest({ team, size = 40 }) {
  const t = teamLook(team);
  return (
    <svg className="crest" width={size} height={size * 1.15} viewBox="0 0 48 55" aria-hidden="true">
      <path d="M2 4h44v27c0 12-12 18-22 22C14 49 2 43 2 31z" fill={t.color} stroke="#fff" strokeWidth="2.5" />
      <path d={MARKS[t.mark]} fill="#fff" />
      <text x="24" y="46" textAnchor="middle" className="crest-code">{t.code}</text>
    </svg>
  );
}
