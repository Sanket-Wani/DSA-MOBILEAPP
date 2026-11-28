import { shareTextFile } from '@/lib/shareFile';

const mockCreate = jest.fn();
const mockWrite = jest.fn();
const mockShare = jest.fn();
const mockAvailable = jest.fn();

jest.mock('expo-file-system', () => ({
  File: class {
    uri: string;
    constructor(_dir: unknown, name: string) {
      this.uri = `file:///cache/${name}`;
    }
    create = (...a: unknown[]) => mockCreate(...a);
    write = (...a: unknown[]) => mockWrite(...a);
  },
  Paths: { cache: 'file:///cache' },
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: () => mockAvailable(),
  shareAsync: (...a: unknown[]) => mockShare(...a),
}));

const spec = {
  fileName: 'r.csv',
  content: 'a,b',
  mimeType: 'text/csv',
  uti: 'public.comma-separated-values-text',
};

beforeEach(() => {
  mockCreate.mockReset();
  mockWrite.mockReset();
  mockShare.mockReset().mockResolvedValue(undefined);
  mockAvailable.mockReset().mockResolvedValue(true);
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe('shareTextFile', () => {
  it('creates the file (and its folder), writes the content and opens the share sheet', async () => {
    expect(await shareTextFile(spec)).toEqual({ ok: true });
    expect(mockCreate).toHaveBeenCalledWith({ overwrite: true, intermediates: true });
    expect(mockWrite).toHaveBeenCalledWith('a,b');
    expect(mockShare).toHaveBeenCalledWith('file:///cache/r.csv', {
      mimeType: 'text/csv',
      UTI: 'public.comma-separated-values-text',
    });
  });

  it('reports which step failed', async () => {
    mockCreate.mockImplementation(() => {
      throw new Error('No such file or directory');
    });
    expect(await shareTextFile(spec)).toEqual({
      ok: false,
      step: 'write the file',
      reason: 'No such file or directory',
    });
    mockCreate.mockReset();
    mockShare.mockRejectedValue(new Error('cancelled'));
    expect(await shareTextFile(spec)).toMatchObject({ ok: false, step: 'open the share sheet' });
    mockAvailable.mockResolvedValue(false);
    expect(await shareTextFile(spec)).toMatchObject({
      ok: false,
      step: 'check that sharing is available',
    });
  });
});
