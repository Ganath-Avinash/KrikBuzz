// Background photos, supplied by the repo owner: the stadium behind the featured match, one picture per match.
const MATCH = new Set(['demo', 'harbour-deccan', 'monsoon-thar', 'coastal-valley']);
export const matchPhoto = (id) => `url(/bg/${MATCH.has(id) ? id : 'stadium'}.webp)`;
export const STADIUM = 'url(/bg/stadium.webp)';
