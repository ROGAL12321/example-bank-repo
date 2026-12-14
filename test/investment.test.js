import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO_EMAIL, DEMO_PASSWORD, MAX_INVESTMENT_BALANCE, dailyInterest, openBank } from '../lib/bank.js';
import { answerChat } from '../lib/chat.js';
import { allocationSegments, defaultTransferPair, formatDay, money } from '../lib/presentation.js';

const D0 = '2027-03-10T10:00:00Z';
const makeClock = (iso = D0) => {
  let now = new Date(iso);
  const clock = () => new Date(now);
  clock.set = (value) => { now = new Date(value); };
  clock.addDays = (days) => { now = new Date(now.getTime() + days * 86_400_000); };
  return clock;
};
const transferOf = (overrides = {}) => ({
  sourceId: 'daily', destinationId: 'savings', amount: '10', title: 'Test', requestId: randomUUID(), ...overrides,
});
const investmentOf = (data) => data.accounts.find((account) => account.kind === 'investment');
const interestOf = (data) => data.transfers.filter((entry) => entry.type === 'interest');
const sum = (data) => data.accounts.reduce((total, account) => total + account.balance, 0);

function setup(context, { file = false, clock = makeClock(), open = true } = {}) {
  let directory = null;
  let filename = ':memory:';
  if (file) {
    directory = mkdtempSync(join(tmpdir(), 'brzeg-inv-'));
    filename = join(directory, 'bank.sqlite');
  }
  const bank = openBank(filename, { clock });
  const raw = file ? new DatabaseSync(filename, { timeout: 5000 }) : null;
  context.after(() => {
    raw?.close();
    bank.close();
    if (directory) rmSync(directory, { recursive: true, force: true });
  });
  const user = bank.userForSession(bank.login(DEMO_EMAIL, DEMO_PASSWORD));
  if (open) bank.openInvestmentAccount(user.id);
  const setBalance = (cents) => raw.prepare("UPDATE accounts SET balance_cents = ? WHERE kind = 'investment'").run(cents);
  const postings = () => raw.prepare('SELECT day, amount_cents AS amount FROM interest_postings ORDER BY day').all();
  return { bank, user, clock, raw, filename, setBalance, postings };
}

const deposit = (bank, user, amount, from = 'savings') => {
  const inv = investmentOf(bank.dashboard(user.id));
  return bank.transfer(user.id, transferOf({ sourceId: from, destinationId: inv.id, amount }));
};

test('dailyInterest: 5%/365, integer grosze, rounds half up', () => {
  const table = [[0, 0], [3000, 0], [3649, 0], [3650, 1], [3651, 1], [7300, 1], [10000, 1], [10950, 2], [100000, 14], [1000000, 137], [999999900, 136986]];
  for (const [cents, expected] of table) assert.equal(dailyInterest(cents), expected, `saldo ${cents} gr`);
});

test('TC-006: demo data still creates exactly two accounts without investment account', (context) => {
  const { bank, user } = setup(context, { open: false });
  const data = bank.dashboard(user.id);
  assert.deepEqual(data.accounts.map((account) => account.kind), ['daily', 'savings']);
  assert.equal(investmentOf(data), undefined);
});

test('TC-001/002 AC-1: opening creates third account with 0 balance and keeps total', (context) => {
  const { bank, user } = setup(context, { open: false });
  const before = bank.dashboard(user.id);
  const after = bank.openInvestmentAccount(user.id);
  assert.equal(after.accounts.length, 3);
  const inv = investmentOf(after);
  assert.equal(inv.balance, 0);
  assert.equal(inv.rate, 5);
  assert.match(inv.lastDigits, /^\d{4}$/);
  assert.equal(inv.name, 'Konto inwestycyjne');
  assert.equal(sum(after), sum(before));
  assert.equal(after.accounts[2].id, inv.id);
  assert.deepEqual(after.accounts.slice(0, 2), before.accounts.slice(0, 2));
});

