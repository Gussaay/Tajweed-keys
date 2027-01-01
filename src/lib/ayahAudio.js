// Real recitation only, named reciters, waqf/free app use. No TTS.
// Husary: EveryAyah per-ayah files (all 114 surahs).
// Sudanese reciters (Muhammad Othman Haj Ali, Ahmed Muhammad Taher,
// Abdulhaleem Hussain): full-surah recordings on archive.org seeked
// per ayah using timings for all 114 surahs, loaded lazily from
// public/timings/<id>.json (Dafa-Alla/sudanese-reciters-ayah-by-ayah,
// CC BY-NC-ND 4.0, free only, reciter named).
import { SUDANESE_RECITERS } from '../data/reciters';
import { SURAH_META } from '../data/surahs';

export const RECITER_OPTIONS = [
  { id: 'husary', name: 'محمود خليل الحصري' },
  ...Object.entries(SUDANESE_RECITERS).map(([id, r]) => ({ id, name: `${r.name} 🇸🇩` })),
];
export const reciterName = (id) => RECITER_OPTIONS.find((r) => r.id === id)?.name || RECITER_OPTIONS[0].name;
const pad = (v) => String(v).padStart(3, '0');

const timingCache = new Map();
function loadTimings(id) {
  if (!timingCache.has(id)) {
    timingCache.set(id, fetch(`${import.meta.env.BASE_URL}timings/${id}.json`, { cache: 'force-cache' })
      .then((r) => { if (!r.ok) throw new Error('timings'); return r.json(); })
      .catch((e) => { timingCache.delete(id); throw e; }));
  }
  return timingCache.get(id);
}

// Warm the timings cache when a reciter is chosen, so «افتح عليّ»
// plays inside the tap instead of after an awaited fetch (mobile
// WebViews reject play() outside the user gesture, silently).
export function prefetchTimings(id) {
  if (SUDANESE_RECITERS[id]) loadTimings(id).catch(() => {});
}

const surahFile = (id, surah) => (id === 'hajali'
  ? `${pad(surah)} - ${SURAH_META[surah - 1].name}.mp3`
  : `${pad(surah)}.mp3`);

// Play one ayah on an <audio> element. Async because Sudanese timings
// load on demand. onEnded fires when the ayah ends (for chaining a
// wird portion). Resolves false if no timing is known, so callers can
// say so honestly.
export async function playAyah(audio, reciterId, surah, ayah, { onEnded, onError } = {}) {
  if (!audio) return false;
  audio.pause();
  audio.ontimeupdate = null;
  const sud = SUDANESE_RECITERS[reciterId];
  if (!sud) {
    audio.src = `https://everyayah.com/data/Husary_128kbps/${pad(surah)}${pad(ayah)}.mp3`;
    audio.onended = () => onEnded && onEnded();
    audio.play().catch(() => onError && onError());
    return true;
  }
  let timing;
  try {
    const data = await loadTimings(reciterId);
    timing = data.suras[pad(surah)];
  } catch { return false; }
  if (!timing?.ayat[String(ayah)]) return false;
  let endAyah = ayah;
  const joined = timing.joined_to_next || timing.joined || [];
  while (joined.includes(endAyah) && timing.ayat[String(endAyah + 1)]) endAyah += 1;
  const [start, end] = [timing.ayat[String(ayah)][0], timing.ayat[String(endAyah)][1]];
  const file = surahFile(reciterId, surah);
  const url = `https://archive.org/download/${sud.item}/${encodeURIComponent(file)}`;
  if (!audio.src.endsWith(encodeURIComponent(file))) audio.src = url;
  audio.onended = null;
  let seeked = false;
  const seek = () => {
    if (seeked) return; seeked = true;
    try { audio.currentTime = start; } catch { /* metadata race */ }
    audio.play().catch(() => onError && onError());
  };
  // Prime playback synchronously in the tap gesture, then seek when
  // metadata lands; waiting for metadata before any play() loses the
  // gesture in Android WebView and the button looks dead.
  audio.play().catch(() => {});
  if (audio.readyState >= 1) seek();
  else {
    audio.addEventListener('loadedmetadata', seek, { once: true });
    audio.addEventListener('canplay', seek, { once: true });
    setTimeout(seek, 4000);
  }
  audio.ontimeupdate = () => {
    if (audio.currentTime >= end) { audio.pause(); audio.ontimeupdate = null; if (onEnded) onEnded(); }
  };
  return true;
}
