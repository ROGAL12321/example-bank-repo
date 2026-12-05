import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO_EMAIL, DEMO_PASSWORD, openBank, parseAmount } from '../lib/bank.js';
import { answerChat } from '../lib/chat.js';

const makeTransfer = (overrides = {}) => ({
  sourceId: 'daily', destinationId: 'savings', amount: '125,50',
  title: 'Test oszczędności', requestId: randomUUID(), ...overrides,
});

function signedInBank(context) {
  const bank = openBank(':memory:');
  context.after(() => bank.close());
  const token = bank.login(DEMO_EMAIL, DEMO_PASSWORD);
  return { bank, user: bank.userForSession(token) };
}

test('amounts use integer grosze and reject invalid precision, format and zero', () => {
  assert.equal(parseAmount('125,50'), 12550);
  assert.equal(parseAmount('0.01'), 1);
  assert.throws(() => parseAmount('1.001'));
  assert.throws(() => parseAmount('0'));
  assert.throws(() => parseAmount('-100'));
  assert.throws(() => parseAmount(10));
});

test('session requires a valid password and logout invalidates it', (context) => {
  const bank = openBank(':memory:');
  context.after(() => bank.close());
  assert.equal(bank.login(DEMO_EMAIL, 'wrong'), null);
  const token = bank.login(DEMO_EMAIL, DEMO_PASSWORD);
  assert.equal(bank.userForSession(token).name, 'Anna');
  bank.logout(token);
  assert.equal(bank.userForSession(token), null);
});

test('transfer updates both accounts once, keeps total and records history', (context) => {
  const { bank, user } = signedInBank(context);
  const request = makeTransfer();
  const before = bank.dashboard(user.id);
  assert.equal(Object.getPrototypeOf(before.accounts[0]), Object.prototype);
  assert.equal(Object.getPrototypeOf(before.transfers[0]), Object.prototype);
  const after = bank.transfer(user.id, request);
  assert.deepEqual(after.accounts.map((account) => account.balance), [470500, 1262550]);
  assert.equal(after.transfers.length, before.transfers.length + 1);
  assert.equal(after.transfers[0].title, request.title);
  assert.equal(after.transfers[0].amount, 12550);
  assert.deepEqual(bank.transfer(user.id, request), after);
  assert.throws(() => bank.transfer(user.id, { ...request, amount: '1' }), { status: 409 });
});

test('rejected transfers leave funds and history untouched', (context) => {
  const { bank, user } = signedInBank(context);
  const before = bank.dashboard(user.id);
  assert.throws(() => bank.transfer(user.id, makeTransfer({ amount: '9900' })), { status: 409 });
  assert.throws(() => bank.transfer(user.id, makeTransfer({ destinationId: 'daily' })), { status: 400 });
  assert.throws(() => bank.transfer(user.id, makeTransfer({ destinationId: 'other' })), { status: 404 });
  assert.throws(() => bank.transfer('someone-else', makeTransfer()), { status: 404 });
  assert.deepEqual(bank.dashboard(user.id), before);
});

test('file database retains the transfer and chatbot reads updated balances', () => {
  const directory = mkdtempSync(join(tmpdir(), 'brzeg-test-'));
  const filename = join(directory, 'bank.sqlite');
  try {
    const first = openBank(filename);
    try {
      const user = first.userForSession(first.login(DEMO_EMAIL, DEMO_PASSWORD));
      first.transfer(user.id, makeTransfer());
    } finally { first.close(); }

    const reopened = openBank(filename);
    try {
      const user = reopened.userForSession(reopened.login(DEMO_EMAIL, DEMO_PASSWORD));
      const data = reopened.dashboard(user.id);
      assert.equal(data.accounts[0].balance, 470500);
      assert.match(answerChat('Jakie mam saldo?', data), /4\s705,00\s*zł/);
      assert.match(answerChat('Pokaż ostatni przelew', data), /125,50\s*zł/);
      assert.match(answerChat('Jak przelać środki?', data), /formularzu/);
    } finally { reopened.close(); }
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