test('TC-003 AC-2/EX-1: second investment account is refused', (context) => {
  const { bank, user } = setup(context);
  const before = bank.dashboard(user.id);
  assert.throws(() => bank.openInvestmentAccount(user.id), { status: 409, message: /już istnieje/ });
  assert.deepEqual(bank.dashboard(user.id), before);
});

test('TC-004: two connections racing to open the account yield exactly one', (context) => {
  const { bank, user, raw, filename } = setup(context, { file: true, open: false });
  const other = openBank(filename, { clock: makeClock() });
  context.after(() => other.close());
  const results = [bank, other].map((instance) => { try { instance.openInvestmentAccount(user.id); return 'ok'; } catch (error) { return error.status; } });
  assert.deepEqual(results.sort(), [409, 'ok']);
  assert.equal(raw.prepare("SELECT COUNT(*) AS n FROM accounts WHERE kind = 'investment'").get().n, 1);
});

test('TC-008/BR-10: clients are isolated; unknown user cannot open an account', (context) => {
  const { bank, user, raw } = setup(context, { file: true });
  raw.prepare("INSERT INTO users VALUES ('u2', 'b@brzeg.local', 'Bartek', 's', 'h')").run();
  const other = bank.openInvestmentAccount('u2');
  assert.equal(other.accounts.length, 1);
  assert.equal(bank.dashboard('u2').accounts.length, 1);
  const theirs = investmentOf(other).id;
  assert.throws(() => bank.transfer(user.id, transferOf({ destinationId: theirs })), { status: 404 });
  assert.equal(investmentOf(bank.dashboard(user.id)).balance, 0);
  assert.throws(() => bank.openInvestmentAccount('ghost'), { status: 404 });
});

test('TC-010/011/012/013 AC-3/4/5: reference table of daily interest', (context) => {
  const table = [[1000000, 137], [10000, 1], [3000, 0], [3649, 0], [3650, 1], [3651, 1], [7300, 1], [10950, 2], [100000, 14]];
  for (const [balance, expected] of table) {
    const { bank, user, clock, setBalance } = setup(context, { file: true });
    setBalance(balance);
    clock.addDays(1);
    const data = bank.dashboard(user.id);
    assert.equal(investmentOf(data).balance, balance + expected, `saldo ${balance}`);
    assert.equal(interestOf(data).length, expected > 0 ? 1 : 0);
    if (expected > 0) assert.equal(interestOf(data)[0].amount, expected);
  }
});

test('TC-014/015 AC-7: three days capitalise and are posted separately, in date order', (context) => {
  const { bank, user, clock, setBalance, postings } = setup(context, { file: true });
  setBalance(1000000);
  clock.addDays(3);
  const data = bank.dashboard(user.id);
  assert.equal(investmentOf(data).balance, 1000411);
  assert.deepEqual(postings().map((row) => row.amount), [137, 137, 137]);
  assert.deepEqual(postings().map((row) => row.day), ['2027-03-11', '2027-03-12', '2027-03-13']);
  assert.deepEqual(interestOf(data).map((entry) => entry.day), ['2027-03-13', '2027-03-12', '2027-03-11']);
});

test('TC-019/020/022 AC-8: same day, repeated reads, restart and second connection post once', (context) => {
  const { bank, user, clock, setBalance, postings, filename } = setup(context, { file: true });
  setBalance(1000000);
  clock.addDays(1);
  const first = bank.dashboard(user.id);
  for (let i = 0; i < 10; i += 1) assert.deepEqual(bank.dashboard(user.id), first);
  bank.login(DEMO_EMAIL, DEMO_PASSWORD);
  const second = openBank(filename, { clock });
  context.after(() => second.close());
  assert.deepEqual(second.dashboard(user.id), first);
  second.login(DEMO_EMAIL, DEMO_PASSWORD);
  assert.equal(postings().length, 1);
  assert.equal(investmentOf(first).balance, 1000137);
});

