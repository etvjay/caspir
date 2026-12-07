// Submission packaging tests — Phase 5, Task 5.2 (TDD: written before
// README.md, evidence/LEDGER.md, SUBMISSION.md).
// Every claim in SUBMISSION.md must have a ledger entry with a tx hash or
// test run; no README leg may be marked LANDED without a tx hash.
// Run: node --test tests/submission.test.cjs   (from ~/workspace/scoped-celo)
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));

const TX_RE = /0x[0-9a-fA-F]{64}/g;
const FILE_RE = /(?:src|tests|evidence|verification|docs)\/[A-Za-z0-9._\-/]+\.(?:md|cjs|sol|sh)/g;

// Parse a markdown table whose header contains the given column names.
// Returns rows as arrays of trimmed cells.
function parseTable(md, headerMatch) {
  const lines = md.split('\n');
  const rows = [];
  let inTable = false;
  for (const line of lines) {
    if (!inTable) {
      if (headerMatch.test(line) && line.trim().startsWith('|')) inTable = true;
      continue;
    }
    const trimmed = line.trim();
    if (!trimmed.startsWith('|')) break;
    if (/^\|[\s:-]+\|$/.test(trimmed.replace(/\|/g, (m, i, s) => (i === 0 || i === s.length - 1 ? '' : m)))) continue;
    if (/^[\s|:-]+$/.test(trimmed)) continue;
    rows.push(trimmed.split('|').slice(1, -1).map((c) => c.trim()));
  }
  return rows.filter((r) => r.length >= 3 && !r.every((c) => /^:?-+:?$/.test(c) || c === ''));
}

function txHashes(text) {
  return [...new Set(text.match(TX_RE) || [])];
}

function fileRefs(text) {
  return [...new Set(text.match(FILE_RE) || [])];
}

test('SUBMISSION.md exists and every claim has ledger evidence (tx hash or test run)', () => {
  assert.ok(exists('SUBMISSION.md'), 'SUBMISSION.md does not exist');
  assert.ok(exists('evidence/LEDGER.md'), 'evidence/LEDGER.md does not exist');
  const submission = read('SUBMISSION.md');
  const ledger = read('evidence/LEDGER.md');
  const claims = parseTable(submission, /Claim/i);
  assert.ok(claims.length >= 5, `expected >= 5 claims in SUBMISSION.md, found ${claims.length}`);
  for (const [claim, , evidence] of claims) {
    assert.ok(claim.length > 10, `claim too short to be a claim: ${claim}`);
    assert.ok(evidence && evidence.length > 0, `claim has no evidence: ${claim}`);
    // Evidence must point at a real tx hash or a real test run/file.
    const hashes = txHashes(evidence);
    const files = fileRefs(evidence);
    assert.ok(
      hashes.length > 0 || files.some((f) => f.startsWith('tests/')),
      `claim evidence names neither a tx hash nor a test run: ${claim} — evidence: ${evidence}`,
    );
    // Every cited file must exist.
    for (const f of files) {
      assert.ok(exists(f), `claim evidence cites missing file ${f}: ${claim}`);
    }
    // Every tx hash in the claim must also appear in the ledger.
    for (const h of hashes) {
      assert.ok(
        ledger.includes(h),
        `claim tx hash ${h} is not in evidence/LEDGER.md: ${claim}`,
      );
    }
    // Every cited file must also be cited in the ledger.
    for (const f of files) {
      assert.ok(
        ledger.includes(f),
        `claim evidence file ${f} is not cited in evidence/LEDGER.md: ${claim}`,
      );
    }
  }
});

test('README per-leg table has no leg marked LANDED without a tx hash', () => {
  assert.ok(exists('README.md'), 'README.md does not exist');
  const readme = read('README.md');
  const legs = parseTable(readme, /Leg/i);
  assert.ok(legs.length >= 6, `expected >= 6 legs in README.md, found ${legs.length}`);
  for (const [leg, status, evidence] of legs) {
    assert.ok(evidence && evidence.length > 0, `leg has no evidence: ${leg}`);
    if (/^LANDED/i.test(status)) {
      assert.ok(
        txHashes(evidence).length > 0,
        `leg marked LANDED without a tx hash: ${leg} (status: ${status})`,
      );
    }
    for (const f of fileRefs(evidence)) {
      assert.ok(exists(f), `leg evidence cites missing file ${f}: ${leg}`);
    }
  }
});

test('LEDGER.md covers every README leg and every cited file exists', () => {
  const readme = read('README.md');
  const ledger = read('evidence/LEDGER.md');
  const legs = parseTable(readme, /Leg/i);
  for (const [leg] of legs) {
    const name = leg.replace(/\*\*/g, '').split('(')[0].trim();
    assert.ok(
      ledger.toLowerCase().includes(name.toLowerCase()),
      `evidence/LEDGER.md does not cover README leg: ${leg}`,
    );
  }
  for (const f of fileRefs(ledger)) {
    assert.ok(exists(f), `LEDGER.md cites missing file ${f}`);
  }
});

test('SUBMISSION.md states the mainnet end-to-end claim and labels the test recipient honestly', () => {
  const submission = read('SUBMISSION.md');
  assert.ok(
    /end-to-end loop closed/i.test(submission),
    'SUBMISSION.md must state explicitly that the end-to-end loop closed on mainnet',
  );
  assert.ok(
    /Simeon Jude/i.test(submission),
    'SUBMISSION.md must name Simeon Jude as the independent recipient',
  );
  assert.ok(
    submission.includes('0x3695095f354aec1874f6322c0003fff0481ec129372e7a1a72fb7a7cc5a81855'),
    'SUBMISSION.md must cite the mainnet close tx',
  );
  assert.ok(
    /RECIPIENT-DEV/i.test(submission) && /TEST\/DEV/i.test(submission),
    'SUBMISSION.md must name RECIPIENT-DEV and label it TEST/DEV',
  );
  assert.ok(
    /OPERATIVE/i.test(submission),
    'SUBMISSION.md must mark the attribution tag OPERATIVE',
  );
  assert.ok(
    /grant FAILED/i.test(submission),
    'SUBMISSION.md must state that the Altana grant failed (no live session)',
  );
  assert.ok(
    /Self NOT used/i.test(submission),
    'SUBMISSION.md must state that Self was not used',
  );
});

test('SUBMISSION.md states what is missing for a filing', () => {
  const submission = read('SUBMISSION.md');
  for (const item of [
    'independent recipient',
    'funded taker',
    'firm Textile quote',
    'Altana session grant',
    'Loops-assigned tag',
    'public repo',
    'video',
  ]) {
    assert.ok(
      submission.toLowerCase().includes(item.toLowerCase()),
      `SUBMISSION.md does not list missing item: ${item}`,
    );
  }
});
