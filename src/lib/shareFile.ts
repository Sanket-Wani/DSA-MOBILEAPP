import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export type ShareFileResult = { ok: true } | { ok: false; step: string; reason: string };

export type ShareTextFile = {
  fileName: string;
  content: string;
  mimeType: string;
  /** iOS uniform type identifier. */
  uti: string;
};

/**
 * Writes a text file to the cache and opens the system share sheet (the app's way to "download"
 * a file, with no extra library). `step` says where it failed, for developer logs only; the
 * reason is never shown to the user and never contains file content.
 */
export async function shareTextFile(spec: ShareTextFile): Promise<ShareFileResult> {
  let step = 'check that sharing is available';
  try {
    if (!(await Sharing.isAvailableAsync())) throw new Error('sharing unavailable');
    step = 'write the file';
    const file = new File(Paths.cache, spec.fileName);
    // `intermediates`: in Expo Go the cache folder may not exist yet.
    file.create({ overwrite: true, intermediates: true });
    file.write(spec.content);
    step = 'open the share sheet';
    await Sharing.shareAsync(file.uri, { mimeType: spec.mimeType, UTI: spec.uti });
    return { ok: true };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    if (__DEV__) console.warn(`[share] failed while trying to ${step}:`, reason);
    return { ok: false, step, reason };
  }
}
