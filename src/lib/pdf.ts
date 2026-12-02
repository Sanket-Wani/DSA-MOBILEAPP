import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { getConfig } from './config';

export type PdfResult = { ok: true } | { ok: false; message: string };

/** The file types the app downloads from the backend and opens through the share sheet. */
export type SharedFileType = 'pdf' | 'png' | 'jpg';
const TYPES: Record<SharedFileType, { ext: string; mime: string; uti: string }> = {
  pdf: { ext: 'pdf', mime: 'application/pdf', uti: 'com.adobe.pdf' },
  png: { ext: 'png', mime: 'image/png', uti: 'public.png' },
  jpg: { ext: 'jpg', mime: 'image/jpeg', uti: 'public.jpeg' },
};

/** The type of a file from its name (the sub-commission invoice may be an image). */
export function sharedTypeOf(name: string | null | undefined): SharedFileType {
  const lower = (name ?? '').toLowerCase();
  if (lower.endsWith('.png')) return 'png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'jpg';
  return 'pdf';
}

/**
 * Downloads a file from the backend into the cache and returns it. `fileName` may name a folder inside
 * the cache (`dsa-audio/x.ogg`); the folder is created first (the cache may not exist yet, e.g. in Expo Go).
 * `path` is the API path, e.g. `/api/invoices/<id>/pdf`.
 */
export async function downloadToCache(path: string, fileName: string): Promise<File> {
  const target = new File(Paths.cache, fileName);
  new Directory(target.parentDirectory.uri).create({ intermediates: true, idempotent: true });
  return File.downloadFileAsync(`${getConfig().apiUrl}${path}`, target, { idempotent: true });
}

/**
 * Downloads a file from the backend into the cache and opens the system share sheet (the approved
 * approach: no in-app renderer). `path` is the API path, e.g. `/api/invoices/<id>/pdf`.
 * The cache folder is created first (it may not exist yet, e.g. in Expo Go).
 */
export async function downloadAndShareFile(
  path: string,
  fileName: string,
  type: SharedFileType = 'pdf',
): Promise<PdfResult> {
  const t = TYPES[type];
  try {
    if (!(await Sharing.isAvailableAsync())) {
      return { ok: false, message: 'Sharing is not available on this device.' };
    }
    const file = await downloadToCache(
      path,
      `${fileName.replace(/[^a-zA-Z0-9_-]/g, '_')}.${t.ext}`,
    );
    await Sharing.shareAsync(file.uri, { mimeType: t.mime, UTI: t.uti });
    return { ok: true };
  } catch (error) {
    if (__DEV__) {
      console.warn(
        '[pdf] could not download or share the file:',
        error instanceof Error ? error.message : String(error),
      );
    }
    return {
      ok: false,
      message: `Could not open the ${type === 'pdf' ? 'PDF' : 'file'}. Please try again.`,
    };
  }
}

/** PDFs (invoices, compliance documents): the same flow with the PDF type. */
export const downloadAndSharePdf = (path: string, fileName: string): Promise<PdfResult> =>
  downloadAndShareFile(path, fileName, 'pdf');