test('TC-009/039 AC-6/EX-9: deposit on the opening day earns from the next day', (context) => {
  const { bank, user, clock } = setup(context);
  deposit(bank, user, '1000');
  assert.equal(interestOf(bank.dashboard(user.id)).length, 0);
  clock.set('2027-03-10T22:59:00Z');
  assert.equal(investmentOf(bank.dashboard(user.id)).balance, 100000);
  clock.set('2027-03-10T23:01:00Z');
  const data = bank.dashboard(user.id);
  assert.equal(investmentOf(data).balance, 100014);
  assert.equal(interestOf(data)[0].day, '2027-03-11');
});

test('TC-016: DST changes give exactly one posting per calendar day', (context) => {
  const cases = [['2027-03-26T12:00:00Z', ['2027-03-27', '2027-03-28', '2027-03-29', '2027-03-30']],
    ['2027-10-29T12:00:00Z', ['2027-10-30', '2027-10-31', '2027-11-01', '2027-11-02']]];
  for (const [start, days] of cases) {
    const { bank, user, clock, setBalance, postings } = setup(context, { file: true, clock: makeClock(start) });
    setBalance(1000000);
    clock.addDays(4);
    bank.dashboard(user.id);
    assert.deepEqual(postings().map((row) => row.day), days);
  }
});

test('TC-017: day boundary follows Europe/Warsaw, not UTC', (context) => {
  const cases = [['2027-06-30T19:00:00Z', '2027-06-30T22:30:00Z', '2027-07-01'], ['2027-01-31T21:00:00Z', '2027-01-31T23:30:00Z', '2027-02-01']];
  for (const [open, later, day] of cases) {
    const { bank, user, clock, setBalance, postings } = setup(context, { file: true, clock: makeClock(open) });
    setBalance(1000000);
    clock.set(later);
    bank.dashboard(user.id);
    assert.deepEqual(postings().map((row) => row.day), [day]);
  }
});

test('TC-018: leap year uses 5%/365 and posts 29 February', (context) => {
  const { bank, user, clock, setBalance, postings } = setup(context, { file: true, clock: makeClock('2028-02-27T12:00:00Z') });
  setBalance(1000000);
  clock.addDays(3);
  bank.dashboard(user.id);
  assert.deepEqual(postings().map((row) => row.day), ['2028-02-28', '2028-02-29', '2028-03-01']);
  assert.deepEqual(postings().map((row) => row.amount), [137, 137, 137]);
});

test('TC-021: a clock moved backwards never posts again', (context) => {
  const { bank, user, clock, setBalance, postings } = setup(context, { file: true });
  setBalance(1000000);
  clock.addDays(5);
  const after = bank.dashboard(user.id);
  clock.addDays(-3);
  assert.deepEqual(bank.dashboard(user.id), after);
  clock.addDays(3);
  assert.deepEqual(bank.dashboard(user.id), after);
  assert.equal(postings().length, 5);
});

test('TC-023: deposit after a long break does not change interest for the missed days', (context) => {
  const { bank, user, clock, setBalance, postings } = setup(context, { file: true });
  setBalance(100000);
  const inv = investmentOf(bank.dashboard(user.id));
  clock.addDays(30);
  let expected = 100000;
  for (let i = 0; i < 30; i += 1) expected += dailyInterest(expected);
  const data = bank.transfer(user.id, transferOf({ sourceId: 'savings', destinationId: inv.id, amount: '10000' }));
  assert.equal(investmentOf(data).balance, expected + 1000000);
  assert.equal(postings().length, 30);
});

test('TC-024: withdrawal after a long break is preceded by interest on the old balance', (context) => {
  const { bank, user, clock, setBalance } = setup(context, { file: true });
  setBalance(10000000);
  const inv = investmentOf(bank.dashboard(user.id));
  clock.addDays(30);
  let expected = 10000000;
  for (let i = 0; i < 30; i += 1) expected += dailyInterest(expected);
  const data = bank.transfer(user.id, transferOf({ sourceId: inv.id, destinationId: 'daily', amount: '100000' }));
  assert.equal(investmentOf(data).balance, expected - 10000000);
});

