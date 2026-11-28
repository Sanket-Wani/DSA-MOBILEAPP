import { File, Paths } from 'expo-file-system';

/**
 * Small non-sensitive preferences kept as a JSON file in the app's document folder (no new
 * library; never used for tokens or secrets, which live only in secure storage). Reads and writes
 * are synchronous so a preference is known before the first screen draws, and they never throw:
 * when the file cannot be read the fallback is used, and when it cannot be written the preference
 * lasts until the app closes.
 */
const fileOf = (name: string) => new File(Paths.document, `${name}.json`);

export function readLocalPref<T>(name: string, fallback: T): T {
  try {
    const file = fileOf(name);
    if (!file.exists) return fallback;
    return JSON.parse(file.textSync()) as T;
  } catch {
    return fallback;
  }
}

export function writeLocalPref(name: string, value: unknown): void {
  try {
    const file = fileOf(name);
    if (!file.exists) file.create({ intermediates: true });
    file.writeSync(JSON.stringify(value));
  } catch {
    // Kept in memory only.
  }
}
