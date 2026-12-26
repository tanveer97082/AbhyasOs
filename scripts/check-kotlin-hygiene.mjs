#!/usr/bin/env node
/**
 * Deterministic Kotlin static hygiene gate for CI & local verification.
 * Runs cleanly without requiring kotlinc or Android SDK:
 *  1. Verifies package declaration in every .kt file under apps/android/app/src.
 *  2. Rejects duplicate import lines.
 *  3. Rejects unused exact import statements (preserving wildcard `.*` imports).
 *  4. Rejects `runBlocking` in production code (`apps/android/app/src/main/java`).
 *  5. Validates lexer-aware brace `{}`, paren `()`, and bracket `[]` balance.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC_ROOT = path.join(ROOT, 'apps', 'android', 'app', 'src');
const MAIN_JAVA_ROOT = path.join(SRC_ROOT, 'main', 'java');

function walkKotlinFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkKotlinFiles(full, out);
    } else if (entry.isFile() && entry.name.endsWith('.kt')) {
      out.push(full);
    }
  }
  return out;
}

/**
 * Strips comments and string/char literal contents while preserving `${...}`
 * interpolation code and returning stripped code plus delimiter balance check.
 */
function analyzeKotlinLexemes(source) {
  const stack = [];
  const codeChars = [];
  let line = 1;
  const n = source.length;
  let i = 0;

  function pushCode(ch) {
    codeChars.push(ch);
  }

  function scanCodeSegment(untilStop) {
    while (i < n) {
      const ch = source[i];
      if (ch === '\n') line++;

      if (untilStop && untilStop()) {
        return;
      }

      // Line comment
      if (ch === '/' && source[i + 1] === '/') {
        i += 2;
        while (i < n && source[i] !== '\n') i++;
        continue;
      }

      // Nested Kotlin block comment /* ... */
      if (ch === '/' && source[i + 1] === '*') {
        let depth = 1;
        i += 2;
        while (i < n && depth > 0) {
          if (source[i] === '\n') line++;
          if (source[i] === '/' && source[i + 1] === '*') {
            depth++;
            i += 2;
          } else if (source[i] === '*' && source[i + 1] === '/') {
            depth--;
            i += 2;
          } else {
            i++;
          }
        }
        if (depth !== 0) {
          throw new Error(`Unterminated block comment near line ${line}`);
        }
        continue;
      }

      // Raw triple-quoted string """..."""
      if (ch === '"' && source[i + 1] === '"' && source[i + 2] === '"') {
        i += 3;
        while (i < n) {
          if (source[i] === '\n') line++;
          if (source[i] === '"' && source[i + 1] === '"' && source[i + 2] === '"') {
            while (source[i + 3] === '"') i++;
            i += 3;
            break;
          }
          if (source[i] === '$' && source[i + 1] === '{') {
            i += 2;
            stack.push({ ch: '{', line });
            const targetDepth = stack.length - 1;
            scanCodeSegment(() => stack.length === targetDepth);
            continue;
          }
          i++;
        }
        continue;
      }

      // Normal string "..."
      if (ch === '"') {
        i++;
        while (i < n && source[i] !== '"') {
          if (source[i] === '\\') {
            i += 2;
            continue;
          }
          if (source[i] === '\n') {
            throw new Error(`Unterminated string literal at line ${line}`);
          }
          if (source[i] === '$' && source[i + 1] === '{') {
            i += 2;
            stack.push({ ch: '{', line });
            const targetDepth = stack.length - 1;
            scanCodeSegment(() => stack.length === targetDepth);
            continue;
          }
          i++;
        }
        if (source[i] !== '"') {
          throw new Error(`Unterminated string literal near line ${line}`);
        }
        i++;
        continue;
      }

      // Char literal '...'
      if (ch === '\'') {
        i++;
        if (source[i] === '\\') i += 2;
        else i++;
        if (source[i] !== '\'') {
          // Could be malformed, advance defensively until quote or newline
          while (i < n && source[i] !== '\'' && source[i] !== '\n') i++;
        }
        if (source[i] === '\'') i++;
        continue;
      }

      if (ch === '{' || ch === '(' || ch === '[') {
        stack.push({ ch, line });
      } else if (ch === '}' || ch === ')' || ch === ']') {
        const expected = ch === '}' ? '{' : ch === ')' ? '(' : '[';
        const top = stack.pop();
        if (!top || top.ch !== expected) {
          throw new Error(`Unmatched '${ch}' at line ${line}`);
        }
        if (untilStop && untilStop()) {
          i++;
          return;
        }
      }

      pushCode(ch);
      i++;
    }
  }

  scanCodeSegment(null);
  if (stack.length > 0) {
    const first = stack[0];
    throw new Error(`Unclosed '${first.ch}' opened at line ${first.line}`);
  }
  return codeChars.join('');
}

const files = walkKotlinFiles(SRC_ROOT).sort();
if (files.length === 0) {
  console.error('[kotlin-hygiene] No Kotlin files found under apps/android/app/src');
  process.exit(1);
}

const failures = [];
let checkedImports = 0;

for (const file of files) {
  const rel = path.relative(ROOT, file);
  const text = fs.readFileSync(file, 'utf8');
  const lines = text.split(/\r?\n/);

  const hasPackage = lines.some((l) => /^package\s+com\.(bseb\.revisionnotes|abhyasos\.prep)(\.[a-zA-Z0-9_]+)*\s*$/.test(l.trim()));
  if (!hasPackage) {
    failures.push(`${rel}: missing valid 'package com.bseb.revisionnotes...' header`);
  }

  const bodyLines = [];
  const importEntries = [];
  for (let idx = 0; idx < lines.length; idx++) {
    const trimmed = lines[idx].trim();
    if (trimmed.startsWith('package ')) continue;
    if (trimmed.startsWith('import ')) {
      importEntries.push({ lineNo: idx + 1, imp: trimmed.slice('import '.length).replace(/;$/, '').trim() });
    } else {
      bodyLines.push(lines[idx]);
    }
  }

  const bodyText = bodyLines.join('\n');
  const seenImports = new Set();
  for (const { lineNo, imp } of importEntries) {
    checkedImports++;
    if (seenImports.has(imp)) {
      failures.push(`${rel}:${lineNo}: duplicate import '${imp}'`);
      continue;
    }
    seenImports.add(imp);
    if (imp.endsWith('.*')) continue;
    const aliasIdx = imp.indexOf(' as ');
    const ident = (aliasIdx >= 0 ? imp.slice(aliasIdx + 4) : imp.slice(imp.lastIndexOf('.') + 1)).trim();
    const esc = ident.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const identRe = new RegExp(`(?<![A-Za-z0-9_])${esc}(?![A-Za-z0-9_])`);
    if (!identRe.test(bodyText)) {
      failures.push(`${rel}:${lineNo}: unused import '${imp}'`);
    }
  }

  let strippedCode = '';
  try {
    strippedCode = analyzeKotlinLexemes(text);
  } catch (err) {
    failures.push(`${rel}: syntax/delimiter error — ${err.message}`);
    continue;
  }

  if (file.startsWith(MAIN_JAVA_ROOT + path.sep) && /\brunBlocking\b/.test(strippedCode)) {
    failures.push(`${rel}: forbidden 'runBlocking' in production Android code`);
  }
}

if (failures.length > 0) {
  console.error(`[kotlin-hygiene] FAILED with ${failures.length} issue(s):`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}

console.log(`[kotlin-hygiene] PASSED (${files.length} Kotlin files, ${checkedImports} imports verified, 0 duplicates, 0 unused, 0 runBlocking, delimiters balanced)`);
