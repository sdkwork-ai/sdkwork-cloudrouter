#!/usr/bin/env node
/**
 * Guard: Cloud Router must not declare payment money columns as
 * NUMERIC(p, s) major-unit decimals on tables owned by `sdkwork-payment`.
 *
 * `sdkwork-payment` owns the `commerce_*` payment tables and stores every money
 * column as a BIGINT integer minor unit (its `0016_payment_money_minor_units`
 * migration). Cloud Router projecting a NUMERIC(18,2) money column back onto
 * one of those tables re-introduces the 100x major/minor ambiguity that
 * migration removed, so this check fails closed on any such declaration in an
 * authored baseline or a new migration.
 *
 * Historical migrations are immutable lifecycle records
 * (`database/migrations/postgres/metadata.json` declares
 * `sourcePolicy: historical-immutable`). The consolidated baseline is what a
 * fresh install runs; migrations that predate the consolidation are kept only
 * for upgrade coverage and recorded history, so an explicit allowlist names the
 * one retired guard that still contains the old declaration. Anything new may
 * not repeat it.
 */
import fs from 'node:fs';
import path from 'node:path';

const MONEY_DECIMAL = String.raw`NUMERIC\s*\(\s*18\s*,\s*2\s*\)`;
const PAYMENT_TABLE = /^commerce_/;

/** Historical, already-applied migrations that still carry the retired shape. */
const HISTORICAL_MIGRATION_EXCEPTIONS = new Set([
  'database/migrations/postgres/0047_payment_runtime_shape_guard.up.sql',
]);

function parseArgs(argv) {
  const args = { root: process.cwd() };
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--root') {
      args.root = path.resolve(argv[index + 1] ?? '');
      index += 1;
    }
  }
  return args;
}

function walkSql(directory, files = []) {
  if (!fs.existsSync(directory)) {
    return files;
  }
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      walkSql(entryPath, files);
      continue;
    }
    if (entry.isFile() && entry.name.endsWith('.sql')) {
      files.push(entryPath);
    }
  }
  return files;
}

function collectOwnedTables(root) {
  const owned = new Set();
  const modulesRoot = path.join(root, 'database', 'modules');
  if (!fs.existsSync(modulesRoot)) {
    return owned;
  }
  for (const entry of fs.readdirSync(modulesRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) {
      continue;
    }
    const manifestPath = path.join(modulesRoot, entry.name, 'database.manifest.json');
    if (!fs.existsSync(manifestPath)) {
      continue;
    }
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    for (const table of manifest.materializedTables ?? []) {
      if (typeof table === 'string') {
        owned.add(table);
      }
    }
  }
  return owned;
}

function collectDdlFiles(root) {
  const files = new Set();
  for (const file of walkSql(path.join(root, 'database', 'ddl', 'baseline'))) {
    files.add(file);
  }
  const modulesRoot = path.join(root, 'database', 'modules');
  if (fs.existsSync(modulesRoot)) {
    for (const entry of fs.readdirSync(modulesRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) {
        continue;
      }
      for (const file of walkSql(path.join(modulesRoot, entry.name, 'ddl', 'baseline'))) {
        files.add(file);
      }
    }
  }
  const migrationsRoot = path.join(root, 'database', 'migrations');
  for (const file of walkSql(migrationsRoot)) {
    if (file.endsWith('.up.sql')) {
      files.add(file);
    }
  }
  return [...files].sort();
}

/** Remove SQL comments so a documentation mention cannot create a finding. */
function stripSqlComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, ' '))
    .replace(/--[^\n]*/g, '');
}

function lineAt(source, index) {
  return source.slice(0, index).split('\n').length;
}

function tableBodyEnd(source, openParenIndex) {
  let depth = 0;
  for (let index = openParenIndex; index < source.length; index += 1) {
    const character = source[index];
    if (character === '(') {
      depth += 1;
    } else if (character === ')') {
      depth -= 1;
      if (depth === 0) {
        return index;
      }
    }
  }
  return source.length;
}

function inspectFile(root, file, ownedTables) {
  const relative = path.relative(root, file).replace(/\\/g, '/');
  if (HISTORICAL_MIGRATION_EXCEPTIONS.has(relative)) {
    return [];
  }
  const raw = fs.readFileSync(file, 'utf8');
  const source = stripSqlComments(raw);
  const findings = [];

  const record = (index, table, column) => {
    findings.push({
      file: relative,
      line: lineAt(source, index),
      table,
      column,
    });
  };

  for (const match of source.matchAll(
    new RegExp(String.raw`ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?([a-z][a-z0-9_]*)\s+([^;]*);`, 'gi'),
  )) {
    const table = match[1].toLowerCase();
    if (!PAYMENT_TABLE.test(table) || ownedTables.has(table)) {
      continue;
    }
    const body = match[2];
    const bodyOffset = match.index + match[0].indexOf(body);
    for (const columnMatch of body.matchAll(
      new RegExp(
        String.raw`ADD\s+COLUMN\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-z][a-z0-9_]*)\s+${MONEY_DECIMAL}`,
        'gi',
      ),
    )) {
      record(bodyOffset + columnMatch.index, table, columnMatch[1].toLowerCase());
    }
    for (const columnMatch of body.matchAll(
      new RegExp(
        String.raw`ALTER\s+COLUMN\s+([a-z][a-z0-9_]*)\s+(?:SET\s+DATA\s+)?TYPE\s+${MONEY_DECIMAL}`,
        'gi',
      ),
    )) {
      record(bodyOffset + columnMatch.index, table, columnMatch[1].toLowerCase());
    }
  }

  for (const match of source.matchAll(
    new RegExp(String.raw`CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-z][a-z0-9_]*)\s*\(`, 'gi'),
  )) {
    const table = match[1].toLowerCase();
    if (!PAYMENT_TABLE.test(table) || ownedTables.has(table)) {
      continue;
    }
    const openParenIndex = match.index + match[0].length - 1;
    const closeParenIndex = tableBodyEnd(source, openParenIndex);
    const body = source.slice(openParenIndex + 1, closeParenIndex);
    for (const columnMatch of body.matchAll(
      new RegExp(String.raw`(?:^|\n)\s*([a-z][a-z0-9_]*)\s+${MONEY_DECIMAL}`, 'gi'),
    )) {
      record(openParenIndex + 1 + columnMatch.index, table, columnMatch[1].toLowerCase());
    }
  }

  return findings;
}

function main() {
  const { root } = parseArgs(process.argv.slice(2));
  const ownedTables = collectOwnedTables(root);
  const findings = [];
  for (const file of collectDdlFiles(root)) {
    findings.push(...inspectFile(root, file, ownedTables));
  }
  if (findings.length === 0) {
    console.log('payment money units check passed');
    return;
  }
  console.error(
    'payment money units check failed: Cloud Router must not declare NUMERIC(18,2) money columns on sdkwork-payment tables (they are BIGINT integer minor units)',
  );
  for (const finding of findings) {
    console.error(`- ${finding.file}:${finding.line} ${finding.table}.${finding.column}`);
  }
  process.exit(1);
}

main();
