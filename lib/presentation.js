const moneyFormat = new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN', useGrouping: 'always' });
const shortDate = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Warsaw' });

export const money = (cents) => moneyFormat.format(cents / 100);
export const formatDate = (date) => shortDate.format(new Date(date));

const dayOnly = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
export const formatDay = (day) => dayOnly.format(new Date(day + 'T00:00:00Z'));

export const KIND_LABELS = { daily: 'Osobiste', savings: 'Oszczędnościowe', investment: 'Inwestycyjne' };

export function allocationSegments(accounts) {
  const total = accounts.reduce((sum, account) => sum + account.balance, 0);
  return accounts.map((account) => ({
    id: account.id, kind: account.kind, label: KIND_LABELS[account.kind] ?? account.name,
    percent: total > 0 ? account.balance / total * 100 : 0,
  }));
}

export function defaultTransferPair(accounts) {
  return { sourceId: accounts[0].id, destinationId: (accounts[1] ?? accounts[0]).id };
}
