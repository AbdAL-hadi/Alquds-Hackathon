import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { apiClient, isHealthResponse } from '../src/apiClient.js';

test('apiClient reads real HTTP responses, preserves 503, and limits request duration', async t => {
  const { createServer } = await import('node:http');
  const server = createServer((req, res) => {
    if (req.url === '/api/slow') return;
    if (req.url === '/api/broken') { res.end('<html>proxy error</html>'); return; }
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/api/down') {
      res.statusCode = 503;
      res.end(JSON.stringify({ status: 'unavailable', server: 'up', database: 'down', error: { code: 'DATABASE_UNAVAILABLE' } }));
    } else res.end(JSON.stringify({ status: 'ready', server: 'up', database: 'up' }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (path, options) => originalFetch(`http://127.0.0.1:${port}${path}`, options);
  t.after(() => { globalThis.fetch = originalFetch; server.closeAllConnections(); server.close(); });

  assert.equal(isHealthResponse(await apiClient('/health')), true);
  await assert.rejects(apiClient('/down'), error => error.status === 503
    && error.code === 'DATABASE_UNAVAILABLE'
    && error.data.database === 'down');
  await assert.rejects(apiClient('/broken'), error => error.code === 'INVALID_RESPONSE');
  await assert.rejects(apiClient('/slow', { timeoutMs: 50 }), error => error.code === 'TIMEOUT');
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  await assert.rejects(apiClient('/health'), error => error.code === 'NETWORK_ERROR');
});

test('health validation rejects malformed and inconsistent responses', () => {
  assert.equal(isHealthResponse(null), false);
  assert.equal(isHealthResponse({ server: 'up', status: 'ready', database: 'down' }), false);
});

test('apiClient redacts join codes from development request logs', async () => {
  const source = await readFile(new URL('../src/apiClient.js', import.meta.url), 'utf8');
  assert.match(source, /redactApiLogUrl/);
  assert.match(source, /guide-sessions\\\/join-preview/);
  assert.match(source, /request \$\{options\.method \|\| 'GET'\} \$\{redactApiLogUrl\(requestUrl\)\}/);
  assert.doesNotMatch(source, /logRequest\(`request \$\{options\.method \|\| 'GET'\} \$\{requestUrl\}`, options\)/);
});
