import { createHash, randomBytes, randomInt, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const DEMO_EMAIL = 'demo@brzeg.local';
export const DEMO_PASSWORD = 'BrzegDemo2026!';
export const SESSION_SECONDS = 8 * 60 * 60;
const DEMO_USER = 'user-demo';
export const MAX_INVESTMENT_BALANCE = 999999999;
export const INVESTMENT_RATE_PERCENT = 5;
const MAX_CATCH_UP_DAYS = 366;
const MAX_BALANCE_MESSAGE = 'Przekroczono maksymalne saldo konta inwestycyjnego (9 999 999,99 zł).';
const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit' });
const dayOf = (date) => dayFormat.format(date);
const nextDay = (day) => new Date(Date.parse(day + 'T00:00:00Z') + 86_400_000).toISOString().slice(0, 10);

export const dailyInterest = (cents) => Math.floor((cents * 10 + 36500) / 73000);

export class BankError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = 'BankError';
    this.status = status;
  }
}

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function inTransaction(db, callback) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = callback();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function parseAmount(amount) {
  if (typeof amount !== 'string' || !/^\d{1,7}(?:[.,]\d{1,2})?$/.test(amount.trim())) {
    throw new BankError('Podaj kwotę w PLN z maksymalnie dwoma miejscami po przecinku.');
  }
  const [whole, fraction = ''] = amount.trim().split(/[.,]/);
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (cents === 0) throw new BankError('Kwota musi być większa od zera.');
  return cents;
}

