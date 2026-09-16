import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import net from 'node:net';
import { fileURLToPath } from 'node:url';

const serverRoot = fileURLToPath(new URL('../', import.meta.url));

function listenOnRandomPort() {
  return new Promise((resolve, reject) => {
    const listener = net.createServer();
    listener.once('error', reject);
    listener.listen(0, '127.0.0.1', () => resolve(listener));
  });
}

test('server reports a clear port conflict and exits cleanly', async () => {
  const occupied = await listenOnRandomPort();
  const port = occupied.address().port;
  const child = spawn(process.execPath, ['src/index.js'], {
    cwd: serverRoot,
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: String(port),
      MONGODB_URI: 'mongodb://127.0.0.1:27018/qudspath_startup_test',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout.on('data', chunk => { output += chunk; });
  child.stderr.on('data', chunk => { output += chunk; });

  try {
    const [code] = await Promise.race([
      once(child, 'close'),
      new Promise((_, reject) => setTimeout(() => {
        child.kill();
        reject(new Error('server did not exit after a port conflict'));
      }, 4000)),
    ]);
    assert.equal(code, 1);
    assert.match(output, /already in use/);
  } finally {
    occupied.close();
  }
});
