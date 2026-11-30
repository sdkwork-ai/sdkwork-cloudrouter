#!/usr/bin/env node
/**
 * Guard: Cloud Router must not treat `sdkwork-payment` money as decimal major
 * units.
 *
 * `sdkwork-payment` owns the `commerce_*` payment tables and stores every money
 * column as a BIGINT integer minor unit (its `0016_payment_money_minor_units`
 * migration). Two regressions are rejected:
 *
 *   1. DDL re-declaring a NUMERIC(18,2) money column on a payment-owned table,
 *      which recreates the 100x major/minor ambiguity the migration removed.
 *   2. SQL casting a payment money column/placeholder through `::numeric` or
 *      writing a decimal literal into it, which silently rounds `9.99` to `10`
 *      when the column is BIGINT.
 *
 * Exact conversions belong in Rust (`domain::payment_money`), once per read and
 * once per write.
 *
 * Historical migrations are immutable lifecycle records
 * (`database/migrations/postgres/metadata.json` declares
 * `sourcePolicy: historical-immutable`). The consolidated baseline is what a
 * fresh install runs; migrations that predate the consolidation are kept only
 * for upgrade coverage and recorded history, so an explicit allowlist names the
 * two retired declarations. Anything new may not repeat them.
 */
import fs from 'node:fs';
import path from 'node:path';

const MONEY_DECIMAL = String.raw`NUMERIC\s*\(\s*18\s*,\s*2\s*\)`;
const MONEY_COLUMNS =
  'amount|amount_min|amount_max|total_difference_amount|local_amount|provider_amount';
const MONEY_COLUMN_PATTERN = new RegExp(String.raw`\b(?:${MONEY_COLUMNS})\b`, 'i');
const DECIMAL_LITERAL = String.raw`(?:'-?\d+\.\d+'|-?\d+\.\d+)`;

/**
 * Tables owned by `sdkwork-payment` (`database/contract/table-registry.json`
 * there). Their money columns are BIGINT minor units.
 */
const PAYMENT_OWNED_TABLES = new Set([
  'commerce_payment_method',
  'commerce_payment_intent',
  'commerce_payment_attempt',
  'commerce_refund',
  'commerce_refund_event',
  'commerce_payment_channel',
  'commerce_payment_provider_account',
  'commerce_payment_provider_credential',
  'commerce_payment_sub_merchant',
  'commerce_payment_certificate',
  'commerce_payment_route_rule',
  'commerce_payment_webhook_event',
  'commerce_payment_reconciliation_run',
  'commerce_payment_provider',
  'commerce_payment_notify_domain',
  'commerce_payment_domain_setting',
  'commerce_payment_cashier_token_setting',
  'commerce_payment_cashier_link',
  'commerce_payment_webhook_delivery',
  'commerce_payment_admin_audit_log',
  'commerce_payment_checkout_scene_policy',
  'commerce_payment_reconciliation_mismatch',
  'commerce_payment_event',
]);

/** Historical, already-applied migrations that still carry the retired shape. */
const HISTORICAL_MIGRATION_EXCEPTIONS = new Set([
  // `captured_amount` / `refunded_amount` NUMERIC(18,2) declarations.
  'database/migrations/postgres/0047_payment_runtime_shape_guard.up.sql',
  // `total_difference_amount` NUMERIC(18,2) declaration.
  'database/migrations/postgres/0043_payment_reconciliation_tables.up.sql',
]);

const RESERVED_ALIAS_WORDS = new Set([
  'on',
  'where',
  'left',
  'right',
  'inner',
  'outer',
  'full',
  'cross',
  'join',
  'union',
  'all',
  'set',
  'values',
  'order',
  'limit',
  'group',
  'using',
  'returning',
  'and',
  'or',
  'as',
  'select',
  'from',
  'into',
  'update',
  'delete',
  'insert',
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

function walkFiles(directory, predicate, files = []) {
  if (!fs.existsSync(directory)) {
    return files;
  }
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      walkFiles(entryPath, predicate, files);
      continue;
    }
    if (entry.isFile() && predicate(entryPath)) {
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

function isPaymentOwned(table, ownedTables) {
  const normalized = table.toLowerCase();
  // Payment ownership is the explicit registry above, so a Cloud Router-owned
  // `commerce_*` projection table (statement, refund attempt, ...) is not
  // mistaken for a payment money table. `ownedTables` remains available for the
  // baseline-vs-module distinction documented in the README.
  void ownedTables;
  return PAYMENT_OWNED_TABLES.has(normalized);
}

function collectDdlFiles(root) {
  const files = new Set(
    walkFiles(path.join(root, 'database', 'ddl', 'baseline'), (file) => file.endsWith('.sql')),
  );
  const modulesRoot = path.join(root, 'database', 'modules');
  if (fs.existsSync(modulesRoot)) {
    for (const entry of fs.readdirSync(modulesRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) {
        continue;
      }
      for (const file of walkFiles(
        path.join(modulesRoot, entry.name, 'ddl', 'baseline'),
        (candidate) => candidate.endsWith('.sql'),
      )) {
        files.add(file);
      }
    }
  }
  for (const file of walkFiles(
    path.join(root, 'database', 'migrations'),
    (candidate) => candidate.endsWith('.up.sql'),
  )) {
    files.add(file);
  }
  return [...files].sort();
}

function collectRustSqlFiles(root) {
  const roots = [path.join(root, 'services'), path.join(root, 'crates')];
  const files = [];
  for (const directory of roots) {
    files.push(...walkFiles(directory, (file) => file.endsWith('.rs')));
  }
  return files.sort();
}

/** Remove SQL comments so a documentation mention cannot create a finding. */
function stripSqlComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, ' '))
    .replace(/--[^\n]*/g, '');
}

