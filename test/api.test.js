import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO_EMAIL, DEMO_PASSWORD, openBank } from '../lib/bank.js';

const freePort = () => new Promise((done) => {
  const server = createServer().listen(0, '127.0.0.1', () => { const { port } = server.address(); server.close(() => done(port)); });
});

async function startServer(directory) {
  const port = await freePort();
  const filename = join(directory, 'bank.sqlite');
  const distDir = '.next-test-' + port;
  openBank(filename).close();
  const child = spawn(process.execPath, [resolve('node_modules/next/dist/bin/next'), 'dev', '--hostname', '127.0.0.1', '-p', String(port)], {
    env: { ...process.env, BRZEG_DB_PATH: filename, BRZEG_DIST_DIR: distDir, NEXT_TELEMETRY_DISABLED: '1' },
    stdio: process.env.BRZEG_TEST_LOG ? 'inherit' : 'ignore',
  });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 120; i += 1) {
    try { if ((await fetch(base + '/')).status === 200) return { base, child, filename, distDir }; } catch { /* not ready */ }
    await new Promise((wait) => setTimeout(wait, 500));
  }
  child.kill();
  rmSync(distDir, { recursive: true, force: true });
  throw new Error('Serwer testowy nie wystartował.');
}

test('HTTP: account opening endpoint, security checks, limit and error messages', { timeout: 180_000 }, async (context) => {
  const directory = mkdtempSync(join(tmpdir(), 'brzeg-api-'));
  const { base, child, filename, distDir } = await startServer(directory);
  context.after(() => { child.kill(); rmSync(directory, { recursive: true, force: true }); rmSync(distDir, { recursive: true, force: true }); });

  const call = (path, { body = {}, cookie, headers = {}, raw } = {}) => fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...headers },
    body: raw ?? JSON.stringify(body),
  });
  const loginResponse = await call('/api/login', { body: { email: DEMO_EMAIL, password: DEMO_PASSWORD } });
  assert.equal(loginResponse.status, 200);
  const cookie = loginResponse.headers.get('set-cookie').split(';')[0];
  let investmentId;

  await context.test('TC-007: same checks as other operations, no account created on failure', async () => {
    assert.equal((await call('/api/accounts')).status, 401);
    assert.equal((await call('/api/accounts', { cookie: 'brzeg_session=' + 'a'.repeat(43) })).status, 401);
    assert.equal((await call('/api/accounts', { cookie, headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403);
    assert.equal((await call('/api/accounts', { cookie, headers: { Origin: 'http://evil.example' } })).status, 403);
    assert.equal((await call('/api/accounts', { cookie, headers: { 'Content-Type': 'text/plain' } })).status, 415);
    assert.equal((await call('/api/accounts', { cookie, raw: '[1]' })).status, 400);
    assert.equal((await call('/api/accounts', { cookie, raw: 'nie json' })).status, 400);
    const raw = new DatabaseSync(filename);
    try { assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM accounts WHERE kind = 'investment'").get().n, 0); } finally { raw.close(); }
  });

  await context.test('TC-001/003/065: opens once; client cannot set rate, balance or kind', async () => {
    const opened = await call('/api/accounts', { cookie, body: { rate: 99, balance: 100000000, kind: 'savings', userId: 'x', name: '<script>' } });
    assert.equal(opened.status, 200);
    const data = await opened.json();
    const inv = data.accounts[2];
    investmentId = inv.id;
    assert.equal(data.accounts.length, 3);
    assert.deepEqual([inv.kind, inv.balance, inv.rate, inv.name], ['investment', 0, 5, 'Konto inwestycyjne']);
    const again = await call('/api/accounts', { cookie });
    assert.equal(again.status, 409);
    assert.match((await again.json()).error, /już istnieje/);
    const parallel = await Promise.all([call('/api/accounts', { cookie }), call('/api/accounts', { cookie })]);
    assert.deepEqual(parallel.map((response) => response.status), [409, 409]);
  });

  await context.test('TC-027/033/036/038/064: transfers to the investment account over HTTP', async () => {
    const id = investmentId;
    const send = (overrides) => call('/api/transfers', { cookie, body: { sourceId: 'savings', destinationId: id, amount: '1000', title: "'; DROP TABLE accounts;--", requestId: randomUUID(), ...overrides } });
    const ok = await send({});
    assert.equal(ok.status, 200);
    assert.equal((await ok.json()).accounts[2].balance, 100000);

    const raw = new DatabaseSync(filename, { timeout: 5000 });
    try { raw.prepare("UPDATE accounts SET balance_cents = 999900000 WHERE kind = 'investment'").run(); } finally { raw.close(); }
    const tooMuch = await send({ amount: '1000' });
    assert.equal(tooMuch.status, 409);
    assert.match((await tooMuch.json()).error, /maksymalne saldo/);
    const same = await send({ destinationId: 'savings' });
    assert.equal(same.status, 400);
    const missing = await send({ destinationId: 'nie-ma-takiego' });
    assert.equal(missing.status, 404);
    const failure = await send({ requestId: 'zly' });
    assert.equal(failure.status, 400);
    const text = JSON.stringify(await failure.json());
    assert.doesNotMatch(text, /SELECT|sqlite|at \w+ \(/i);
  });

  await context.test('TC-056: assistant answers over HTTP for the investment account', async () => {
    const response = await call('/api/chat', { cookie, body: { message: 'saldo inwestycyjne' } });
    assert.equal(response.status, 200);
    assert.match((await response.json()).answer, /^Konto inwestycyjne: /);
    const open = await call('/api/chat', { cookie, body: { message: 'Otwórz konto inwestycyjne' } });
    assert.match((await open.json()).answer, /Mogę podać saldo/);
  });
});
