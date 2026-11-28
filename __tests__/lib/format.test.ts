import { formatINR, maskAccountNumber } from '@/lib/format';

describe('format', () => {
  it('groups rupees the Indian way', () => {
    expect(formatINR(1234567.5).replace(/ /g, ' ')).toBe('₹12,34,567.50');
  });

  it('masks account numbers to the last four characters', () => {
    expect(maskAccountNumber('123456789012')).toBe('••••••••9012');
    expect(maskAccountNumber('1234')).toBe('1234');
    expect(maskAccountNumber('12 3456 7890')).toBe('••••••7890');
  });
});
