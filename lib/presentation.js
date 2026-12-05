const moneyFormat = new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN', useGrouping: 'always' });
const shortDate = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Warsaw' });

export const money = (cents) => moneyFormat.format(cents / 100);
export const formatDate = (date) => shortDate.format(new Date(date));
