// Builds the compact statistics file the "Results" tab reads (stats/klubide-karikas-2026.json)
// from the full export in data/. Run: node scripts/build-stats.js
const fs = require('fs');
const path = require('path');
const src = require('../data/klubide-karikas-2026.json');

const LEAGUES = ['Meistriliiga', 'Esiliiga', '2.liiga', '3.liiga', 'Rahvaliiga'];
const EVENTS = ['WS', 'MS', 'WD', 'MD', 'XD'];
const parts = d => d.split(' – ');
// Results the tournament site has wrong (reported to the organisers): corrected team score, home first.
// The games of such a match are left out, their real scores are not known. Keep in sync with FIXES in index.html.
const FIXES = {}; // e.g. { 649: [96, 100] }; match 649 was fixed on the site on 01.12.2026

const teams = new Map(), players = new Map();
const matches = [], games = [];
const sorted = src.matches.slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time) || a.mid - b.mid);
for (const m of sorted) {
  const p = parts(m.draw), lg = LEAGUES.indexOf(p[0]), stage = p.length > 2 ? p[p.length - 1] : '';
  for (const [id, name] of [[m.homeId, m.home], [m.awayId, m.away]]) {
    if (!id) continue;
    const t = teams.get(id) || { id, name, lg, grp: '' };
    const g = stage.match(/^Group (\w+)$/);
    if (g) t.grp = g[1];
    teams.set(id, t);
  }
  const fix = FIXES[m.mid];
  const sc = fix || m.score;
  matches.push([m.mid, m.date, m.time, stage, m.homeId, m.awayId, sc ? sc[0] : null, sc ? sc[1] : null, fix ? 'fixed' : m.note || '']);
  if (fix) continue;
  for (const g of m.games || []) {
    if (!g.sets.length) continue;
    g.h.forEach((n, i) => players.set(g.hid[i], [g.hid[i], n, m.homeId]));
    g.a.forEach((n, i) => players.set(g.aid[i], [g.aid[i], n, m.awayId]));
    games.push([m.mid, EVENTS.indexOf(g.ev), g.hid, g.aid, g.sets[0][0], g.sets[0][1], g.w]);
  }
}
const out = {
  name: 'Klubide Karikas 2026',
  exported: src.exported.slice(0, 10),
  leagues: LEAGUES,
  events: EVENTS,
  teams: [...teams.values()].sort((a, b) => a.lg - b.lg || a.name.localeCompare(b.name)).map(t => [t.id, t.name, t.lg, t.grp]),
  players: [...players.values()].sort((a, b) => a[1].localeCompare(b[1])),
  matches,
  games,
};
const file = path.join(__dirname, '..', 'stats', 'klubide-karikas-2026.json');
fs.writeFileSync(file, JSON.stringify(out));
console.log('teams', out.teams.length, 'players', out.players.length, 'matches', matches.length, 'games', games.length, 'bytes', fs.statSync(file).size);
