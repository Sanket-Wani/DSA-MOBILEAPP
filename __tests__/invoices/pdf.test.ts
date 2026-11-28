import { downloadAndSharePdf } from '@/lib/pdf';

const mockDownload = jest.fn();
const mockCreate = jest.fn();
const mockShare = jest.fn();
const mockAvailable = jest.fn();

jest.mock('expo-file-system', () => ({
  Directory: class {
    create = (...a: unknown[]) => mockCreate(...a);
  },
  File: class {
    uri = 'file:///cache/x.pdf';
    static downloadFileAsync: (...a: unknown[]) => unknown = (...a: unknown[]) =>
      mockDownload(...a);
  },
  Paths: { cache: 'file:///cache' },
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: () => mockAvailable(),
  shareAsync: (...a: unknown[]) => mockShare(...a),
}));

beforeEach(() => {
  mockDownload.mockReset().mockResolvedValue({ uri: 'file:///cache/INV_2026-27_0001.pdf' });
  mockCreate.mockReset();
  mockShare.mockReset().mockResolvedValue(undefined);
  mockAvailable.mockReset().mockResolvedValue(true);
});

describe('downloadAndSharePdf', () => {
  it('creates the cache folder, downloads from the API and opens the share sheet', async () => {
    const result = await downloadAndSharePdf('/api/invoices/abc/pdf', 'INV/2026-27/0001');
    expect(result).toEqual({ ok: true });
    expect(mockCreate).toHaveBeenCalledWith({ intermediates: true, idempotent: true });
    const [url, , options] = mockDownload.mock.calls[0] as [string, unknown, unknown];
    expect(url).toMatch(/\/api\/invoices\/abc\/pdf$/);
    expect(options).toEqual({ idempotent: true });
    expect(mockShare).toHaveBeenCalledWith('file:///cache/INV_2026-27_0001.pdf', {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
    });
  });

  it('reports a failure without leaking the reason', async () => {
    mockDownload.mockRejectedValue(new Error('ENOENT /secret/path'));
    const result = await downloadAndSharePdf('/api/invoices/abc/pdf', 'x');
    expect(result).toEqual({ ok: false, message: 'Could not open the PDF. Please try again.' });
  });

  it('says so when sharing is unavailable', async () => {
    mockAvailable.mockResolvedValue(false);
    expect(await downloadAndSharePdf('/api/invoices/abc/pdf', 'x')).toEqual({
      ok: false,
      message: 'Sharing is not available on this device.',
    });
    expect(mockDownload).not.toHaveBeenCalled();
  });
});