test('TC-025 NFR-4: catch-up is limited to 366 days per request, the rest on the next one', (context) => {
  const { bank, user, clock, setBalance, postings } = setup(context, { file: true });
  setBalance(1000000);
  clock.addDays(400);
  bank.dashboard(user.id);
  assert.equal(postings().length, 366);
  bank.dashboard(user.id);
  assert.equal(postings().length, 400);
  bank.dashboard(user.id);
  assert.equal(postings().length, 400);
  assert.equal(new Set(postings().map((row) => row.day)).size, 400);
});

test('TC-026/047: empty or fully withdrawn account earns nothing and writes no entries', (context) => {
  const { bank, user, clock } = setup(context);
  clock.addDays(5);
  assert.equal(interestOf(bank.dashboard(user.id)).length, 0);
  deposit(bank, user, '1000');
  const inv = investmentOf(bank.dashboard(user.id));
  bank.transfer(user.id, transferOf({ sourceId: inv.id, destinationId: 'daily', amount: '1000' }));
  clock.addDays(3);
  const data = bank.dashboard(user.id);
  assert.equal(investmentOf(data).balance, 0);
  assert.equal(interestOf(data).length, 0);
});

test('TC-027 AC-9/EX-2: deposit above the maximum balance is rejected whole', (context) => {
  const { bank, user, setBalance } = setup(context, { file: true });
  setBalance(999900000);
  const before = bank.dashboard(user.id);
  const inv = investmentOf(before);
  assert.throws(() => bank.transfer(user.id, transferOf({ sourceId: 'savings', destinationId: inv.id, amount: '1000' })), { status: 409, message: /maksymalne saldo/ });
  assert.deepEqual(bank.dashboard(user.id), before);
});

test('TC-028/037: deposit to exactly the limit works, one grosz more is rejected, retry is idempotent', (context) => {
  const { bank, user, setBalance } = setup(context, { file: true });
  setBalance(MAX_INVESTMENT_BALANCE - 1);
  const inv = investmentOf(bank.dashboard(user.id));
  const request = transferOf({ destinationId: inv.id, amount: '0,01' });
  const after = bank.transfer(user.id, request);
  assert.equal(investmentOf(after).balance, MAX_INVESTMENT_BALANCE);
  assert.deepEqual(bank.transfer(user.id, request), after);
  assert.throws(() => bank.transfer(user.id, transferOf({ destinationId: inv.id, amount: '0,01' })), { status: 409 });
});

test('TC-029: two deposits that together exceed the limit - only one is accepted', (context) => {
  const { bank, user, filename, setBalance } = setup(context, { file: true });
  setBalance(999900000);
  const other = openBank(filename, { clock: makeClock() });
  context.after(() => other.close());
  const inv = investmentOf(bank.dashboard(user.id));
  const outcomes = [[bank, 'daily'], [other, 'savings']].map(([instance, from]) => {
    try { instance.transfer(user.id, transferOf({ sourceId: from, destinationId: inv.id, amount: '600' })); return 'ok'; } catch (error) { return error.status; }
  });
  assert.deepEqual(outcomes.sort(), [409, 'ok']);
  assert.ok(investmentOf(bank.dashboard(user.id)).balance <= MAX_INVESTMENT_BALANCE);
});

test('TC-030 AC-10/EX-5: balance at the limit does not grow and is flagged', (context) => {
  const { bank, user, clock, setBalance, postings } = setup(context, { file: true });
  setBalance(MAX_INVESTMENT_BALANCE);
  clock.addDays(1);
  const data = bank.dashboard(user.id);
  assert.equal(investmentOf(data).balance, MAX_INVESTMENT_BALANCE);
  assert.equal(investmentOf(data).limitReached, true);
  assert.equal(interestOf(data).length, 0);
  assert.equal(postings().length, 0);
});

test('TC-031 OQ-6: interest that would exceed the limit is credited up to the limit', (context) => {
  const { bank, user, clock, setBalance } = setup(context, { file: true });
  setBalance(999999900);
  clock.addDays(1);
  const data = bank.dashboard(user.id);
  assert.equal(investmentOf(data).balance, MAX_INVESTMENT_BALANCE);
  assert.equal(interestOf(data)[0].amount, 99);
});

