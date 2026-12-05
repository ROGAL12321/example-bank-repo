import { NextResponse } from 'next/server';
import { action } from '../../../lib/http.js';
import { BankError, getBank } from '../../../lib/bank.js';
import { answerChat } from '../../../lib/chat.js';

export const POST = action(({ message }, user) => {
  if (typeof message !== 'string' || !message.trim() || message.length > 500) {
    throw new BankError('Wpisz wiadomość o długości do 500 znaków.');
  }
  return NextResponse.json({ answer: answerChat(message, getBank().dashboard(user.id)) });
});
