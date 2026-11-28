#!/usr/bin/env node
/**
 * Compares the vendored snapshot of the web design tokens (src/design/tokens.source.css) with the
 * live file in the sibling DSA-Web repository, if present. Exit code 1 = the web tokens changed
 * and tokens.ts must be reviewed. Override the location with DSA_WEB_TOKENS_CSS.
 */
const fs = require('fs');
const path = require('path');

const snapshot = path.join(__dirname, '..', 'src', 'design', 'tokens.source.css');
const live =
  process.env.DSA_WEB_TOKENS_CSS ||
  path.join(__dirname, '..', '..', 'DSA-Web', 'src', 'styles', 'tokens.css');

if (!fs.existsSync(live)) {
  console.log(`Web tokens not found at ${live}; skipping the live comparison.`);
  process.exit(0);
}

const norm = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').trim();
if (norm(snapshot) === norm(live)) {
  console.log('tokens.source.css matches the web tokens.css.');
  process.exit(0);
}
console.error(
  'tokens.source.css differs from the web tokens.css. Update tokens.ts and the snapshot.',
);
process.exit(1);
