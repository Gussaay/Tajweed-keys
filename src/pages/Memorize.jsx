// تحدي الحفظ (Atharok-inspired, original): short surahs as coloured
// word chips, gradual erasure to test recall, per-ayah status
// (memorised / mastered / needs review), a 10-ayah review game, and
// Sheikh Husary's recitation per ayah from EveryAyah.
import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Play, Star } from 'lucide-react';
import { BAQARAH_AYAHS } from '../data/baqarah';
import { RECITER_OPTIONS, playAyah as playReciterAyah, reciterName } from '../lib/ayahAudio';

export const SURAHS = [
  { n: 1, name: 'الفاتحة', ayahs: ['بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ', 'الرَّحْمَٰنِ الرَّحِيمِ', 'مَالِكِ يَوْمِ الدِّينِ', 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ', 'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ', 'صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ'] },
  { n: 2, name: 'البقرة', ayahs: BAQARAH_AYAHS },
  { n: 103, name: 'العصر', ayahs: ['وَالْعَصْرِ', 'إِنَّ الْإِنسَانَ لَفِي خُسْرٍ', 'إِلَّا الَّذِينَ آمَنُوا وَعَمِلُوا الصَّالِحَاتِ وَتَوَاصَوْا بِالْحَقِّ وَتَوَاصَوْا بِالصَّبْرِ'] },
  { n: 108, name: 'الكوثر', ayahs: ['إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ', 'فَصَلِّ لِرَبِّكَ وَانْحَرْ', 'إِنَّ شَانِئَكَ هُوَ الْأَبْتَرُ'] },
  { n: 111, name: 'المسد', ayahs: ['تَبَّتْ يَدَا أَبِي لَهَبٍ وَتَبَّ', 'مَا أَغْنَىٰ عَنْهُ مَالُهُ وَمَا كَسَبَ', 'سَيَصْلَىٰ نَارًا ذَاتَ لَهَبٍ', 'وَامْرَأَتُهُ حَمَّالَةَ الْحَطَبِ', 'فِي جِيدِهَا حَبْلٌ مِّن مَّسَدٍ'] },
  { n: 112, name: 'الإخلاص', ayahs: ['قُلْ هُوَ اللَّهُ أَحَدٌ', 'اللَّهُ الصَّمَدُ', 'لَمْ يَلِدْ وَلَمْ يُولَدْ', 'وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ'] },
  { n: 113, name: 'الفلق', ayahs: ['قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ', 'مِن شَرِّ مَا خَلَقَ', 'وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ', 'وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ', 'وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ'] },
  { n: 114, name: 'الناس', ayahs: ['قُلْ أَعُوذُ بِرَبِّ النَّاسِ', 'مَلِكِ النَّاسِ', 'إِلَٰهِ النَّاسِ', 'مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ', 'الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ', 'مِنَ الْجِنَّةِ وَالنَّاسِ'] },
];

const CHIP_COLORS = ['bg-emerald-100 text-emerald-900', 'bg-amber-100 text-amber-900', 'bg-sky-100 text-sky-900', 'bg-rose-100 text-rose-900', 'bg-violet-100 text-violet-900'];
const STATUS = [
  { id: 'memorized', label: 'حفظتها', cls: 'bg-emerald-600' },
  { id: 'mastered', label: 'متقنة', cls: 'bg-teal-700' },
  { id: 'review', label: 'محتاجة مراجعة', cls: 'bg-amber-600' },
];
const KEY = 'tajweed-memorize-status';
const loadStatus = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };

export default function Memorize() {
  const navigate = useNavigate();
  const [surah, setSurah] = useState(() => SURAHS.find((s) => s.n === 112));
  const [page, setPage] = useState(0);
  const [erase, setErase] = useState(0); // 0..100 % of words hidden
  const [revealed, setRevealed] = useState({});
  const [status, setStatus] = useState(loadStatus);
  const [game, setGame] = useState(null); // { queue, i, score }
  const audioRef = useRef(null);
  const [reciter, setReciter] = useState(() => localStorage.getItem('tajweed-reciter') || 'husary');

  const stars = useMemo(
    () => Object.values(status).filter((s) => s === 'mastered').length * 2
      + Object.values(status).filter((s) => s === 'memorized').length,
    [status],
  );

  const setAyahStatus = (key, value) => {
    const next = { ...status, [key]: status[key] === value ? undefined : value };
    setStatus(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* survivable */ }
  };

  const playAyah = (surahNo, ayahNo) => {
    if (!audioRef.current) audioRef.current = new Audio();
    playReciterAyah(audioRef.current, reciter, surahNo, ayahNo, {});
  };

  const startGame = () => {
    // Pick a surah first so Al-Baqarah's 286 ayahs do not swamp the game.
    const queue = Array.from({ length: 10 }, () => {
      const s = SURAHS[Math.floor(Math.random() * SURAHS.length)];
      const i = Math.floor(Math.random() * s.ayahs.length);
      return { surah: s, ayahNo: i + 1, text: s.ayahs[i] };
    });
    setGame({ queue, i: 0, score: 0, show: false });
  };
  const answerGame = (known) => {
    const item = game.queue[game.i];
    setAyahStatus(`${item.surah.n}:${item.ayahNo}`, known ? 'memorized' : 'review');
    setGame({ ...game, i: game.i + 1, score: game.score + (known ? 1 : 0), show: false });
  };

  const wordHidden = (ayahIdx, wordIdx, total) => {
    if (revealed[`${ayahIdx}:${wordIdx}`]) return false;
    // Deterministic gradual erasure: hide evenly spread words first.
    const threshold = (erase / 100) * total;
    const rank = ((wordIdx * 7 + ayahIdx * 3) % total) + 1;
    return rank <= threshold;
  };

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4" dir="rtl">
      <header className="flex items-center gap-3">
        <button onClick={() => navigate('/')} aria-label="رجوع" className="rounded-full bg-white p-2 shadow"><ArrowRight size={18} /></button>
        <div className="flex-1">
          <h1 className="font-ui text-xl font-extrabold">تحدي الحفظ</h1>
          <p className="text-sm text-muted font-ui">كلمات ملونة، محو تدريجي، ومراجعة ممتعة — بصوت {reciterName(reciter)}</p>
        </div>
        <span className="flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 font-bold text-amber-800">
          <Star size={16} fill="currentColor" /> {stars}
        </span>
      </header>

      {game ? (
        <section className="surface rounded-3xl p-5 text-center">
          {game.i >= game.queue.length ? (
            <>
              <p className="text-4xl">🏆</p>
              <p className="mt-2 font-ui text-lg font-extrabold">انتهت المراجعة: {game.score} من {game.queue.length}</p>
              <button onClick={() => setGame(null)} className="mt-4 rounded-full bg-emerald-700 px-5 py-2 font-bold text-white">عودة للحفظ</button>
            </>
          ) : (
            <>
              <p className="font-ui text-sm font-bold text-muted">السؤال {game.i + 1} من {game.queue.length} · سورة {game.queue[game.i].surah.name} — الآية {game.queue[game.i].ayahNo}</p>
              <p className="mt-4 font-display text-2xl leading-loose">
                {game.show ? game.queue[game.i].text : 'سمّع الآية من حفظك، ثم اكشفها'}
              </p>
              {!game.show ? (
                <button onClick={() => setGame({ ...game, show: true })} className="mt-4 inline-flex items-center gap-1 rounded-full bg-sky-700 px-5 py-2 font-bold text-white">
                  <Eye size={16} /> اكشف الآية
                </button>
              ) : (
                <div className="mt-4 flex justify-center gap-2">
                  <button onClick={() => answerGame(true)} className="rounded-full bg-emerald-700 px-5 py-2 font-bold text-white">آية محفوظة ✓</button>
                  <button onClick={() => answerGame(false)} className="rounded-full bg-amber-600 px-5 py-2 font-bold text-white">يحتاج مراجعة</button>
                </div>
              )}
            </>
          )}
        </section>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {SURAHS.map((s) => (
              <button key={s.n} onClick={() => { setSurah(s); setRevealed({}); setPage(0); }} aria-pressed={surah.n === s.n}
                className={`rounded-full px-3.5 py-1.5 font-ui text-sm font-bold ${surah.n === s.n ? 'bg-emerald-700 text-white' : 'bg-white shadow'}`}>
                {s.name}
              </button>
            ))}
            <button onClick={startGame} className="rounded-full bg-amber-500 px-3.5 py-1.5 font-ui text-sm font-bold text-white">🎮 لعبة المراجعة</button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {RECITER_OPTIONS.map((r) => (
              <button key={r.id} onClick={() => { setReciter(r.id); localStorage.setItem('tajweed-reciter', r.id); }} aria-pressed={reciter === r.id}
                className={`rounded-full px-3.5 py-1.5 font-ui text-sm font-bold ${reciter === r.id ? 'bg-teal-700 text-white' : 'bg-white shadow'}`}>{r.name}</button>
            ))}
          </div>

          <section className="surface rounded-3xl p-4">
            <label className="flex items-center gap-2 font-ui text-sm font-bold">
              <EyeOff size={16} /> المحو التدريجي
              <input type="range" min="0" max="100" step="10" value={erase}
                onChange={(e) => { setErase(Number(e.target.value)); setRevealed({}); }} className="flex-1" />
              {erase}٪
            </label>
            <div className="mt-2 flex gap-2">
              <button onClick={() => { setErase(0); setRevealed({}); }} className="rounded-full bg-slate-100 px-3 py-1 text-sm font-bold">رجّع الكل</button>
              <button onClick={() => setErase(Math.min(100, erase + 25))} className="rounded-full bg-slate-100 px-3 py-1 text-sm font-bold">امحُ أكثر</button>
            </div>
          </section>

          {surah.ayahs.slice(page * 10, page * 10 + 10).map((ayah, j) => { const ai = page * 10 + j;
            const words = ayah.split(' ');
            const key = `${surah.n}:${ai + 1}`;
            return (
              <section key={key} className="surface rounded-3xl p-4">
                <div className="mb-2 flex items-center gap-2">
                  <span className="font-ui text-sm font-extrabold">الآية {ai + 1}</span>
                  <button onClick={() => playAyah(surah.n, ai + 1)} aria-label="استمع للآية"
                    className="flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">
                    <Play size={13} /> {reciterName(reciter)}
                  </button>
                  <span className="flex-1" />
                  {STATUS.map((st) => (
                    <button key={st.id} onClick={() => setAyahStatus(key, st.id)} aria-pressed={status[key] === st.id}
                      className={`rounded-full px-2.5 py-1 text-xs font-bold text-white ${status[key] === st.id ? st.cls : 'bg-slate-300'}`}>
                      {st.label}
                    </button>
                  ))}
                </div>
                <p className="flex flex-wrap gap-1.5" dir="rtl">
                  {words.map((word, wi) => {
                    const hidden = wordHidden(ai, wi, words.length);
                    return (
                      <button key={wi}
                        onClick={() => setRevealed((r) => ({ ...r, [`${ai}:${wi}`]: true }))}
                        className={`rounded-xl px-2.5 py-1 font-display text-xl leading-relaxed ${hidden ? 'bg-slate-200 text-transparent select-none' : CHIP_COLORS[wi % CHIP_COLORS.length]}`}>
                        {word}
                      </button>
                    );
                  })}
                </p>
              </section>
            );
          })}
          {surah.ayahs.length > 10 && (
            <div className="flex items-center justify-center gap-2 font-ui text-sm font-bold">
              <button disabled={page === 0} onClick={() => { setPage(page - 1); setRevealed({}); }} className="rounded-full bg-white px-4 py-1.5 shadow disabled:opacity-40">السابق</button>
              <span>الآيات {page * 10 + 1}–{Math.min(surah.ayahs.length, page * 10 + 10)} من {surah.ayahs.length}</span>
              <button disabled={page * 10 + 10 >= surah.ayahs.length} onClick={() => { setPage(page + 1); setRevealed({}); }} className="rounded-full bg-white px-4 py-1.5 shadow disabled:opacity-40">التالي</button>
            </div>
          )}
          <p className="text-center text-xs text-muted font-ui">اضغط أي كلمة ممحية لتظهرها · التلاوة: الشيخ {reciterName(reciter)} (وقف، مجاناً){surah.n === 2 ? <> · نص البقرة العثماني من <a href="https://tanzil.net" target="_blank" rel="noreferrer">Tanzil Project</a></> : ''}</p>
        </>
      )}
    </main>
  );
}
