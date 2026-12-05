import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { action, COOKIE, setSession } from '../../../lib/http.js';
import { getBank } from '../../../lib/bank.js';

export const POST = action(async () => {
  const jar = await cookies();
  getBank().logout(jar.get(COOKIE)?.value);
  const response = NextResponse.json({ ok: true });
  setSession(response, '', 0);
  return response;
}, { auth: false });
