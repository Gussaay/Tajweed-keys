// Tolerant Arabic matching for المسمّع voice recitation.
// Speech recognisers return imla'i spelling; the mushaf text is Uthmani.
// Normalise both sides the same way, accept small recognition slips,
// and resync a word or two ahead instead of getting stuck forever.

const UTHMANI = {
  الصلوه: 'الصلاه', صلوه: 'صلاه', الزكوه: 'الزكاه', زكوه: 'زكاه',
  الحيوه: 'الحياه', حيواه: 'حياه', النجوه: 'النجاه', مشكوه: 'مشكاه',
  الغدوه: 'الغداه', السموت: 'السماوات', سموات: 'سماوات',
  اوليك: 'اولايك', اولايك: 'اولايك', هاولا: 'هولاء', هولاء: 'هولاء',
  لاكن: 'لكن', الرحمان: 'الرحمن', ابراهيم: 'ابراهيم',
  اسحاق: 'اسحاق', داوود: 'داود', طالوت: 'طالوت',
  يايها: 'يايها', ايه: 'ايه', آيه: 'ايه',
};

export function normalizeWord(w) {
  let s = String(w || '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/[ً-ٰٟۖ-ۭـ]/g, '') // diacritics, pause marks, tatweel
    .replace(/[^\u0621-\u064A]/g, '') // punctuation / digits / latin
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/اا+/g, 'ا')
    .trim();
  if (UTHMANI[s]) s = UTHMANI[s];
  // Recogniser often drops the definite article's alif or adds it.
  return s;
}

// Display words -> match units. Joined vocatives (ياأيها) are heard as
// two words (يا أيها), so split them into units pointing at one word.
const JOINED = [['يايها', ['يا', 'ايها']], ['يابني', ['يا', 'بني']], ['ياقوم', ['يا', 'قوم']], ['يامريم', ['يا', 'مريم']]];
export function buildUnits(words) {
  const units = [];
  words.forEach((x, wi) => {
    const n = normalizeWord(x.w);
    const joined = JOINED.find(([j]) => n === j);
    if (joined) joined[1].forEach((part) => units.push({ norm: part, wordIndex: wi, ayah: x.ayah }));
    else if (n) units.push({ norm: n, wordIndex: wi, ayah: x.ayah });
  });
  return units;
}

function editDistance(a, b) {
  if (Math.abs(a.length - b.length) > 1) return 2;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j += 1) dp[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return dp[a.length][b.length];
}

export function wordMatches(target, heard) {
  if (!target || !heard) return false;
  if (target === heard) return true;
  // article alif heard / dropped: الرحمن ~ رحمن, الله ~ لله handled by exact only
  if (target.startsWith('ال') && target.slice(2) === heard) return true;
  if (heard.startsWith('ال') && heard.slice(2) === target) return true;
  // recogniser truncates long words or adds a suffix letter
  if (target.length >= 5 && (target.startsWith(heard) && heard.length >= target.length - 1)) return true;
  if (heard.length >= 5 && (heard.startsWith(target) && target.length >= heard.length - 1)) return true;
  // one-letter recognition slip on longer words
  if (target.length >= 4 && heard.length >= 4 && editDistance(target, heard) <= 1) return true;
  return false;
}

// Advance through units given every heard token so far (recomputed from
// scratch each time, so interim results never double-count).
// Returns { unitPos, wordPos, slipWordIndex }.
export function advance(units, heardTokens) {
  let i = 0;
  let slip = null;
  const heard = heardTokens.map(normalizeWord).filter(Boolean);
  for (const h of heard) {
    if (i >= units.length) break;
    // heard token may join the next two target units (يا أيها -> ياأيها)
    if (i + 1 < units.length && wordMatches(units[i].norm + units[i + 1].norm, h)) { i += 2; slip = null; continue; }
    let matched = -1;
    for (let skip = 0; skip <= 2 && i + skip < units.length; skip += 1) {
      if (wordMatches(units[i + skip].norm, h)) { matched = skip; break; }
    }
    if (matched >= 0) { i += matched + 1; slip = null; }
    else if (h.length > 2) slip = units[i].wordIndex;
  }
  const wordPos = i >= units.length
    ? (units.length ? units[units.length - 1].wordIndex + 1 : 0)
    : units[i].wordIndex;
  return { unitPos: i, wordPos, slipWordIndex: slip };
}
