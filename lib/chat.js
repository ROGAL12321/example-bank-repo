import { money, formatDate } from './presentation.js';

export function answerChat(message, { accounts, transfers }) {
  const clean = message.toLowerCase().normalize('NFD')
    .replace(/\p{Diacritic}/gu, '').replaceAll('ł', 'l');
  if (/ostatn|histori|operacj/.test(clean)) {
    const last = transfers.find((entry) => entry.type !== 'interest');
    return last
      ? `Ostatni przelew: ${money(last.amount)}, ${formatDate(last.createdAt)}. Z „${last.source}” na „${last.destination}”.`
      : 'Nie masz jeszcze żadnych operacji.';
  }
  if (/sald|srodk|(?:ile|stan).*kon|rachunk/.test(clean) && !/przelew|przelac/.test(clean)) {
    const kind = /inwestycyj/.test(clean) ? 'investment' : /oszczed/.test(clean) ? 'savings' : /osobis/.test(clean) ? 'daily' : null;
    const selected = kind ? accounts.filter((account) => account.kind === kind) : accounts;
    return selected.length
      ? selected.map((account) => `${account.name}: ${money(account.balance)}.`).join('\n')
      : 'Brak pasujących rachunków.';
  }
  if (/przelew|przelac|przenies|wyslac/.test(clean)) {
    return 'Otwórz „Nowy przelew”, wybierz rachunek źródłowy i docelowy, wpisz kwotę, a potem sprawdź i potwierdź przelew. Przelew wykonasz w formularzu.';
  }
  return 'Mogę podać saldo, sprawdzić ostatni przelew albo wyjaśnić, jak przenieść środki między własnymi rachunkami.';
}
