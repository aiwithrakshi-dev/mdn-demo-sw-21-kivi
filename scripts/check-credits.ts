/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const errors: string[] = [];

function mustContain(relPath: string, needle: string, desc: string) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) {
    errors.push(`Missing file: ${relPath}`);
    return;
  }
  const txt = fs.readFileSync(full, 'utf8');
  if (!txt.includes(needle)) {
    errors.push(`${relPath} missing ${desc} ("${needle}")`);
  }
}

mustContain('shared/credits.ts', 'mydesignnexus', 'mydesignnexus brand');
mustContain('shared/credits.ts', 'https://www.mydesignnexus.in/', 'mydesignnexus URL');
mustContain('shared/credits.ts', '+91 8861 241984', 'WhatsApp number');
mustContain('NOTICE', 'mydesignnexus', 'NOTICE attribution');
mustContain('client/public/humans.txt', 'mydesignnexus', 'humans.txt attribution');
mustContain('package.json', 'mydesignnexus', 'package.json author');
mustContain('vite.config.ts', 'mydesignnexus', 'Vite bundle banner');
mustContain('server/src/mountKivi.ts', 'X-Built-By', 'X-Built-By response header');
mustContain('client/index.html', 'mydesignnexus', 'HTML comment attribution');

if (errors.length > 0) {
  console.error('[check:credits] FAILED:\n' + errors.join('\n'));
  process.exit(1);
}

console.log('[check:credits] PASSED — all mydesignnexus credits, WhatsApp contact, headers, and manifests verified.');