export function openBank(filename = process.env.BRZEG_DB_PATH || resolve('data/bank.sqlite'), { clock = () => new Date() } = {}) {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename, { timeout: 5000 });
  const existingColumns = db.prepare('PRAGMA table_info(accounts)').all();
  if (existingColumns.length > 0 && !existingColumns.some((column) => column.name === 'kind')) {
    db.close();
    throw new Error('Baza danych ma stary schemat (brak rodzaju rachunku). Uruchom aplikację na nowej bazie.');
  }
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
      salt TEXT NOT NULL, password_hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
      name TEXT NOT NULL, last_digits TEXT NOT NULL, position INTEGER NOT NULL,
      balance_cents INTEGER NOT NULL CHECK (balance_cents >= 0),
      kind TEXT NOT NULL CHECK (kind IN ('daily', 'savings', 'investment')),
      interest_through TEXT
    );
    CREATE UNIQUE INDEX IF NOT EXISTS one_investment_per_user ON accounts(user_id) WHERE kind = 'investment';
    CREATE TABLE IF NOT EXISTS interest_postings (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
      account_id TEXT NOT NULL REFERENCES accounts(id), day TEXT NOT NULL,
      amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
      balance_before INTEGER NOT NULL, balance_after INTEGER NOT NULL, posted_at TEXT NOT NULL,
      UNIQUE (account_id, day)
    );
    CREATE TABLE IF NOT EXISTS transfers (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
      source_id TEXT NOT NULL REFERENCES accounts(id),
      destination_id TEXT NOT NULL REFERENCES accounts(id),
      amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
      title TEXT NOT NULL, created_at TEXT NOT NULL, request_id TEXT NOT NULL,
      CHECK (source_id <> destination_id), UNIQUE (user_id, request_id)
    );
  `);

  inTransaction(db, () => {
    if (db.prepare('SELECT id FROM users WHERE id = ?').get(DEMO_USER)) return;
    const salt = randomBytes(16).toString('hex');
    const passwordHash = scryptSync(DEMO_PASSWORD, salt, 64).toString('hex');
    db.prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?)').run(DEMO_USER, DEMO_EMAIL, 'Anna', salt, passwordHash);

    const addAccount = db.prepare('INSERT INTO accounts (id, user_id, name, last_digits, position, balance_cents, kind) VALUES (?, ?, ?, ?, ?, ?, ?)');
    addAccount.run('daily', DEMO_USER, 'Konto osobiste', '4028', 1, 483050, 'daily');
    addAccount.run('savings', DEMO_USER, 'Konto oszczędnościowe', '7931', 2, 1250000, 'savings');

    const addTransfer = db.prepare('INSERT INTO transfers VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    const seededTransfers = [
      ['seed-1', 'daily', 'savings', 35000, 'Oszczędności na grudzień', 1],
      ['seed-2', 'savings', 'daily', 12000, 'Środki na wydatki', 3],
      ['seed-3', 'daily', 'savings', 50000, 'Miesięczne oszczędności', 8],
    ];
    for (const [id, source, destination, amount, title, daysAgo] of seededTransfers) {
      const createdAt = new Date(clock().getTime() - daysAgo * 86_400_000).toISOString();
      addTransfer.run(id, DEMO_USER, source, destination, amount, title, createdAt, id);
    }
  });

  function login(email, password) {
    if (typeof email !== 'string' || typeof password !== 'string' || email.length > 254 || password.length > 256) return null;
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.trim().toLowerCase());
    const hash = scryptSync(password, user?.salt ?? 'unused-demo-salt', 64);
    if (!user || !timingSafeEqual(hash, Buffer.from(user.password_hash, 'hex'))) return null;
    const token = randomBytes(32).toString('base64url');
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
    db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(hashToken(token), user.id, Date.now() + SESSION_SECONDS * 1000);
    accrueUser(user.id);
    return token;
  }

  function userForSession(token) {
    if (!token || !/^[\w-]{43}$/.test(token)) return null;
    return db.prepare(`
      SELECT users.id, users.name FROM sessions
      JOIN users ON sessions.user_id = users.id
      WHERE token_hash = ? AND expires_at > ?
    `).get(hashToken(token), Date.now()) ?? null;
  }

  function accrue(userId) {
    const today = dayOf(clock());
    const due = db.prepare(`
      SELECT id, balance_cents, interest_through FROM accounts
      WHERE user_id = ? AND kind = 'investment' AND interest_through < ?
    `).all(userId, today);
    const post = db.prepare(`
      INSERT INTO interest_postings VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (account_id, day) DO NOTHING
    `);
    for (const account of due) {
      let balance = account.balance_cents;
      let day = account.interest_through;
      for (let steps = 0; day < today && steps < MAX_CATCH_UP_DAYS; steps += 1) {
        day = nextDay(day);
        const amount = Math.min(dailyInterest(balance), MAX_INVESTMENT_BALANCE - balance);
        if (amount > 0 && post.run(randomUUID(), userId, account.id, day, amount, balance, balance + amount, clock().toISOString()).changes > 0) {
          balance += amount;
        }
      }
      db.prepare('UPDATE accounts SET balance_cents = ?, interest_through = ? WHERE id = ?').run(balance, day, account.id);
    }
  }

  function accrueUser(userId) {
    const pending = db.prepare(`
      SELECT 1 FROM accounts WHERE user_id = ? AND kind = 'investment' AND interest_through < ?
    `).get(userId, dayOf(clock()));
    if (pending) inTransaction(db, () => accrue(userId));
  }

  function readDashboard(userId) {
    const accounts = db.prepare(`
      SELECT id, name, last_digits AS lastDigits, balance_cents AS balance, kind
      FROM accounts WHERE user_id = ? ORDER BY position
    `).all(userId);
    const transfers = db.prepare(`
      SELECT t.id, t.title, t.amount_cents AS amount, t.created_at AS createdAt,
        src.name AS source, dst.name AS destination, 'transfer' AS type, NULL AS day, t.rowid AS seq
      FROM transfers t
      JOIN accounts src ON t.source_id = src.id
      JOIN accounts dst ON t.destination_id = dst.id
      WHERE t.user_id = ? ORDER BY t.created_at DESC, t.rowid DESC LIMIT 25
    `).all(userId);
    const interest = db.prepare(`
      SELECT p.id, 'Odsetki' AS title, p.amount_cents AS amount, p.posted_at AS createdAt,
        'Bank' AS source, dst.name AS destination, 'interest' AS type, p.day AS day, p.rowid AS seq
      FROM interest_postings p
      JOIN accounts dst ON p.account_id = dst.id
      WHERE p.user_id = ? ORDER BY p.posted_at DESC, p.day DESC LIMIT 25
    `).all(userId);
    const history = [...transfers, ...interest].sort((a, b) =>
      (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0) ||
      (a.type === b.type ? 0 : a.type === 'interest' ? -1 : 1) ||
      (a.day === b.day ? 0 : a.day < b.day ? 1 : -1) || b.seq - a.seq).slice(0, 25);
    return {
      accounts: accounts.map((row) => ({
        ...row,
        rate: row.kind === 'investment' ? INVESTMENT_RATE_PERCENT : null,
        limitReached: row.kind === 'investment' && row.balance >= MAX_INVESTMENT_BALANCE,
      })),
      transfers: history.map(({ seq, ...row }) => ({ ...row })),
    };
  }

  function dashboard(userId) {
    accrueUser(userId);
    return readDashboard(userId);
  }

  function openInvestmentAccount(userId) {
    return inTransaction(db, () => {
      if (!db.prepare('SELECT id FROM users WHERE id = ?').get(userId)) throw new BankError('Nie znaleziono użytkownika.', 404);
      if (db.prepare("SELECT id FROM accounts WHERE user_id = ? AND kind = 'investment'").get(userId)) {
        throw new BankError('Konto inwestycyjne już istnieje.', 409);
      }
      const { next } = db.prepare('SELECT COALESCE(MAX(position), 0) + 1 AS next FROM accounts WHERE user_id = ?').get(userId);
      db.prepare(`
        INSERT INTO accounts (id, user_id, name, last_digits, position, balance_cents, kind, interest_through)
        VALUES (?, ?, 'Konto inwestycyjne', ?, ?, 0, 'investment', ?)
      `).run(randomUUID(), userId, String(randomInt(1000, 10000)), next, dayOf(clock()));
      return readDashboard(userId);
    });
  }

  function transfer(userId, input) {
    const { sourceId, destinationId, amount, title, requestId } = input;
    if (typeof sourceId !== 'string' || typeof destinationId !== 'string' || sourceId === destinationId) {
      throw new BankError('Wybierz dwa różne rachunki.');
    }
    if (typeof title !== 'string' || title.trim().length > 100) {
      throw new BankError('Tytuł może mieć maksymalnie 100 znaków.');
    }
    if (typeof requestId !== 'string' || !/^[a-f\d-]{36}$/i.test(requestId)) {
      throw new BankError('Odśwież formularz i ponów próbę.');
    }

    const cents = parseAmount(amount);
    const transferTitle = title.trim() || 'Przelew własny';

    return inTransaction(db, () => {
      accrue(userId);
      const previous = db.prepare(`
        SELECT source_id, destination_id, amount_cents, title FROM transfers WHERE user_id = ? AND request_id = ?
      `).get(userId, requestId);
      if (previous) {
        if (previous.source_id !== sourceId || previous.destination_id !== destinationId ||
            previous.amount_cents !== cents || previous.title !== transferTitle) {
          throw new BankError('Identyfikator przelewu został już użyty dla innej operacji.', 409);
        }
        return readDashboard(userId);
      }

      const findAccount = db.prepare('SELECT balance_cents, kind FROM accounts WHERE id = ? AND user_id = ?');
      const source = findAccount.get(sourceId, userId);
      const destination = findAccount.get(destinationId, userId);
      if (!source || !destination) throw new BankError('Nie znaleziono wybranych rachunków.', 404);
      if (source.balance_cents < cents) throw new BankError('Brak wystarczających środków na rachunku.', 409);
      if (destination.kind === 'investment' && destination.balance_cents + cents > MAX_INVESTMENT_BALANCE) {
        throw new BankError(MAX_BALANCE_MESSAGE, 409);
      }

      const update = db.prepare('UPDATE accounts SET balance_cents = balance_cents + ? WHERE id = ? AND user_id = ?');
      update.run(-cents, sourceId, userId);
      update.run(cents, destinationId, userId);
      db.prepare('INSERT INTO transfers VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
        randomUUID(), userId, sourceId, destinationId, cents, transferTitle, clock().toISOString(), requestId,
      );
      return readDashboard(userId);
    });
  }

  return {
    login, userForSession, dashboard, transfer, openInvestmentAccount,
    logout: (token) => { if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token)); },
    close: () => db.close(),
  };
}

export function getBank() {
  globalThis.brzegBank ??= openBank();
  return globalThis.brzegBank;
}
