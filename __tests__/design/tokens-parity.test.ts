import * as fs from 'fs';
import * as path from 'path';

import * as tokens from '@/design/tokens';

/** Maps a CSS custom property name to its location in tokens.ts. */
const GROUPS: [prefix: string, group: Record<string, unknown>][] = [
  ['color-', tokens.colors],
  ['font-size-', tokens.fontSize],
  ['font-weight-', tokens.fontWeight],
  ['line-height-', tokens.lineHeight],
  ['space-', tokens.space],
  ['radius-', tokens.radius],
  ['shadow-', tokens.shadowCss],
  ['control-height-', tokens.controlHeight],
  ['icon-size-', tokens.iconSize],
  ['avatar-size-', tokens.avatarSize],
  ['breakpoint-', tokens.breakpoint],
];

const camel = (s: string) => s.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase());
const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

function parseCss(): Map<string, string> {
  const css = fs.readFileSync(
    path.join(__dirname, '..', '..', 'src', 'design', 'tokens.source.css'),
    'utf8',
  );
  const vars = new Map<string, string>();
  for (const m of css.matchAll(/--([a-z0-9-]+):\s*([^;]+);/gi)) vars.set(m[1]!, m[2]!.trim());
  return vars;
}

function expected(name: string, raw: string): unknown {
  const px = /^(-?\d+(?:\.\d+)?)px$/.exec(raw);
  if (px) return Number(px[1]);
  if (/^-?\d+(?:\.\d+)?$/.test(raw)) {
    // font-weight stays a string in React Native; other unitless values are numbers.
    return name.startsWith('font-weight-') ? raw : Number(raw);
  }
  return raw;
}

const vars = parseCss();

describe('design tokens match the web tokens.css snapshot', () => {
  it('parsed the snapshot', () => {
    expect(vars.size).toBeGreaterThan(70);
  });

  it.each([...vars.entries()])('--%s', (name, raw) => {
    if (name === 'border-width') {
      expect(tokens.borderWidth).toBe(1);
      return;
    }
    if (name === 'font-sans') {
      expect(norm(tokens.fontFamily.sans)).toBe(norm(raw));
      return;
    }
    const match = GROUPS.find(([prefix]) => name.startsWith(prefix));
    expect(match).toBeDefined();
    const [prefix, group] = match!;
    const key = name.slice(prefix.length);
    const actual = group[key] ?? group[camel(key)];
    const want = expected(name, raw);
    expect(actual).toBeDefined();
    if (typeof want === 'string' && typeof actual === 'string') {
      expect(norm(actual)).toBe(norm(want));
    } else {
      expect(actual).toBe(want);
    }
  });

  it('has no token that is absent from the web source', () => {
    const total =
      GROUPS.reduce((n, [, g]) => n + Object.keys(g).length, 0) +
      1 /* border-width */ +
      1; /* font-sans */
    expect(total).toBe(vars.size);
  });
});
