#!/usr/bin/env node
/**
 * H5 bundle budget gate (cashier first, console shell second).
 *
 * The dedicated cashier entry is the mobile QR landing page: its initial
 * static graph MUST stay small enough to parse and execute on low-end phones.
 * The main H5 shell budget guards against the old regression where every
 * console/community/membership package landed in the first paint.
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distRoot = path.resolve(process.argv[2] ?? path.join(APP_ROOT, 'dist', 'cloud', 'prod'));

const CASHIER_JS_GZIP_BUDGET = 120 * 1024;
const CASHIER_CSS_GZIP_BUDGET = 10 * 1024;
const CASHIER_LARGEST_CHUNK_GZIP_BUDGET = 32 * 1024;
const MAIN_JS_GZIP_BUDGET = 260 * 1024;
const MAIN_CSS_GZIP_BUDGET = 16 * 1024;

function readHtml(relativePath) {
  return fs.readFileSync(path.join(distRoot, relativePath), 'utf8');
}

function initialAssets(html) {
  const files = new Set();
  for (const match of html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/gu)) {
    files.add(match[1].replace(/^\//u, ''));
  }
  return [...files];
}

function measure(html, label) {
  const files = initialAssets(html);
  let jsRaw = 0;
  let jsGzip = 0;
  let cssRaw = 0;
  let cssGzip = 0;
  let largestJsGzip = 0;
  let largestJs = 'none';
  for (const relativePath of files) {
    const assetPath = path.join(distRoot, relativePath);
    const bytes = fs.readFileSync(assetPath);
    // The build plugin skips sidecars below gzip_min_length (1 KiB); larger
    // JS/CSS payloads must have valid precompressed sidecars for nginx.
    if (bytes.length >= 1024) {
      for (const [suffix, decode] of [
        ['.gz', zlib.gunzipSync],
        ['.br', zlib.brotliDecompressSync],
      ]) {
        const sidecarPath = `${assetPath}${suffix}`;
        if (!fs.existsSync(sidecarPath)) {
          failures.push(`${label}: missing precompressed sidecar ${relativePath}${suffix}`);
          continue;
        }
        try {
          if (!decode(fs.readFileSync(sidecarPath)).equals(bytes)) {
            failures.push(`${label}: precompressed sidecar mismatch ${relativePath}${suffix}`);
          }
        } catch {
          failures.push(`${label}: unreadable precompressed sidecar ${relativePath}${suffix}`);
        }
      }
    }
    const gzip = zlib.gzipSync(bytes, { level: 9 }).length;
    if (relativePath.endsWith('.css')) {
      cssRaw += bytes.length;
      cssGzip += gzip;
    } else {
      jsRaw += bytes.length;
      jsGzip += gzip;
      if (gzip > largestJsGzip) {
        largestJsGzip = gzip;
        largestJs = relativePath;
      }
    }
  }
  console.log(
    `${label}: ${files.length} initial assets, js=${(jsRaw / 1024).toFixed(1)} KiB raw / ${(jsGzip / 1024).toFixed(1)} KiB gzip, `
      + `css=${(cssRaw / 1024).toFixed(1)} KiB raw / ${(cssGzip / 1024).toFixed(1)} KiB gzip, `
      + `largest js=${largestJs} (${(largestJsGzip / 1024).toFixed(1)} KiB gzip)`,
  );
  return { jsGzip, cssGzip, largestJsGzip, largestJs };
}

const failures = [];
for (const required of ['index.html', 'cashier.html', 'assets']) {
  if (!fs.existsSync(path.join(distRoot, required))) {
    failures.push(`missing build artifact: ${path.join(distRoot, required)}`);
  }
}
if (failures.length === 0) {
  const cashierHtml = readHtml('cashier.html');
  const cashier = measure(cashierHtml, 'cashier.html');
  if (cashier.jsGzip > CASHIER_JS_GZIP_BUDGET) {
    failures.push(`cashier initial JS ${cashier.jsGzip} > ${CASHIER_JS_GZIP_BUDGET} gzip bytes`);
  }
  if (cashier.cssGzip > CASHIER_CSS_GZIP_BUDGET) {
    failures.push(`cashier initial CSS ${cashier.cssGzip} > ${CASHIER_CSS_GZIP_BUDGET} gzip bytes`);
  }
  if (cashier.largestJsGzip > CASHIER_LARGEST_CHUNK_GZIP_BUDGET) {
    failures.push(`cashier largest chunk ${cashier.largestJs} ${cashier.largestJsGzip} > ${CASHIER_LARGEST_CHUNK_GZIP_BUDGET} gzip bytes`);
  }
  if (/react|react-dom/i.test(cashierHtml)) {
    failures.push('cashier.html must not preload React chunks');
  }
  if (!cashierHtml.includes('SDKWORK_CASHIER_SSR_START') || !cashierHtml.includes('SDKWORK_CASHIER_SSR_END')) {
    failures.push('cashier.html is missing the SSR outlet markers');
  }
  const main = measure(readHtml('index.html'), 'index.html');
  if (main.jsGzip > MAIN_JS_GZIP_BUDGET) {
    failures.push(`main initial JS ${main.jsGzip} > ${MAIN_JS_GZIP_BUDGET} gzip bytes`);
  }
  if (main.cssGzip > MAIN_CSS_GZIP_BUDGET) {
    failures.push(`main initial CSS ${main.cssGzip} > ${MAIN_CSS_GZIP_BUDGET} gzip bytes`);
  }
}

if (failures.length > 0) {
  for (const failure of failures) {
    console.error(`FAIL ${failure}`);
  }
  process.exitCode = 1;
} else {
  console.log('H5 bundle budget passed');
}
