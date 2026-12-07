const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const destination = path.join(root, '.env');
try {
  if (Number(process.versions.node.split('.')[0]) < 24) throw new Error('Install Node.js 24 or newer.');
  const production = process.argv.includes('--production');
  const address = process.argv.find((v) => v.startsWith('https://'));
  if (production && !address) throw new Error('Use: npm run setup -- --production https://your-public-address');
  if (address && new URL(address).origin !== address.replace(/\/$/, '')) throw new Error('Use the public HTTPS origin without a page path.');
  if (fs.existsSync(destination)) throw new Error('.env already exists. Your settings were preserved; edit that file directly if needed.');
  const commands = process.platform === 'win32' ? ['python', 'python3'] : ['python3', 'python'];
  const python = commands.find((cmd) => spawnSync(cmd, ['-c', 'import sys; sys.exit(0 if sys.version_info >= (3,10) else 1)'], { stdio: 'ignore', windowsHide: true }).status === 0);
  if (!python) throw new Error('Install Python 3.10 or newer and make it available in your terminal.');
  const content = `PORT=3000\nSESSION_SECRET=${crypto.randomBytes(48).toString('hex')}\nDISPLAY_TIME_ZONE=Asia/Riyadh\nPYTHON_BIN=${python}\nNODE_ENV=${production ? 'production' : 'development'}\nTRUST_PROXY=${production ? '1' : '0'}\nPUBLIC_URL=${address || 'http://localhost:3000'}\n`;
  fs.writeFileSync(destination, content, { flag: 'wx', mode: 0o600 });
  console.log('Configuration created. Run npm start. Keep .env and the database private.');
} catch (error) { console.error(error.message); process.exitCode = 1; }