test('TC-032: the limit does not block withdrawals, interest resumes afterwards', (context) => {
  const { bank, user, clock, setBalance } = setup(context, { file: true });
  setBalance(MAX_INVESTMENT_BALANCE);
  const inv = investmentOf(bank.dashboard(user.id));
  const data = bank.transfer(user.id, transferOf({ sourceId: inv.id, destinationId: 'daily', amount: '100' }));
  assert.equal(investmentOf(data).balance, MAX_INVESTMENT_BALANCE - 10000);
  assert.equal(investmentOf(data).limitReached, false);
  clock.addDays(1);
  assert.ok(investmentOf(bank.dashboard(user.id)).balance > MAX_INVESTMENT_BALANCE - 10000);
});

test('TC-033/034 AC-11: deposits from both accounts and a full withdrawal', (context) => {
  const { bank, user } = setup(context);
  const inv = investmentOf(bank.dashboard(user.id));
  bank.transfer(user.id, transferOf({ destinationId: inv.id, amount: '500' }));
  const data = bank.transfer(user.id, transferOf({ sourceId: 'savings', destinationId: inv.id, amount: '1000' }));
  assert.deepEqual(data.accounts.map((account) => account.balance), [433050, 1150000, 150000]);
  assert.equal(sum(data), 483050 + 1250000);
  assert.equal(data.transfers.filter((entry) => entry.type === 'transfer').length, 5);
  const out = bank.transfer(user.id, transferOf({ sourceId: inv.id, destinationId: 'daily', amount: '1500' }));
  assert.equal(investmentOf(out).balance, 0);
});

test('TC-035/038: withdrawal over balance and other validation rules still apply', (context) => {
  const { bank, user } = setup(context);
  const inv = investmentOf(deposit(bank, user, '1000'));
  const before = bank.dashboard(user.id);
  const withdraw = (overrides) => bank.transfer(user.id, transferOf({ sourceId: inv.id, destinationId: 'daily', ...overrides }));
  assert.throws(() => withdraw({ amount: '1000,01' }), { status: 409, message: 'Brak wystarczających środków na rachunku.' });
  assert.throws(() => withdraw({ destinationId: inv.id }), { status: 400, message: 'Wybierz dwa różne rachunki.' });
  for (const amount of ['0', '0,001', '12345678', '-5']) assert.throws(() => withdraw({ amount }), { status: 400 });
  assert.throws(() => withdraw({ title: 'x'.repeat(101) }), { status: 400 });
  assert.throws(() => withdraw({ requestId: 'zly' }), { status: 400 });
  assert.deepEqual(bank.dashboard(user.id), before);
});

test('TC-036: idempotency of deposits to the investment account', (context) => {
  const { bank, user } = setup(context);
  const inv = investmentOf(bank.dashboard(user.id));
  const request = transferOf({ destinationId: inv.id, amount: '100' });
  const first = bank.transfer(user.id, request);
  assert.deepEqual(bank.transfer(user.id, request), first);
  assert.throws(() => bank.transfer(user.id, { ...request, amount: '101' }), { status: 409, message: /już użyty/ });
  assert.equal(investmentOf(bank.dashboard(user.id)).balance, 10000);
});

test('TC-040: transfer and accrual from two connections stay consistent', (context) => {
  const { bank, user, clock, setBalance, filename } = setup(context, { file: true });
  setBalance(1000000);
  clock.addDays(40);
  const other = openBank(filename, { clock });
  context.after(() => other.close());
  const inv = investmentOf(other.dashboard(user.id));
  for (let i = 0; i < 20; i += 1) {
    bank.transfer(user.id, transferOf({ destinationId: inv.id, amount: '1' }));
    other.transfer(user.id, transferOf({ sourceId: inv.id, destinationId: 'daily', amount: '1' }));
  }
  const data = bank.dashboard(user.id);
  assert.ok(data.accounts.every((account) => account.balance >= 0));
  assert.deepEqual(other.dashboard(user.id), data);
});

