import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const DEMO_EMAIL = 'demo@brzeg.local';
export const DEMO_PASSWORD = 'BrzegDemo2026!';
export const SESSION_SECONDS = 8 * 60 * 60;
const DEMO_USER = 'user-demo';

export class BankError extends Error {
  constructor(message, status = 400) {
    super(message);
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

export function openBank(filename = process.env.BRZEG_DB_PATH || resolve('data/bank.sqlite')) {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename, { timeout: 5000 });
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
      balance_cents INTEGER NOT NULL CHECK (balance_cents >= 0)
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

    const addAccount = db.prepare('INSERT INTO accounts VALUES (?, ?, ?, ?, ?, ?)');
    addAccount.run('daily', DEMO_USER, 'Konto osobiste', '4028', 1, 483050);
    addAccount.run('savings', DEMO_USER, 'Konto oszczędnościowe', '7931', 2, 1250000);

    const addTransfer = db.prepare('INSERT INTO transfers VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    const seededTransfers = [
      ['seed-1', 'daily', 'savings', 35000, 'Oszczędności na grudzień', 1],
      ['seed-2', 'savings', 'daily', 12000, 'Środki na wydatki', 3],
      ['seed-3', 'daily', 'savings', 50000, 'Miesięczne oszczędności', 8],
    ];
    for (const [id, source, destination, amount, title, daysAgo] of seededTransfers) {
      const createdAt = new Date(Date.now() - daysAgo * 86_400_000).toISOString();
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

  function dashboard(userId) {
    const accounts = db.prepare(`
      SELECT id, name, last_digits AS lastDigits, balance_cents AS balance
      FROM accounts WHERE user_id = ? ORDER BY position
    `).all(userId);
    const transfers = db.prepare(`
      SELECT t.id, t.title, t.amount_cents AS amount, t.created_at AS createdAt,
        src.name AS source, dst.name AS destination
      FROM transfers t
      JOIN accounts src ON t.source_id = src.id
      JOIN accounts dst ON t.destination_id = dst.id
      WHERE t.user_id = ? ORDER BY t.created_at DESC, t.rowid DESC LIMIT 25
    `).all(userId);
    return {
      accounts: accounts.map((row) => ({ ...row })),
      transfers: transfers.map((row) => ({ ...row })),
    };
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
      const previous = db.prepare(`
        SELECT source_id, destination_id, amount_cents, title FROM transfers WHERE user_id = ? AND request_id = ?
      `).get(userId, requestId);
      if (previous) {
        if (previous.source_id !== sourceId || previous.destination_id !== destinationId ||
            previous.amount_cents !== cents || previous.title !== transferTitle) {
          throw new BankError('Identyfikator przelewu został już użyty dla innej operacji.', 409);
        }
        return dashboard(userId);
      }

      const findAccount = db.prepare('SELECT balance_cents FROM accounts WHERE id = ? AND user_id = ?');
      const source = findAccount.get(sourceId, userId);
      if (!source || !findAccount.get(destinationId, userId)) {
        throw new BankError('Nie znaleziono wybranych rachunków.', 404);
      }
      if (source.balance_cents < cents) throw new BankError('Brak wystarczających środków na rachunku.', 409);

      const update = db.prepare('UPDATE accounts SET balance_cents = balance_cents + ? WHERE id = ? AND user_id = ?');
      update.run(-cents, sourceId, userId);
      update.run(cents, destinationId, userId);
      db.prepare('INSERT INTO transfers VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
        randomUUID(), userId, sourceId, destinationId, cents, transferTitle, new Date().toISOString(), requestId,
      );
      return dashboard(userId);
    });
  }

  return {
    login, userForSession, dashboard, transfer,
    logout: (token) => { if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token)); },
    close: () => db.close(),
  };
}

export function getBank() {
  globalThis.brzegBank ??= openBank();
  return globalThis.brzegBank;
}
