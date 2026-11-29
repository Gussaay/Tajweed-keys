import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LETTERS, MADDS, REGIONS } from '../data/letters.js';

// The zones the anatomical plate can light (HeadArt ART_ZONES).
const ZONES = new Set([
  'khayshum', 'hanak', 'jawf', 'adna-halq', 'aqsa-lisan', 'wasat-lisan',
  'hafa-lisan', 'taraf-lisan', 'asnan', 'shafatan', 'wasat-halq', 'aqsa-halq',
]);
const POSES = new Set(['tipUp', 'interdental', 'sibilant', 'midUp', 'side', 'backUp', 'velar', 'uvular', 'glottal', 'pharynx']);
const LIPS = new Set(['closed', 'labiodental', 'round', 'open']);

test('every letter is complete and points at a real organ', () => {
  assert.ok(LETTERS.length >= 29, `expected at least 29 letters, got ${LETTERS.length}`);
  const seen = new Set();
  for (const L of LETTERS) {
    assert.ok(L.ch && !seen.has(L.ch), `duplicate or empty letter ${L.ch}`);
    seen.add(L.ch);
    assert.ok(REGIONS.includes(L.region), `${L.ch}: unknown region ${L.region}`);
    assert.ok(ZONES.has(L.zone), `${L.ch}: unknown zone ${L.zone}`);
    if (L.pose) assert.ok(POSES.has(L.pose), `${L.ch}: unknown pose ${L.pose}`);
    if (L.lips) assert.ok(LIPS.has(L.lips), `${L.ch}: unknown lips ${L.lips}`);
    for (const f of ['name', 'makhraj', 'method', 'sifat', 'ex']) {
      assert.ok(typeof L[f] === 'string' && L[f].length > 2, `${L.ch}: missing ${f}`);
    }
  }
});

test('every region in the classical order has at least one letter', () => {
  for (const r of REGIONS) {
    if (r === 'الخيشوم') continue; // the ghunnah lives in the madds list
    assert.ok(LETTERS.some((l) => l.region === r), `region ${r} has no letters`);
  }
});

test('every madd has valid counts and a real zone', () => {
  assert.ok(MADDS.length >= 8);
  for (const M of MADDS) {
    assert.ok(ZONES.has(M.zone), `${M.id}: unknown zone ${M.zone}`);
    assert.ok(Array.isArray(M.counts) && M.counts.length >= 1, `${M.id}: counts`);
    for (const c of M.counts) assert.ok([2, 4, 5, 6].includes(c), `${M.id}: bad count ${c}`);
    assert.ok(M.rule.length > 5 && M.ex.length > 2, `${M.id}: text`);
  }
  const lazim = MADDS.find((m) => m.id === 'lazim');
  assert.deepEqual(lazim.counts, [6], 'the lazim is always six');
});
