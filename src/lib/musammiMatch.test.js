import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, buildUnits } from './musammiMatch.js';

const units = buildUnits(['قُلْ هُوَ ٱللَّهُ أَحَدٌ', 'ٱللَّهُ ٱلصَّمَدُ', 'لَمْ يَلِدْ وَلَمْ يُولَدْ']
  .flatMap((line, i) => line.split(' ').map(w => ({ w, ayah: i + 1 }))));

test('start at a later ayah even when a word occurs earlier', () => {
  assert.equal(advance(units, [], 4).wordPos, 4);
  assert.equal(advance(units, ['الله', 'الصمد'], 4).wordPos, 6);
});
test('review uses absolute word indices after a manual jump', () => {
  assert.deepEqual(advance(units, ['يولد'], 8).skipped, [8]);
});
test('a revised transcript removes tentative gaps', () => {
  assert.deepEqual(advance(units, ['قل', 'أحد']).skipped, [1, 2]);
  assert.deepEqual(advance(units, ['قل', 'هو', 'الله', 'أحد']).skipped, []);
});
test('unrelated speech does not advance and retry clears prompt', () => {
  assert.equal(advance(units, ['خطأ'], 6).slipWordIndex, 6);
  assert.equal(advance(units, ['خطأ', 'لم'], 6).slipWordIndex, null);
});
test('a split vocative is revealed only after both parts', () => {
  const joined = buildUnits([{ w: 'يَاأَيُّهَا', ayah: 1 }]);
  assert.equal(advance(joined, ['يا']).wordPos, 0);
  assert.equal(advance(joined, ['يا', 'أيها']).wordPos, 1);
  assert.equal(advance(joined, ['ياأيها']).wordPos, 1);
});
test('a short following word is not swallowed by fuzzy joining', () => {
  const pair = buildUnits(['الناس', 'و'].map(w => ({ w, ayah: 1 })));
  assert.equal(advance(pair, ['الناس']).wordPos, 1);
});
test('end of passage remains stable', () => {
  assert.equal(advance(units, ['لم','يلد','ولم','يولد'], 6).wordPos, 10);
  assert.equal(advance(units, ['الله'], 10).wordPos, 10);
});
