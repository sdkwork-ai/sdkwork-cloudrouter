import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function readCss(relativePath) {
  return fs.readFileSync(path.join(APP_ROOT, relativePath), 'utf8');
}

function sourceDirectives(css) {
  return [...css.matchAll(/@source\s+"([^"]+)"/gu)].map((match) => match[1]);
}

for (const relativePath of ['src/index.css', 'src/cashier.css']) {
  test(`${relativePath} Tailwind @source paths resolve from its own directory`, () => {
    const css = readCss(relativePath);
    const cssDir = path.dirname(path.join(APP_ROOT, relativePath));
    const sources = sourceDirectives(css);
    assert.ok(sources.length > 0, `${relativePath} must declare Tailwind @source roots`);
    for (const source of sources) {
      const staticRoot = source.split('*')[0].replace(/\/+$/u, '');
      const resolved = path.resolve(cssDir, staticRoot);
      assert.ok(
        fs.existsSync(resolved),
        `${relativePath} @source "${source}" resolves to ${resolved}, which does not exist; `
          + "paths are relative to the stylesheet's own directory",
      );
    }
  });
}

test('cashier.css scans every standalone cashier surface module', () => {
  const sources = sourceDirectives(readCss('src/cashier.css'));
  for (const expected of [
    '../packages/sdkwork-cloudrouter-h5-orders/src/AnonymousCashierPage.tsx',
    '../packages/sdkwork-cloudrouter-h5-orders/src/CashierEntryErrorPage.tsx',
    '../packages/sdkwork-cloudrouter-h5-orders/src/anonymousPaymentLaunch.ts',
  ]) {
    assert.ok(sources.includes(expected), `cashier.css must scan ${expected}`);
  }
});
