import { NextResponse } from 'next/server';
import { action } from '../../../lib/http.js';
import { getBank } from '../../../lib/bank.js';

export const POST = action((body, user) => NextResponse.json(getBank().openInvestmentAccount(user.id)));
