// Look of the invented teams. Colours all take white text at AA contrast.
const TEAMS = {
  'Krik Kings': ['KK', '#0b7a55', 'crown'], 'Buzz Blazers': ['BB', '#b8480a', 'flame'],
  'Harbour Hawks': ['HH', '#1f4fd0', 'wing'], 'Deccan Dynamos': ['DD', '#b3203f', 'bolt'],
  'Monsoon Mavericks': ['MM', '#0a6d86', 'wave'], 'Thar Tigers': ['TT', '#835d0d', 'stripes'],
  'Coastal Comets': ['CC', '#6236b8', 'star'], 'Valley Vipers': ['VV', '#35701a', 'fang'],
};

export function teamLook(name) {
  const [code, color, mark] = TEAMS[name] ?? [name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase(), '#3b4a78', 'star'];
  return { name, code, color, mark };
}
