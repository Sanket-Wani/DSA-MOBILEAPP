import { File } from 'expo-file-system';

import { MAX_PDF_BYTES, pickPdf } from '@/lib/upload';

jest.mock('expo-file-system', () => ({ File: { pickFileAsync: jest.fn() } }));

const pick = File.pickFileAsync as unknown as jest.Mock;
const picked = (over: Record<string, unknown>) => ({
  canceled: false,
  result: { uri: 'file:///c/x.pdf', name: 'x.pdf', type: 'application/pdf', size: 100, ...over },
});

describe('pickPdf', () => {
  beforeEach(() => pick.mockReset());

  it('returns the multipart part for a PDF', async () => {
    pick.mockResolvedValue(picked({}));
    expect(await pickPdf()).toEqual({
      ok: true,
      part: { uri: 'file:///c/x.pdf', name: 'x.pdf', type: 'application/pdf' },
      size: 100,
    });
  });

  it('returns null when cancelled', async () => {
    pick.mockResolvedValue({ canceled: true });
    expect(await pickPdf()).toBeNull();
  });

  it('adds the extension when the picker name has none (Android)', async () => {
    pick.mockResolvedValue(picked({ name: 'document' }));
    expect(await pickPdf()).toMatchObject({ ok: true, part: { name: 'document.pdf' } });
  });

  it('rejects a file that is not a PDF', async () => {
    pick.mockResolvedValue(picked({ name: 'x.png', type: 'image/png' }));
    expect(await pickPdf()).toEqual({ ok: false, message: 'Only PDF files are supported.' });
  });

  it('rejects a file over 15 MB', async () => {
    pick.mockResolvedValue(picked({ size: MAX_PDF_BYTES + 1 }));
    expect(await pickPdf()).toEqual({ ok: false, message: 'File exceeds the 15 MB limit.' });
  });

  it('reports a picker failure', async () => {
    pick.mockRejectedValue(new Error('boom'));
    expect(await pickPdf()).toEqual({ ok: false, message: 'Could not read the selected file.' });
  });
});
