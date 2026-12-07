// Bounded JSON bridge to Python. Never sends credentials, identifiers or written reviews.
const { spawn, spawnSync } = require('node:child_process');
const path = require('node:path');
const SCRIPT = path.join(__dirname, '../python/matching.py');
const MAX_BYTES = 16 * 1024 * 1024;
const defaultExecutable = () => process.env.PYTHON_BIN || (process.platform === 'win32' ? 'python' : 'python3');

function matchingInput(games, taste) {
  return {
    games: games.map(({ slug, title, genre, tags, platforms, year, description, rating }) => ({ slug, title, genre, tags, platforms, year, description, rating })),
    taste: {
      history: (taste.history || []).map(({ slug, status, isFavorite, rating }) => ({ slug, status, isFavorite, rating })),
      favoriteGenres: taste.favoriteGenres || [], preferredPlatform: taste.preferredPlatform || '', dismissed: taste.dismissed || [],
    },
  };
}
function fallback(games, taste) {
  const known = new Set((taste.history || []).map((entry) => entry.slug));
  const excluded = new Set([...known, ...(taste.dismissed || [])]);
  const picks = games.filter((game) => !excluded.has(game.slug))
    .sort((a, b) => Number(b.rating) - Number(a.rating) || Number(b.year) - Number(a.year))
    .map((game) => ({ slug: game.slug, score: null, match: null, reason: 'Highly rated in the catalogue', traits: [game.genre], basedOn: null }));
  return { engine: 'fallback', picks, scores: [], dna: [], isColdStart: true, knownCount: known.size };
}
function validNumbers(item, cold) {
  if (cold) return item.match === null && item.score === null;
  return Number.isFinite(item.score) && item.score >= 0 && item.score <= 1
    && Number.isInteger(item.match) && item.match >= 0 && item.match <= 100;
}
function validScore(item, slugs, cold) {
  if (!item || !slugs.has(item.slug) || typeof item.reason !== 'string' || !item.reason.trim() || item.reason.length > 600) return false;
  if (!Array.isArray(item.traits) || item.traits.length > 10 || item.traits.some((x) => typeof x !== 'string' || x.length > 200)) return false;
  if (item.basedOn !== null && !slugs.has(item.basedOn)) return false;
  return validNumbers(item, cold);
}
function validateTraits(dna) {
  if (!Array.isArray(dna) || dna.length > 10 || dna.some((x) => !x || typeof x.label !== 'string' || !Number.isFinite(x.share) || x.share < 0 || x.share > 100)) throw new Error('Invalid traits');
}
function validateEngine(data) {
  if (!data || data.engine !== 'python' || typeof data.isColdStart !== 'boolean') throw new Error('Invalid engine');
}
function validateOutput(data, games, taste) {
  validateEngine(data);
  const slugs = new Set(games.map((game) => game.slug));
  const known = new Set((taste.history || []).map((entry) => entry.slug));
  const excluded = new Set([...known, ...(taste.dismissed || [])]);
  for (const key of ['picks', 'scores']) {
    if (!Array.isArray(data[key]) || data[key].length > games.length) throw new Error('Invalid scores');
    const seen = new Set();
    for (const item of data[key]) {
      if (!validScore(item, slugs, data.isColdStart) || seen.has(item.slug)) throw new Error('Invalid score');
      if (key === 'picks' && excluded.has(item.slug)) throw new Error('Excluded candidate');
      seen.add(item.slug);
    }
  }
  if (data.scores.length !== slugs.size || data.picks.length !== games.filter((g) => !excluded.has(g.slug)).length) throw new Error('Incomplete result');
  validateTraits(data.dna);
  data.knownCount = known.size;
  return data;
}
function decode(output, games, taste) {
  return validateOutput(JSON.parse(output), games, taste);
}
function pythonMatching(games, taste, { executable = defaultExecutable(), timeout = 5000 } = {}) {
  try {
    const result = spawnSync(executable, [SCRIPT], { input: JSON.stringify(matchingInput(games, taste)), encoding: 'utf8', timeout, maxBuffer: MAX_BYTES, windowsHide: true });
    if (result.error || result.status !== 0) throw new Error('Python unavailable');
    return decode(result.stdout, games, taste);
  } catch { return fallback(games, taste); }
}
// HTTP requests use the asynchronous bridge so a slow Python process cannot freeze other visitors.
function pythonMatchingAsync(games, taste, { executable = defaultExecutable(), timeout = 5000 } = {}) {
  return new Promise((resolve) => {
    const child = spawn(executable, [SCRIPT], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
    let output = '', bytes = 0, done = false;
    const finish = (data) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(data);
    };
    const fail = () => { child.kill('SIGKILL'); finish(fallback(games, taste)); };
    const timer = setTimeout(fail, timeout);
    child.on('error', fail);
    child.stdin.on('error', fail);
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      bytes += Buffer.byteLength(chunk);
      if (bytes > MAX_BYTES) return fail();
      output += chunk.toString('utf8');
    });
    child.on('close', (code) => {
      if (done) return;
      try {
        if (code !== 0) throw new Error('Python unavailable');
        finish(decode(output, games, taste));
      } catch { fail(); }
    });
    child.stdin.end(JSON.stringify(matchingInput(games, taste)));
  });
}
module.exports = { pythonMatching, pythonMatchingAsync, matchingInput, validateOutput };
