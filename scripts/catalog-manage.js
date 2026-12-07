// Local operator procedure. No public endpoint can invoke catalogue maintenance.
require('dotenv').config({ quiet: true });
const fs = require('node:fs');
function text(value, max, required = false) {
  if (typeof value !== 'string' || [...value].length > max || (required && !value.trim())) throw new Error('Invalid catalogue text.');
  return value.trim();
}
function validate(raw) {
  const slug = text(raw.slug, 120, true);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error('Use a lowercase hyphenated slug.');
  if (!Number.isInteger(raw.year) || raw.year < 1950 || raw.year > new Date().getFullYear() + 5) throw new Error('Invalid release year.');
  if (!Number.isFinite(raw.rating) || raw.rating < 0 || raw.rating > 5) throw new Error('Catalogue rating must be between 0 and 5.');
  const image = text(raw.image || `/images/covers/${slug}.jpg`, 200);
  if (!/^\/images\/[a-zA-Z0-9/_-]+\.(jpg|jpeg|png|webp|svg)$/.test(image) || image.includes('..')) throw new Error('Artwork must be a local /images/ path.');
  // Scores are deliberately labelled Catalogue. A source URL records operator verification without inventing a provider claim.
  const source = text(raw.source, 400, true);
  const url = new URL(source);
  if (url.protocol !== 'https:') throw new Error('Provide an HTTPS source used to verify the metadata and score.');
  return { slug, title: text(raw.title, 150, true), year: raw.year, genre: text(raw.genre, 100, true), rating: raw.rating, image,
    description: text(raw.description || '', 600), platforms: text(raw.platforms || '', 100), tags: text(raw.tags || '', 200), source };
}
function maintain(db, command, raw) {
  if (!['add', 'update'].includes(command)) throw new Error('Choose add or update.');
  const game = validate(raw);
  const existing = db.prepare('SELECT id FROM games WHERE slug = ?').get(game.slug);
  if ((command === 'add' && existing) || (command === 'update' && !existing)) throw new Error('Slug already exists or update target is missing.');
  const values = [game.title, game.year, game.genre, game.rating, game.image, game.description, game.platforms, game.tags, game.source, game.slug];
  if (existing) db.prepare(`UPDATE games SET title=?,release_year=?,genre=?,rating=?,image=?,description=?,platforms=?,tags=?,catalogue_source=?,operator_managed=1 WHERE slug=?`).run(...values);
  else db.prepare(`INSERT INTO games(title,release_year,genre,rating,image,description,platforms,tags,catalogue_source,slug,operator_managed) VALUES (?,?,?,?,?,?,?,?,?,?,1)`).run(...values);
  return { action: command, slug: game.slug };
}
if (require.main === module) {
  let close;
  try {
    const [command, filename] = process.argv.slice(2);
    if (!filename) throw new Error('Usage: npm run catalog:manage -- add|update <game.json>');
    const raw = JSON.parse(fs.readFileSync(filename, 'utf8'));
    validate(raw);
    const { db, closeDatabase } = require('../database/database'); close = closeDatabase;
    console.log(JSON.stringify(maintain(db, command, raw)));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
  finally { close?.(); }
}
module.exports = { validate, maintain };