/** Remove Rust comments so prose cannot create a finding. */
function stripRustComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, ' '))
    .replace(/\/\/[^\n]*/g, '');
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

function pushFinding(findings, seen, finding) {
  const key = `${finding.file}:${finding.line}:${finding.detail}`;
  if (seen.has(key)) {
    return;
  }
  seen.add(key);
  findings.push(finding);
}

function inspectDdlFile(root, file, ownedTables, findings, seen) {
  const relative = path.relative(root, file).replace(/\\/g, '/');
  if (HISTORICAL_MIGRATION_EXCEPTIONS.has(relative)) {
    return;
  }
  const source = stripSqlComments(fs.readFileSync(file, 'utf8'));

  for (const match of source.matchAll(
    new RegExp(String.raw`ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?([a-z][a-z0-9_]*)\s+([^;]*);`, 'gi'),
  )) {
    const table = match[1].toLowerCase();
    if (!isPaymentOwned(table, ownedTables)) {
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
      pushFinding(findings, seen, {
        file: relative,
        line: lineAt(source, bodyOffset + columnMatch.index),
        detail: `${table}.${columnMatch[1].toLowerCase()} declared NUMERIC(18,2)`,
      });
    }
    for (const columnMatch of body.matchAll(
      new RegExp(
        String.raw`ALTER\s+COLUMN\s+([a-z][a-z0-9_]*)\s+(?:SET\s+DATA\s+)?TYPE\s+${MONEY_DECIMAL}`,
        'gi',
      ),
    )) {
      pushFinding(findings, seen, {
        file: relative,
        line: lineAt(source, bodyOffset + columnMatch.index),
        detail: `${table}.${columnMatch[1].toLowerCase()} retyped to NUMERIC(18,2)`,
      });
    }
  }

  for (const match of source.matchAll(
    new RegExp(String.raw`CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-z][a-z0-9_]*)\s*\(`, 'gi'),
  )) {
    const table = match[1].toLowerCase();
    if (!isPaymentOwned(table, ownedTables)) {
      continue;
    }
    const openParenIndex = match.index + match[0].length - 1;
    const closeParenIndex = tableBodyEnd(source, openParenIndex);
    const body = source.slice(openParenIndex + 1, closeParenIndex);
    for (const columnMatch of body.matchAll(
      new RegExp(String.raw`(?:^|\n)\s*([a-z][a-z0-9_]*)\s+${MONEY_DECIMAL}`, 'gi'),
    )) {
      pushFinding(findings, seen, {
        file: relative,
        line: lineAt(source, openParenIndex + 1 + columnMatch.index),
        detail: `${table}.${columnMatch[1].toLowerCase()} declared NUMERIC(18,2)`,
      });
    }
  }
}

