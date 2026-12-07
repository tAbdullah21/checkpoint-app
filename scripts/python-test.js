require('dotenv').config({ quiet: true });
const { spawnSync } = require('node:child_process');
const command = process.env.PYTHON_BIN || (process.platform === 'win32' ? 'python' : 'python3');
const result = spawnSync(command, ['-m', 'unittest', 'discover', '-s', 'python', '-p', 'test_*.py'], { stdio: 'inherit', windowsHide: true });
if (result.error) console.error('Python could not start. Check PYTHON_BIN in .env.');
process.exitCode = result.status === 0 ? 0 : 1;
