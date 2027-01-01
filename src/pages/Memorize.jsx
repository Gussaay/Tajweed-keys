// تحدي الحفظ (Atharok-inspired, original): short surahs as coloured
// word chips, gradual erasure to test recall, per-ayah status
// (memorised / mastered / needs review), a 10-ayah review game, and
// Sheikh Husary's recitation per ayah from EveryAyah.
import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Play, Star } from 'lucide-react';
import { SURAH_META } from '../data/surahs';
import { loadSurah, useSurah } from '../lib/quran';
import { RECITER_OPTIONS, playAyah as playReciterAyah, reciterName } from '../lib/ayahAudio';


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
  const [num, setNum] = useState(112);
  const { meta: surah, ayahs: surahAyahs, error: loadError } = useSurah(num);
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

  const startGame = async () => {
    // Pick a surah first so long surahs do not swamp the game; text
    // loads lazily per surah (all 114 available).
    const picks = Array.from({ length: 10 }, () => SURAH_META[Math.floor(Math.random() * SURAH_META.length)]);
    const loaded = await Promise.all(picks.map((m) => loadSurah(m.n).catch(() => null)));
    const queue = picks.map((m, j) => {
      const ayahs = loaded[j]?.ayahs || [];
      const i = Math.floor(Math.random() * Math.max(1, ayahs.length));
      return { surah: m, ayahNo: i + 1, text: ayahs[i] || '' };
    }).filter((q) => q.text);
    if (queue.length) setGame({ queue, i: 0, score: 0, show: false });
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
            <select value={num} onChange={(e) => { setNum(+e.target.value); setRevealed({}); setPage(0); }} aria-label="السورة"
              className="rounded-full bg-white px-3.5 py-1.5 font-ui text-sm font-bold shadow">
              {SURAH_META.map((s) => <option key={s.n} value={s.n}>{s.n}. سورة {s.name}</option>)}
            </select>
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

          {!surahAyahs && <p className="text-center font-ui text-sm font-bold">{loadError ? 'تعذّر تحميل السورة — تحقق من الاتصال' : 'جارٍ تحميل السورة…'}</p>}
          {(surahAyahs || []).slice(page * 10, page * 10 + 10).map((ayah, j) => { const ai = page * 10 + j;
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
          {surah.ayahs > 10 && (
            <div className="flex items-center justify-center gap-2 font-ui text-sm font-bold">
              <button disabled={page === 0} onClick={() => { setPage(page - 1); setRevealed({}); }} className="rounded-full bg-white px-4 py-1.5 shadow disabled:opacity-40">السابق</button>
              <span>الآيات {page * 10 + 1}–{Math.min(surah.ayahs, page * 10 + 10)} من {surah.ayahs}</span>
              <button disabled={page * 10 + 10 >= surah.ayahs} onClick={() => { setPage(page + 1); setRevealed({}); }} className="rounded-full bg-white px-4 py-1.5 shadow disabled:opacity-40">التالي</button>
            </div>
          )}
          <p className="text-center text-xs text-muted font-ui">اضغط أي كلمة ممحية لتظهرها · التلاوة: الشيخ {reciterName(reciter)} (وقف، مجاناً)<> · النص العثماني من <a href="https://tanzil.net" target="_blank" rel="noreferrer">Tanzil Project</a></></p>
        </>
      )}
    </main>
  );
}