test('TC-041 BR-9: failure while posting interest rolls everything back', (context) => {
  const { bank, user, clock, setBalance, raw, postings } = setup(context, { file: true });
  setBalance(1000000);
  clock.addDays(3);
  raw.exec("CREATE TRIGGER fail_posting BEFORE INSERT ON interest_postings WHEN NEW.day = '2027-03-12' BEGIN SELECT RAISE(ABORT, 'boom'); END");
  assert.throws(() => bank.dashboard(user.id));
  assert.equal(raw.prepare("SELECT balance_cents AS b FROM accounts WHERE kind = 'investment'").get().b, 1000000);
  assert.equal(postings().length, 0);
  raw.exec('DROP TRIGGER fail_posting');
  const data = bank.dashboard(user.id);
  assert.equal(postings().length, 3);
  assert.equal(investmentOf(data).balance, 1000411);
});

test('TC-042/043 AC-14: interest entry has amount, day, bank as source and survives the history query', (context) => {
  const { bank, user, clock, setBalance } = setup(context, { file: true });
  setBalance(1000000);
  clock.addDays(2);
  bank.transfer(user.id, transferOf());
  const data = bank.dashboard(user.id);
  const [entry] = interestOf(data);
  assert.equal(entry.title, 'Odsetki');
  assert.equal(entry.source, 'Bank');
  assert.equal(entry.destination, 'Konto inwestycyjne');
  assert.equal(entry.amount, 137);
  assert.ok(entry.createdAt && entry.day);
  assert.equal(interestOf(data).length, 2);
  assert.equal(data.transfers.filter((item) => item.type === 'transfer').length, 4);
  for (const item of data.transfers) assert.ok(item.amount > 0 && item.source && item.destination);
});

test('TC-044/045: history is limited to 25 entries, newest first, deterministic order', (context) => {
  const { bank, user, clock, setBalance } = setup(context, { file: true });
  setBalance(1000000);
  clock.addDays(30);
  const data = bank.dashboard(user.id);
  assert.equal(data.transfers.length, 25);
  const stamps = data.transfers.map((entry) => entry.createdAt);
  assert.deepEqual([...stamps].sort().reverse(), stamps);
  const days = interestOf(data).map((entry) => entry.day);
  assert.deepEqual([...days].sort().reverse(), days);
  assert.deepEqual(bank.dashboard(user.id), data);
});

test('TC-046: interest day is formatted as a Warsaw calendar date', () => {
  assert.match(formatDay('2027-07-01'), /^1 lip.? 2027$/);
  assert.match(formatDay('2027-12-31'), /^31 gru.? 2027$/);
});

test('TC-048/049/050/052: presentation helpers work for three accounts', () => {
  const accounts = [
    { id: 'daily', kind: 'daily', balance: 483050 },
    { id: 'savings', kind: 'savings', balance: 1250000 },
    { id: 'inv', kind: 'investment', balance: 1000000 },
  ];
  const pair = defaultTransferPair(accounts);
  assert.notEqual(pair.sourceId, pair.destinationId);
  assert.ok(accounts.some((account) => account.id === pair.destinationId));
  const segments = allocationSegments(accounts);
  assert.deepEqual(segments.map((segment) => segment.label), ['Osobiste', 'Oszczędnościowe', 'Inwestycyjne']);
  assert.ok(Math.abs(segments.reduce((total, segment) => total + segment.percent, 0) - 100) < 1e-9);
  const empty = allocationSegments(accounts.map((account) => ({ ...account, balance: 0 })));
  assert.ok(empty.every((segment) => segment.percent === 0));
  assert.deepEqual(allocationSegments(accounts.slice(0, 2)).map((segment) => segment.label), ['Osobiste', 'Oszczędnościowe']);
  assert.match(money(999999999), /^9\s999\s999,99\s*zł$/);
});

