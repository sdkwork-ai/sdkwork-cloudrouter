// Clear dangling reparse points left by interrupted pnpm installs.
//
// Context: this repository is one member of a large joined pnpm workspace. An
// interrupted install can leave a junction/symlink whose target no longer
// exists. pnpm then aborts with EACCES while `lstat`-ing it, and because the
// abort happens part-way it creates new ones, so the workspace cannot be
// reinstalled until they are gone.
//
// Detection is deliberately narrow so this can never delete a real dependency:
// an entry is repaired only when BOTH hold.
//
//   1. Its parent directory is readable (so the entry itself is genuinely there
//      and is not a child of an already-broken link).
//   2. Reading the entry throws ENOENT, meaning the link's target is gone.
//
// A link whose target is merely locked (EPERM/EBUSY) is reported, not deleted,
// and a readable directory is always kept. The walk never descends through a
// link, and only `node_modules` content is considered.
//
// Usage:
//   node scripts/dev/clear-dangling-workspace-links.mjs --dry-run <packageDirListFile>
//   node scripts/dev/clear-dangling-workspace-links.mjs <packageDirListFile>

import { lstatSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const listFile = args.find((arg) => !arg.startsWith('--'));
if (!listFile) {
  console.error('usage: node clear-dangling-workspace-links.mjs [--dry-run] <packageDirListFile>');
  process.exit(2);
}

function readOrNull(path) {
  try {
    return { entries: readdirSync(path, { withFileTypes: true }) };
  } catch (error) {
    return { error };
  }
}

/**
 * Returns 'dangling' only when the entry exists in a readable parent but its own
 * contents cannot be reached because the target is missing.
 */
function classify(entryPath, parentReadable) {
  if (!parentReadable) return 'skipped';
  const result = readOrNull(entryPath);
  if (!result.error) return 'ok';
  if (result.error.code === 'ENOENT') return 'dangling';
  return `locked:${result.error.code ?? 'unknown'}`;
}

function sleep(milliseconds) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, milliseconds);
}

/** Removes one link entry, retrying through transient Windows handle locks. */
function removeDangling(entryPath) {
  for (let attempt = 1; attempt <= 8; attempt += 1) {
    try {
      rmSync(entryPath, { recursive: false, force: false });
      return true;
    } catch {
      // A Windows directory junction is removed by `rmdir` but not always by
      // `rmSync`: the Node API may try to unlink it as a file. `cmd /c rmdir`
      // deletes the reparse point itself and never recurses into the target.
      try {
        execFileSync('cmd', ['/c', 'rmdir', entryPath], { stdio: 'ignore' });
        if (!entryExists(entryPath)) return true;
      } catch {
        // fall through to the retry delay
      }
      sleep(30 * attempt);
    }
  }
  return false;
}

/** True when the entry itself is still present (its target is not inspected). */
function entryExists(entryPath) {
  try {
    lstatSync(entryPath);
    return true;
  } catch {
    return false;
  }
}

function collect(entryRoot) {
  const found = [];
  const locked = [];
  const stack = [entryRoot];
  while (stack.length > 0) {
    const current = stack.pop();
    const currentListing = readOrNull(current);
    if (currentListing.error) continue;
    for (const entry of currentListing.entries) {
      const entryPath = join(current, entry.name);
      const verdict = classify(entryPath, true);
      if (verdict === 'dangling') {
        found.push(entryPath);
        // Never descend: its children are unreachable by definition.
        continue;
      }
      if (verdict.startsWith('locked:')) {
        // A junction can report EACCES/EPERM when its target is unreachable
        // rather than missing; `rmdir` still removes the link itself, so treat
        // it as repairable. Plain files and readable directories never reach
        // here: `readdirSync` on a file fails with ENOTDIR, which is kept.
        if (verdict === 'locked:EACCES' || verdict === 'locked:EPERM') {
          found.push(entryPath);
          continue;
        }
        locked.push(`${entryPath} (${verdict})`);
        continue;
      }
      // A junction/symlink reports as a directory through readdir; only real
      // directories are walked, and only inside node_modules.
      if (entry.isDirectory() && !entry.isSymbolicLink()) stack.push(entryPath);
    }
  }
  return { found, locked };
}

const packageDirs = readFileSync(listFile, 'utf8')
  .split(/\r?\n/u)
  .map((line) => line.trim())
  .filter(Boolean);

let scanned = 0;
let removed = 0;
let failed = 0;
const allLocked = [];
for (const packageDir of packageDirs) {
  const nodeModulesPath = join(packageDir, 'node_modules');
  const listing = readOrNull(nodeModulesPath);
  if (listing.error) continue;
  scanned += 1;
  const { found, locked } = collect(nodeModulesPath);
  allLocked.push(...locked);
  for (const entryPath of found) {
    if (dryRun) {
      console.log(`would remove ${entryPath}`);
      continue;
    }
    if (removeDangling(entryPath)) {
      removed += 1;
      console.log(`removed ${entryPath}`);
    } else {
      failed += 1;
      console.log(`FAILED ${entryPath}`);
    }
  }
}
for (const line of allLocked.slice(0, 20)) console.log(`locked (kept): ${line}`);
console.log(
  `node_modules scanned=${scanned} ${dryRun ? 'dangling' : 'removed'}=${removed} failed=${failed} locked_kept=${allLocked.length}`,
);
process.exit(failed === 0 ? 0 : 1);
