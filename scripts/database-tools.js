// Operator-only commands. Do not import the app: maintenance must not seed or migrate user data.
require('dotenv').config({ quiet: true });
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync, backup } = require('node:sqlite');
const DEMO_EMAILS = ['lina', 'omar', 'noura', 'faisal', 'reem', 'khalid', 'sara', 'turki', 'maha'].map((key) => `${key}@demo.checkpoint.local`);
const activePath = () => path.resolve(process.env.DATABASE_PATH || path.join(__dirname, '../data/checkpoint.db'));
function integrity(db) {
  if (db.prepare('PRAGMA integrity_check').all().some((r) => r.integrity_check !== 'ok')) throw new Error('Database integrity check failed.');
  if (db.prepare('PRAGMA foreign_key_check').all().length) throw new Error('Database contains invalid relationships.');
}
function open(file, readOnly = true) {
  if (!fs.existsSync(file)) throw new Error('Database file does not exist.');
  return new DatabaseSync(file, { readOnly, timeout: 5000, enableForeignKeyConstraints: true });
}
async function backupFile(source, destination) {
  if (fs.existsSync(destination) || path.resolve(source) === path.resolve(destination)) throw new Error('Choose a new backup filename.');
  fs.mkdirSync(path.dirname(path.resolve(destination)), { recursive: true });
  const db = open(source);
  try { integrity(db); await backup(db, destination); } finally { db.close(); }
  const check = open(destination);
  try { integrity(check); } finally { check.close(); }
  fs.chmodSync(destination, 0o600);
  return destination;
}
async function removeDemo(source, destination) {
  await backupFile(source, destination);
  const db = open(source, false);
  const placeholders = DEMO_EMAILS.map(() => '?').join(',');
  try {
    db.exec('BEGIN IMMEDIATE');
    const users = db.prepare(`SELECT id FROM users WHERE lower(email) IN (${placeholders})`).all(...DEMO_EMAILS);
    for (const { id } of users) {
      // Preserve decisions about real authors; deleting a demo moderator merely nulls its identity.
      db.prepare('DELETE FROM moderation_log WHERE author_id = ?').run(id);
      db.prepare('DELETE FROM users WHERE id = ?').run(id);
    }
    integrity(db);
    db.exec('COMMIT');
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    return { removed: users.length, retained: db.prepare('SELECT COUNT(*) AS n FROM users').get().n };
  } catch (error) { if (db.isTransaction) db.exec('ROLLBACK'); throw error; }
  finally { db.close(); }
}
async function restoreFile(source, target, confirmed) {
  if (!confirmed) throw new Error('Stop the app, then pass --app-stopped. Restore refuses a running-app workflow.');
  if (path.resolve(source) === path.resolve(target)) throw new Error('Source and target must differ.');
  // SQLite writes the restore transactionally. A recovery snapshot protects the current target.
  const recovery = `${target}.before-restore-${Date.now()}.db`;
  if (fs.existsSync(target)) await backupFile(target, recovery);
  const sourceDb = open(source);
  for (const table of ['users', 'games', 'reviews', 'user_library']) {
    if (!sourceDb.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table)) {
      sourceDb.close();
      throw new Error('Restore requires a Checkpoint database.');
    }
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });
  try { integrity(sourceDb); await backup(sourceDb, target); } finally { sourceDb.close(); }
  const check = open(target, false);
  try {
    integrity(check);
    // A restored historical session must never become a valid login again.
    for (const table of ['sessions', 'password_resets']) {
      if (check.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table)) check.exec(`DELETE FROM ${table}`);
    }
    check.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  } finally { check.close(); }
  return { restored: true, recoveryBackup: fs.existsSync(recovery) ? recovery : null };
}
async function main([command, file, confirmation]) {
  const target = activePath();
  if (command === 'backup' && file) return { backup: await backupFile(target, path.resolve(file)) };
  if (command === 'remove-demo' && file) return removeDemo(target, path.resolve(file));
  if (command === 'restore' && file) return restoreFile(path.resolve(file), target, confirmation === '--app-stopped');
  if (command === 'check') { const db = open(target); try { integrity(db); return { integrity: 'ok' }; } finally { db.close(); } }
  throw new Error('Usage: npm run db -- backup <new-file> | check | remove-demo <new-backup-file> | restore <backup-file> --app-stopped');
}
if (require.main === module) main(process.argv.slice(2)).then((result) => console.log(JSON.stringify(result, null, 2))).catch((error) => { console.error(error.message); process.exitCode = 1; });
module.exports = { DEMO_EMAILS, integrity, backupFile, removeDemo, restoreFile };