test('TC-056/057/058/060 AC-12: assistant understands the investment account', (context) => {
  const { bank, user, setBalance } = setup(context, { file: true });
  setBalance(1000137);
  const data = bank.dashboard(user.id);
  assert.match(answerChat('saldo inwestycyjne', data), /Konto inwestycyjne: 10\s001,37\s*zł/);
  for (const question of ['saldo inwestycyjne', 'stan konta inwestycyjnego', 'SALDO INWESTYCYJNE', 'Środki na inwestycyjnym']) {
    assert.equal(answerChat(question, data).split('\n').length, 1, question);
  }
  assert.equal(answerChat('Jakie mam saldo?', data).split('\n').length, 3);
  const savings = answerChat('saldo oszczędnościowe', data);
  assert.match(savings, /oszczędnościowe/);
  assert.doesNotMatch(savings, /inwestycyjne/);
  assert.doesNotMatch(answerChat('stan konta osobistego', data), /inwestycyjne|oszczędnościowe/);
  assert.match(answerChat('inwestycje', data), /Mogę podać saldo/);
  assert.match(answerChat('ile zarobiłem na inwestycyjnym', data), /Mogę podać saldo/);
  const without = setup(context, { open: false });
  assert.equal(answerChat('saldo inwestycyjne', without.bank.dashboard(without.user.id)), 'Brak pasujących rachunków.');
});

test('TC-059: "last operation" ignores interest entries and never prints empty source', (context) => {
  const { bank, user, clock, setBalance } = setup(context, { file: true });
  setBalance(1000000);
  clock.addDays(2);
  bank.transfer(user.id, transferOf({ amount: '77' }));
  clock.addDays(1);
  const data = bank.dashboard(user.id);
  assert.equal(data.transfers[0].type, 'interest');
  for (const question of ['Ostatni przelew', 'historia', 'ostatnia operacja']) {
    const answer = answerChat(question, data);
    assert.match(answer, /77,00\s*zł/);
    assert.doesNotMatch(answer, /undefined|null/);
  }
  const onlyInterest = { accounts: data.accounts, transfers: interestOf(data) };
  assert.equal(answerChat('ostatnia operacja', onlyInterest), 'Nie masz jeszcze żadnych operacji.');
});

test('TC-061: the assistant never opens accounts or moves money', (context) => {
  const { bank, user } = setup(context, { open: false });
  const data = bank.dashboard(user.id);
  for (const text of ['Otwórz konto inwestycyjne', 'wpłać 1000 na inwestycyjne']) answerChat(text, data);
  assert.deepEqual(bank.dashboard(user.id), data);
});

test('TC-067 BR-6: restart keeps data, balance equals sum of operations, total grows only by interest', (context) => {
  const { bank, user, clock, filename } = setup(context, { file: true });
  const start = sum(bank.dashboard(user.id));
  const inv = investmentOf(deposit(bank, user, '1000'));
  clock.addDays(3);
  bank.dashboard(user.id);
  bank.transfer(user.id, transferOf({ sourceId: inv.id, destinationId: 'daily', amount: '200' }));
  const before = bank.dashboard(user.id);
  const reopened = openBank(filename, { clock });
  context.after(() => reopened.close());
  const after = reopened.dashboard(user.id);
  assert.deepEqual(after, before);
  const interest = interestOf(after).reduce((total, entry) => total + entry.amount, 0);
  assert.equal(investmentOf(after).balance, 100000 + interest - 20000);
  assert.equal(sum(after), start + interest);
});

test('TC-005: an old database without the new columns is rejected with a clear message', (context) => {
  const directory = mkdtempSync(join(tmpdir(), 'brzeg-old-'));
  context.after(() => rmSync(directory, { recursive: true, force: true }));
  const filename = join(directory, 'old.sqlite');
  const old = new DatabaseSync(filename);
  old.exec(`CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, salt TEXT NOT NULL, password_hash TEXT NOT NULL);
    CREATE TABLE accounts (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, last_digits TEXT NOT NULL, position INTEGER NOT NULL, balance_cents INTEGER NOT NULL);`);
  old.close();
  assert.throws(() => openBank(filename), /nową bazę|nowej bazie|schemat/i);
});
