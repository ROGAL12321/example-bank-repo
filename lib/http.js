import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { BankError, getBank } from './bank.js';

export const COOKIE = 'brzeg_session';

export async function currentUser() {
  const jar = await cookies();
  return getBank().userForSession(jar.get(COOKIE)?.value);
}

export function setSession(response, value, maxAge) {
  response.cookies.set(COOKIE, value, { httpOnly: true, sameSite: 'strict', path: '/', maxAge });
}

export function action(fn, { auth = true } = {}) {
  return async function post(request) {
    try {
      const origin = request.headers.get('origin');
      if (request.headers.get('sec-fetch-site') === 'cross-site' ||
          (origin && (!URL.canParse(origin) || new URL(origin).host !== request.headers.get('host')))) {
        throw new BankError('Żądanie pochodzi spoza aplikacji.', 403);
      }
      if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') ?? '')) {
        throw new BankError('Wyślij dane w formacie JSON.', 415);
      }
      const user = auth ? await currentUser() : null;
      if (auth && !user) throw new BankError('Zaloguj się ponownie, aby kontynuować.', 401);
      const body = await request.json().catch(() => null);
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        throw new BankError('Niepoprawny format danych.');
      }
      return await fn(body, user);
    } catch (error) {
      if (error instanceof BankError || error?.name === 'BankError') return NextResponse.json({ error: error.message }, { status: error.status });
      console.error(error);
      return NextResponse.json({ error: 'Wystąpił błąd. Spróbuj ponownie.' }, { status: 500 });
    }
  };
}
