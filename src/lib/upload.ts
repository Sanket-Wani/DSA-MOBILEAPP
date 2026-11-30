import { File } from 'expo-file-system';

/** A picked file as the server receives it in a multipart upload. */
export type UploadPart = { uri: string; name: string; type: string };

export const MAX_PDF_BYTES = 15 * 1024 * 1024;

export type PickedFile =
  { ok: true; part: UploadPart; size: number } | { ok: false; message: string } | null;
export type PickedPdf = PickedFile;

type FileKind = { ext: string; mime: string };

/**
 * Opens the system file picker and checks the file the way the web does before uploading (type
 * and size; the server enforces both again). Returns null when the user cancels. The Android
 * picker may give a name without an extension, so the type is also taken from the MIME type.
 */
async function pickChecked(spec: {
  kinds: FileKind[];
  maxBytes: number;
  wrongType: string;
  tooBig: string;
}): Promise<PickedFile> {
  let picked;
  try {
    picked = await File.pickFileAsync({ mimeTypes: spec.kinds.map((k) => k.mime).join(',') });
  } catch {
    return { ok: false, message: 'Could not read the selected file.' };
  }
  if (picked.canceled) return null;
  const file = picked.result;
  const lower = file.name.toLowerCase();
  const kind = spec.kinds.find((k) => file.type === k.mime || lower.endsWith(k.ext));
  if (!kind) return { ok: false, message: spec.wrongType };
  if (file.size > spec.maxBytes) return { ok: false, message: spec.tooBig };
  const name = lower.endsWith(kind.ext) ? file.name : `${file.name}${kind.ext}`;
  return { ok: true, part: { uri: file.uri, name, type: kind.mime }, size: file.size };
}

const PDF: FileKind = { ext: '.pdf', mime: 'application/pdf' };

/** A PDF of at most 15 MB (compliance documents and bank statements). */
export const pickPdf = (): Promise<PickedFile> =>
  pickChecked({
    kinds: [PDF],
    maxBytes: MAX_PDF_BYTES,
    wrongType: 'Only PDF files are supported.',
    tooBig: 'File exceeds the 15 MB limit.',
  });

/**
 * Opens the system file picker for any file and returns only its name; null when cancelled. Used
 * where the web records just the name of a chosen file (the Sanction status letters).
 */
export async function pickFileName(): Promise<string | null> {
  try {
    const picked = await File.pickFileAsync({ mimeTypes: '*/*' });
    return picked.canceled ? null : picked.result.name;
  } catch {
    return null;
  }
}

export const MAX_COMMISSION_FILE_BYTES = 10 * 1024 * 1024;

/** A PDF, PNG or JPG of at most 10 MB (the sub-commission invoice). */
export const pickCommissionFile = (): Promise<PickedFile> =>
  pickChecked({
    kinds: [
      PDF,
      { ext: '.png', mime: 'image/png' },
      { ext: '.jpg', mime: 'image/jpeg' },
      { ext: '.jpeg', mime: 'image/jpeg' },
    ],
    maxBytes: MAX_COMMISSION_FILE_BYTES,
    wrongType: 'Only PDF, PNG or JPG files are allowed.',
    tooBig: 'File exceeds the 10 MB limit.',
  });
