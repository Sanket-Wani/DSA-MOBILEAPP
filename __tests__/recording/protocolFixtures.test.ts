/**
 * MOD-REC S1: the shared protocol fixtures and the module's static rules (REQUIREMENTS N-02, N-04, N-06,
 * R-10). The Kotlin and Java suites that read the same fixture files arrive with S2/S3 and need a JDK;
 * this test recomputes the handshake independently with Node's crypto, so a fixture typo cannot pass.
 */
import { createHmac } from 'crypto';
import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';

const MODULE = join(__dirname, '..', '..', 'modules', 'dsa-recorder');
const FIXTURES = join(MODULE, 'shellserver', 'tests', 'fixtures');
const MANIFEST = join(MODULE, 'android/src/main/AndroidManifest.xml');

function tsv(file: string): string[][] {
  return readFileSync(join(FIXTURES, file), 'utf8')
    .split('\n')
    .filter((l) => l.trim() !== '' && !l.startsWith('#'))
    .map((l) => l.split('\t'));
}

/** A two-column fixture; a missing key is a test failure, not an undefined. */
function keyed(file: string): { get(key: string): string } {
  const map = new Map(tsv(file).map((r) => [r[0] ?? '', r[1] ?? '']));
  return {
    get(key: string): string {
      const v = map.get(key);
      if (v === undefined) throw new Error(`${file} has no key "${key}"`);
      return v;
    },
  };
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

const read = (f: string) => readFileSync(f, 'utf8');

describe('handshake fixture', () => {
  const h = keyed('handshake.txt');
  const c = keyed('constants.txt');
  const mac = (label: string) =>
    createHmac('sha256', Buffer.from(h.get('token'), 'utf8'))
      .update(Buffer.from(label, 'utf8'))
      .update(Buffer.from(h.get('client_nonce'), 'hex'))
      .update(Buffer.from(h.get('daemon_nonce'), 'hex'))
      .digest('hex');

  it('daemon proof equals HMAC-SHA256(token, daemon label | client nonce | daemon nonce)', () => {
    expect(mac(c.get('daemon_label'))).toBe(h.get('daemon_proof'));
  });

  it('client proof equals the same with the client label', () => {
    expect(mac(c.get('client_label'))).toBe(h.get('client_proof'));
  });

  it('nonces and proofs have the sizes the protocol states', () => {
    const nonce = Number(c.get('nonce_bytes'));
    const macLen = Number(c.get('mac_bytes'));
    expect(Buffer.from(h.get('client_nonce'), 'hex')).toHaveLength(nonce);
    expect(Buffer.from(h.get('daemon_nonce'), 'hex')).toHaveLength(nonce);
    expect(Buffer.from(h.get('daemon_proof'), 'hex')).toHaveLength(macLen);
    expect(Buffer.from(h.get('client_proof'), 'hex')).toHaveLength(macLen);
  });

  it('the two labels differ, so a proof cannot be reflected back', () => {
    expect(c.get('daemon_label')).not.toBe(c.get('client_label'));
    expect(h.get('daemon_proof')).not.toBe(h.get('client_proof'));
  });
});

describe('constants: the app side matches the shared list', () => {
  const kt = read(
    join(MODULE, 'android/src/main/java/expo/modules/dsarecorder/RecorderConstants.kt'),
  );
  const c = keyed('constants.txt');
  const ktValue = (name: string): string | undefined =>
    new RegExp(`const val ${name} = "?([^"\\n]+)"?`).exec(kt)?.[1]?.trim();

  it.each([
    ['port', 'PORT'],
    ['protocol_version', 'PROTOCOL_VERSION'],
    ['daemon_label', 'DAEMON_LABEL'],
    ['client_label', 'CLIENT_LABEL'],
    ['rec_prefix', 'REC_PREFIX'],
    ['jar_name', 'JAR_NAME'],
    ['nonce_bytes', 'NONCE_BYTES'],
    ['mac_bytes', 'MAC_BYTES'],
    ['mode_off', 'MODE_OFF'],
    ['mode_automatic', 'MODE_AUTOMATIC'],
  ])('%s', (fixtureKey, ktName) => {
    expect(ktValue(ktName)).toBe(c.get(fixtureKey));
  });

  it('does not use the upstream project’s port', () => {
    expect(c.get('port')).not.toBe('28472');
  });
});

describe('protocol fixture shape', () => {
  const rows = tsv('protocol.txt');
  const kept = new Set(['P', 'Q', 'O', 'J', 'I', 'Z', 'W', 'F', 'D', 'E', 'L', 'C']);

  it('has four columns on every row', () => {
    for (const r of rows) expect(r).toHaveLength(4);
  });

  it('lists only the commands DSA keeps', () => {
    for (const r of rows) expect(kept.has(r[0] ?? '')).toBe(true);
  });

  it('answers PONG with the protocol version in constants.txt', () => {
    const pong = rows.find((r) => r[0] === 'P');
    expect(pong?.[3]?.split(' ')[1]).toBe(keyed('constants.txt').get('protocol_version'));
  });

  it('uses the DSA file prefix, never the upstream one', () => {
    const names = rows
      .filter((r) => r[0] === 'L' || r[0] === 'S')
      .map((r) => r[3] ?? '')
      .filter((n) => n.endsWith('.dat'));
    expect(names.length).toBeGreaterThan(0);
    for (const n of names) expect(n.startsWith('dsa_rec_')).toBe(true);
  });
});

describe('module rules', () => {
  const shipped = files(MODULE).filter(
    (f) => /\.(kt|java|xml|gradle|json)$/.test(f) && !f.includes(join('shellserver', 'tests')),
  );

  it('has files to check', () => {
    expect(shipped.length).toBeGreaterThan(3);
  });

  it('N-04: no upstream identifier in shipped code (provenance notes are .md and are excluded)', () => {
    for (const f of shipped)
      expect({ f, hit: /jemcik|jemrec/i.test(read(f)) }).toEqual({ f, hit: false });
  });

  it('N-06 / R-10: no call-log, contacts or storage permission is requested', () => {
    const manifest = read(MANIFEST);
    const code = manifest.replace(/<!--[\s\S]*?-->/g, ''); // comments may name what is NOT requested
    for (const p of ['READ_CALL_LOG', 'WRITE_CALL_LOG', 'READ_CONTACTS', 'WRITE_CONTACTS']) {
      expect(code).not.toContain(p);
    }
    for (const p of ['READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE']) {
      expect(code).toContain(`android:name="android.permission.${p}" tools:node="remove"`);
    }
  });

  it('N-07: declares no exported component', () => {
    expect(read(MANIFEST)).not.toMatch(/android:exported="true"/);
  });

  it('declares the permissions it needs', () => {
    const manifest = read(MANIFEST);
    for (const p of [
      'INTERNET',
      'WRITE_SECURE_SETTINGS',
      'POST_NOTIFICATIONS',
      'FOREGROUND_SERVICE',
    ]) {
      expect(manifest).toContain(`android.permission.${p}"`);
    }
  });
});
