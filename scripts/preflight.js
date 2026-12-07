require('dotenv').config({quiet:true});
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {smtpTransport} = require('../lib/smtp');
function checkOrigin() {
  const url = new URL(process.env.PUBLIC_URL || 'http://localhost');
  if (url.protocol !== 'https:' || url.pathname !== '/' || url.search || url.hash || url.username || url.password) throw new Error('PUBLIC_URL must be your public HTTPS origin.');
}
async function main() {
  if (Number(process.versions.node.split('.')[0]) < 24) throw new Error('Node.js 24 or newer is required.');
  if (process.env.NODE_ENV !== 'production') throw new Error('Set NODE_ENV=production for the publishing check.');
  const secret = process.env.SESSION_SECRET || '';
  if (secret.length < 32 || /replace-this|checkpoint-development|change-before/i.test(secret)) throw new Error('Generate a strong SESSION_SECRET using setup.');
  checkOrigin();
  const python = process.env.PYTHON_BIN || (process.platform === 'win32' ? 'python' : 'python3');
  if (spawnSync(python,['-c','import sys; sys.exit(0 if sys.version_info >= (3,10) else 1)'],{timeout:5000}).status !== 0) throw new Error('Python 3.10 or newer must be available.');
  const file = path.resolve(process.env.DATABASE_PATH || 'data/checkpoint.db');
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.accessSync(path.dirname(file),fs.constants.W_OK);
  const transport = smtpTransport();
  try { await transport.verify(); } catch { throw new Error('SMTP connection/authentication failed. Check host, port, credentials and network access.'); }
  finally { transport.close(); }
  console.log('Preflight passed: runtime, HTTPS origin, secret, writable data directory and SMTP connection/authentication.');
  console.log('Next: verify your sender with the provider, test a real password-reset email, and confirm persistent storage and HTTPS on the deployed host.');
}
main().catch(error => {console.error(error.message);process.exitCode=1;});
