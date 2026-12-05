import { NextResponse } from 'next/server';
import { action, setSession } from '../../../lib/http.js';
import { BankError, getBank, SESSION_SECONDS } from '../../../lib/bank.js';

export const POST = action(({ email, password }) => {
  const token = getBank().login(email, password);
  if (!token) throw new BankError('Nieprawidłowy e-mail lub hasło.', 401);
  const response = NextResponse.json({ ok: true });
  setSession(response, token, SESSION_SECONDS);
  return response;
}, { auth: false });
