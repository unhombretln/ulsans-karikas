// One-off export of the whole tournament for statistics (re-run 01.12.2026 after the organisers fixed match 649): every team match of all three days
// with the five games (players, score, winner), plus each team's registered players.
// Runs in GitHub Actions (see .github/workflows/export.yml) and writes data/klubide-karikas-2026.json.
const fs = require('fs');
const path = require('path');
const { TOURNAMENT, fetchPage, parseMatchList, parseTeamMatch, parseTeamPlayers } = require('../lib/parse');

const DAYS = ['20261127', '20261128', '20261129'];
const ISO = d => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`;
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function get(page) {
  for (let t = 1; ; t++) {
    try { return await fetchPage(page); } catch (e) {
      if (t >= 3) throw e;
      await sleep(1500 * t);
    }
  }
}
// Runs fn over items, a few at a time, so the tournament site is not flooded.
async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]); }
  }));
  return out;
}

(async () => {
  const list = [];
  for (const d of DAYS) list.push(...parseMatchList(await get('matches.aspx?id=' + TOURNAMENT + '&d=' + d), ISO(d)));
  console.log('matches listed:', list.length);

  const matches = await pool(list, 4, async m => {
    try {
      const det = parseTeamMatch(await get('teammatch.aspx?id=' + TOURNAMENT + '&match=' + m.mid));
      return { ...m, homeId: det.homeId, awayId: det.awayId, games: det.games };
    } catch (e) { return { ...m, error: String(e.message || e) }; }
  });

  const teamIds = [...new Set(matches.flatMap(m => [m.homeId, m.awayId]).filter(Boolean))].sort((a, b) => a - b);
  const names = {};
  matches.forEach(m => { if (m.homeId) names[m.homeId] = m.home; if (m.awayId) names[m.awayId] = m.away; });
  const teams = await pool(teamIds, 4, async id => {
    try { return { id, name: names[id] || null, ...parseTeamPlayers(await get('teamplayers.aspx?id=' + TOURNAMENT + '&tid=' + id)) }; }
    catch (e) { return { id, name: names[id] || null, error: String(e.message || e) }; }
  });

  const games = matches.reduce((n, m) => n + (m.games ? m.games.length : 0), 0);
  const errors = matches.filter(m => m.error).length + teams.filter(t => t.error).length;
  console.log('teams:', teams.length, 'games:', games, 'errors:', errors);

  const file = path.join(__dirname, '..', 'data', 'klubide-karikas-2026.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ tournament: TOURNAMENT, exported: new Date().toISOString(), teams, matches }, null, 1));
})().catch(e => { console.error(e); process.exit(1); });
