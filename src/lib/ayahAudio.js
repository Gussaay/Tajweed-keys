// Real recitation only, named reciters, waqf/free app use. No TTS.
// Husary: EveryAyah per-ayah files. Sudanese reciters (Muhammad Othman
// Haj Ali, Ahmed Muhammad Taher, Abdulhaleem Hussain): full-surah
// recordings on archive.org seeked per ayah using timings from
// Dafa-Alla/sudanese-reciters-ayah-by-ayah (CC BY-NC-ND 4.0, free only).
import { SUDANESE_RECITERS } from '../data/reciters';

export const RECITER_OPTIONS = [
  { id: 'husary', name: 'محمود خليل الحصري' },
  ...Object.entries(SUDANESE_RECITERS).map(([id, r]) => ({ id, name: `${r.name} 🇸🇩` })),
];
export const reciterName = (id) => RECITER_OPTIONS.find((r) => r.id === id)?.name || RECITER_OPTIONS[0].name;
const pad = (v) => String(v).padStart(3, '0');

// Play one ayah on an <audio> element. onEnded fires when the ayah ends
// (for chaining a wird portion). Returns false if no timing is known for
// a Sudanese reciter/surah, so callers can say so honestly.
export function playAyah(audio, reciterId, surah, ayah, { onEnded, onError } = {}) {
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
  const timing = sud.surahs[String(surah)];
  if (!timing?.ayat[String(ayah)]) return false;
  let endAyah = ayah;
  while ((timing.joined || []).includes(endAyah) && timing.ayat[String(endAyah + 1)]) endAyah += 1;
  const [start, end] = [timing.ayat[String(ayah)][0], timing.ayat[String(endAyah)][1]];
  const url = `https://archive.org/download/${sud.item}/${encodeURIComponent(timing.file)}`;
  if (!audio.src.endsWith(encodeURIComponent(timing.file))) audio.src = url;
  audio.onended = null;
  const seek = () => { audio.currentTime = start; audio.play().catch(() => onError && onError()); };
  if (audio.readyState >= 1) seek(); else audio.addEventListener('loadedmetadata', seek, { once: true });
  audio.ontimeupdate = () => {
    if (audio.currentTime >= end) { audio.pause(); audio.ontimeupdate = null; if (onEnded) onEnded(); }
  };
  return true;
}