/** Extracts SQL string literal bodies from a Rust source file. */
function extractSqlBlocks(source) {
  const blocks = [];
  const rawPattern = /r#+"([\s\S]*?)"#+/g;
  for (const match of source.matchAll(rawPattern)) {
    blocks.push({ text: match[1], index: match.index });
  }
  const ordinaryPattern = /"((?:\\.|[^"\\])*)"/g;
  for (const match of source.matchAll(ordinaryPattern)) {
    // Skip the body of raw literals already captured above.
    if (blocks.some((block) => match.index >= block.index && match.index < block.index + block.text.length + 8)) {
      continue;
    }
    blocks.push({ text: match[1].replace(/\\"/g, '"'), index: match.index });
  }
  return blocks;
}

function paymentAliases(statement, ownedTables) {
  const aliases = new Map();
  const tablePattern =
    /(?:FROM|JOIN)\s+([a-z][a-z0-9_]*)(?:\s+(?:AS\s+)?([a-z][a-z0-9_]*))?/gi;
  for (const match of statement.matchAll(tablePattern)) {
    const table = match[1].toLowerCase();
    if (!isPaymentOwned(table, ownedTables)) {
      continue;
    }
    const candidate = (match[2] ?? '').toLowerCase();
    const alias = candidate && !RESERVED_ALIAS_WORDS.has(candidate) ? candidate : table;
    aliases.set(alias, table);
  }
  return aliases;
}

function inspectRustSqlFile(root, file, ownedTables, findings, seen) {
  const relative = path.relative(root, file).replace(/\\/g, '/');
  const source = stripRustComments(fs.readFileSync(file, 'utf8'));
  for (const block of extractSqlBlocks(source)) {
    const blockOffset = block.index;
    for (const statement of block.text.split(';')) {
      if (!/\bcommerce_/.test(statement)) {
        continue;
      }
      const statementOffset = blockOffset + block.text.indexOf(statement);
      const aliases = paymentAliases(statement, ownedTables);
      const writeMatch = /\b(?:INSERT\s+INTO|UPDATE)\s+(?:[a-z][a-z0-9_]*\.)?([a-z][a-z0-9_]*)/i.exec(
        statement,
      );
      const writeTargetPayment =
        writeMatch !== null && isPaymentOwned(writeMatch[1], ownedTables);
      if (aliases.size === 0 && !writeTargetPayment) {
        continue;
      }
      const statementLine = lineAt(source, statementOffset);

      // 1. Casting a payment money column through numeric.
      for (const alias of aliases.keys()) {
        for (const match of statement.matchAll(
          new RegExp(
            String.raw`\b${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\.(${MONEY_COLUMNS})\s*::\s*numeric`,
            'gi',
          ),
        )) {
          pushFinding(findings, seen, {
            file: relative,
            line: statementLine,
            detail: `${alias}.${match[1].toLowerCase()} cast through ::numeric`,
          });
        }
      }
      // 2. Unqualified money column cast through numeric.
      for (const match of statement.matchAll(
        new RegExp(
          String.raw`(?<![.\w])(${MONEY_COLUMNS})\s*::\s*numeric`,
          'gi',
        ),
      )) {
        pushFinding(findings, seen, {
          file: relative,
          line: statementLine,
          detail: `${match[1].toLowerCase()} cast through ::numeric`,
        });
      }

      if (!writeTargetPayment) {
        continue;
      }
      const writes = writeMatch;

      // 3. Binding a decimal placeholder into a payment money write.
      for (const match of statement.matchAll(/\$\d+\s*::\s*numeric/gi)) {
        pushFinding(findings, seen, {
          file: relative,
          line: statementLine,
          detail: `${writes[1].toLowerCase()} write casts ${match[0]} into numeric`,
        });
      }
      // 4. Decimal literal assigned/compared to a payment money column.
      for (const match of statement.matchAll(
        new RegExp(
          String.raw`(${MONEY_COLUMNS})\s*(?:=|<>|<=|>=|<|>)\s*${DECIMAL_LITERAL}`,
          'gi',
        ),
      )) {
        pushFinding(findings, seen, {
          file: relative,
          line: statementLine,
          detail: `${writes[1].toLowerCase()} compares ${match[1].toLowerCase()} with a decimal literal`,
        });
      }
      // 5. Decimal literal in an INSERT value list (payment money columns are
      // the only numeric values these statements carry).
      if (/^INSERT\s+INTO/i.test(statement)) {
        for (const match of statement.matchAll(new RegExp(DECIMAL_LITERAL, 'g'))) {
          if (!MONEY_COLUMN_PATTERN.test(statement)) {
            continue;
          }
          pushFinding(findings, seen, {
            file: relative,
            line: statementLine,
            detail: `${writes[1].toLowerCase()} insert carries decimal literal ${match[0]}`,
          });
          break;
        }
      }
    }
  }
}

function main() {
  const { root } = parseArgs(process.argv.slice(2));
  const ownedTables = collectOwnedTables(root);
  const findings = [];
  const seen = new Set();

  for (const file of collectDdlFiles(root)) {
    inspectDdlFile(root, file, ownedTables, findings, seen);
  }
  for (const file of collectRustSqlFiles(root)) {
    inspectRustSqlFile(root, file, ownedTables, findings, seen);
  }

  if (findings.length === 0) {
    console.log('payment money units check passed');
    return;
  }
  console.error(
    'payment money units check failed: Cloud Router must treat sdkwork-payment money as BIGINT integer minor units (no NUMERIC(18,2) declarations, no ::numeric casts, no decimal-literal writes)',
  );
  for (const finding of findings) {
    console.error(`- ${finding.file}:${finding.line} ${finding.detail}`);
  }
  process.exit(1);
}

main();
