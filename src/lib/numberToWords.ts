/**
 * Indian currency words for a rupee amount, e.g. 14570 -> "Rupees Fourteen Thousand Five Hundred
 * Seventy Only". Display formatting of a server-computed total (port of the web's
 * `numberToWordsIndian`, which matches the Excel invoice's SpellNumber).
 */

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function convert(n: number): string {
  if (n === 0) return '';
  if (n < 20) return ONES[n] ?? '';
  if (n < 100) {
    const t = TENS[Math.floor(n / 10)] ?? '';
    const o = ONES[n % 10] ?? '';
    return o ? `${t} ${o}` : t;
  }
  if (n < 1000) {
    const h = ONES[Math.floor(n / 100)] ?? '';
    const r = n % 100;
    return r ? `${h} Hundred ${convert(r)}` : `${h} Hundred`;
  }
  if (n < 100000) {
    const r = n % 1000;
    const th = convert(Math.floor(n / 1000));
    return r ? `${th} Thousand ${convert(r)}` : `${th} Thousand`;
  }
  if (n < 10000000) {
    const r = n % 100000;
    const lk = convert(Math.floor(n / 100000));
    return r ? `${lk} Lakh ${convert(r)}` : `${lk} Lakh`;
  }
  const r = n % 10000000;
  const cr = convert(Math.floor(n / 10000000));
  return r ? `${cr} Crore ${convert(r)}` : `${cr} Crore`;
}

export function numberToWordsIndian(num: number): string {
  if (Number.isNaN(num) || num <= 0) return 'Rupees Zero Only';
  const rounded = Math.round(num * 100) / 100;
  const intPart = Math.floor(rounded);
  const paise = Math.round((rounded - intPart) * 100);
  let result = `Rupees ${convert(intPart).trim() || 'Zero'}`;
  if (paise > 0) result += ` and ${convert(paise).trim()} Paise`;
  return `${result} Only`;
}
