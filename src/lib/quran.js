// Lazy per-surah Quran text loading (all 114 surahs).
// Text: Tanzil Quran Text (Uthmani 1.1) verbatim, CC BY 3.0,
// attribution in each data file and in the UI, link to tanzil.net.
// Each surah is a small JSON fetched on demand and cached in memory,
// so the app bundle stays light.
import { useEffect, useState } from 'react';
import { SURAH_META } from '../data/surahs';

export { SURAH_META };
const cache = new Map();
const pad = (n) => String(n).padStart(3, '0');

export function loadSurah(num) {
  if (!cache.has(num)) {
    cache.set(num, fetch(`${import.meta.env.BASE_URL}quran/${pad(num)}.json`, { cache: 'force-cache' })
      .then((r) => { if (!r.ok) throw new Error('load'); return r.json(); })
      .catch((e) => { cache.delete(num); throw e; }));
  }
  return cache.get(num);
}

// Returns { meta, ayahs (null while loading), error }
export function useSurah(num) {
  const [state, setState] = useState({ num, ayahs: null, error: false });
  useEffect(() => {
    let live = true;
    setState({ num, ayahs: null, error: false });
    loadSurah(num)
      .then((d) => { if (live) setState({ num, ayahs: d.ayahs, error: false }); })
      .catch(() => { if (live) setState({ num, ayahs: null, error: true }); });
    return () => { live = false; };
  }, [num]);
  return { meta: SURAH_META[num - 1], ayahs: state.num === num ? state.ayahs : null, error: state.error };
}
