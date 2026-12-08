/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SCAN_DIRS = [
  path.join(ROOT, 'client/src/pages'),
  path.join(ROOT, 'client/src/components/kivi'),
  path.join(ROOT, 'client/src/styles'),
];

const FORBIDDEN: Array<{ label: string; regex: RegExp }> = [
  { label: 'CSS gradient', regex: /\b(linear-gradient|radial-gradient|bg-gradient-to-)\b/i },
  { label: 'Glassmorphism backdrop-blur', regex: /\bbackdrop-blur\b/i },
  { label: 'Purple/violet Tailwind token', regex: /\b(bg|text|border)-(purple|violet|fuchsia)-\d+\b/i },
  { label: 'Payment/billing reference', regex: /\b(stripe|razorpay|checkout_session)\b/i },
];

const violations: string[] = [];

function walk(dir: string) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (/\.(tsx?|css)$/.test(entry.name) && !entry.name.includes('ComponentShowcase')) {
      const content = fs.readFileSync(full, 'utf8');
      const lines = content.split('\n');
      for (let i = 0; i < lines.length; i++) {
        for (const rule of FORBIDDEN) {
          if (rule.regex.test(lines[i])) {
            violations.push(`${path.relative(ROOT, full)}:${i + 1} — ${rule.label}`);
          }
        }
      }
    }
  }
}

SCAN_DIRS.forEach(walk);

if (violations.length > 0) {
  console.error('[lint:design] FAILED with violations:\n' + violations.join('\n'));
  process.exit(1);
}

console.log('[lint:design] PASSED — 0 design-system violations across Kivi UI.');
