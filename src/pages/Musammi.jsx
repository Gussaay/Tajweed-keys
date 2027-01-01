// المسمّع (idea from kmbenjel/musammi, AGPL — original implementation):
// voice recitation teacher. Each ayah is its own block with its number,
// the current ayah is highlighted, words turn green as followed, a slip
// shows «أعِد», «افتح عليّ» reveals + plays the current ayah (named
// reciter, waqf/free, no TTS), «اختبرني» opens an exam card in view.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Eye, EyeOff, Mic, Moon, Pause, Play, SkipForward, Square } from 'lucide-react';
import { SURAH_META } from '../data/surahs';
import { loadSurah, useSurah } from '../lib/quran';
import { playAyah as playReciterAyah, prefetchTimings, RECITER_OPTIONS } from '../lib/ayahAudio';
import { advance, buildUnits } from '../lib/musammiMatch';
import { startGeminiLive } from '../lib/geminiLive';
import { SUDANESE_RECITERS } from '../data/reciters';

const RECITERS = RECITER_OPTIONS;
const arNum = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);

export default function Musammi() {
  const navigate = useNavigate();
  const [num, setNum] = useState(112);
  const { meta: surah, ayahs: surahAyahs, error: loadError } = useSurah(num);
  const [listening, setListening] = useState(false);
  const [startAyah, setStartAyah] = useState(1);
  const [heard, setHeard] = useState([]); // every heard token, recomputed from scratch
  const [anchor, setAnchor] = useState(null);
  const [hint, setHint] = useState(null);
  const [confirmed, setConfirmed] = useState([]);
  const session = useRef(0);
  const [prayer, setPrayer] = useState(false);
  const [exam, setExam] = useState(null); // {state:'loading'|'ready'|'error', item, show}
  const [fathState, setFathState] = useState(''); // '', 'playing', 'error'
  const [revealedAyah, setRevealedAyah] = useState(null);
  const [notice, setNotice] = useState('');
  const [view, setView] = useState(() => localStorage.getItem('tajweed-musammi-view') || 'ayah');
  const [hideMode, setHideMode] = useState(true);
  const [showErrors, setShowErrors] = useState(false);
  const [priorSkips, setPriorSkips] = useState([]);
  const recRef = useRef(null);
  const liveRef = useRef(null);
  const finalTokensRef = useRef([]);
  const [reciter, setReciter] = useState(() => localStorage.getItem('tajweed-reciter') || 'husary');
  const [geminiKey, setGeminiKey] = useState(() => localStorage.getItem('tajweed-gemini-key') || '');
  const audioRef = useRef(null);
  const stallRef = useRef(null);
  const examRef = useRef(null);
  const currentAyahRef = useRef(null);

  const ayahWords = useMemo(
    () => (surahAyahs || []).map((a, ai) => a.split(' ').filter(Boolean).map((w) => ({ w, ayah: ai + 1 }))),
    [surahAyahs],
  );
  const words = useMemo(() => ayahWords.flat(), [ayahWords]);
  const units = useMemo(() => buildUnits(words), [words]);
  const startWord = useMemo(
    () => ayahWords.slice(0, Math.max(0, startAyah - 1)).reduce((s, a) => s + a.length, 0),
    [ayahWords, startAyah],
  );
  const origin = anchor ?? startWord;
  const match = useMemo(() => advance(units, heard, origin), [units, heard, origin]);
  const pos = match.wordPos;
  const progress = 100 * Math.max(0, pos - startWord) / Math.max(1, words.length - startWord);
  const slipWord = words[match.slipWordIndex]?.w;
  const review = useMemo(() => {
    const result = advance(units, confirmed, origin);
    return [...new Set([...priorSkips, ...result.skipped])].sort((a, b) => a - b);
  }, [units, confirmed, origin, priorSkips]);
  const missed = useMemo(() => new Set(review), [review]);
  const currentAyah = words[Math.min(pos, Math.max(0, words.length - 1))]?.ayah || startAyah;
  const done = words.length > 0 && pos >= words.length;

  useEffect(() => { prefetchTimings(reciter); }, [reciter]);
  useEffect(() => () => {
    session.current++;
    recRef.current?.abort();
    liveRef.current?.stop();
    audioRef.current?.pause();
  }, []);
  useEffect(() => {
    currentAyahRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [currentAyah]);

  const reset = (ayah = startAyah) => {
    stop();
    audioRef.current?.pause();
    setHeard([]); setConfirmed([]); finalTokensRef.current = [];
    setAnchor(null); setHint(null); setShowErrors(false);
    setRevealedAyah(null); setFathState(''); setNotice(''); setPriorSkips([]);
    if (ayah !== startAyah) setStartAyah(ayah);
  };

  const playAyah = async (ayahNo, reciterId = reciter) => {
    if (!audioRef.current) audioRef.current = new Audio();
    let failed = false;
    const ok = await playReciterAyah(audioRef.current, reciterId, surah.n, ayahNo, {
      onEnded: () => setFathState(''),
      onError: () => { failed = true; },
    });
    return ok && !failed;
  };

  // «افتح عليّ»: always visible feedback — reveal the ayah, show playing
  // state, and fall back to Husary with a plain message if the chosen
  // Sudanese stream cannot play, instead of failing silently.
  const fath = async () => {
    if (!words.length) { setNotice('السورة لسة بتحمّل، استنى لحظة'); return; }
    setRevealedAyah(currentAyah);
    setFathState('playing'); setNotice('');
    const ok = await playAyah(currentAyah);
    if (!ok && reciter !== 'husary') {
      setNotice('تعذّر تشغيل صوت القارئ المختار، بنشغّل الحصري');
      const ok2 = await playAyah(currentAyah, 'husary');
      if (!ok2) { setFathState('error'); setNotice('تعذّر تشغيل الصوت — الآية ظاهرة قدامك، تحقق من الاتصال'); }
    } else if (!ok) {
      setFathState('error'); setNotice('تعذّر تشغيل الصوت — الآية ظاهرة قدامك، تحقق من الاتصال');
    }
  };

  useEffect(() => {
    if (!prayer || !listening || done) return undefined;
    stallRef.current = setTimeout(fath, 3500);
    return () => clearTimeout(stallRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos, prayer, listening]);

  const stop = () => {
    session.current++;
    recRef.current?.abort();
    recRef.current = null;
    liveRef.current?.stop();
    liveRef.current = null;
    setHeard(finalTokensRef.current);
    setListening(false);
  };

  const seek = (index) => {
    stop();
    setPriorSkips(review.filter(i => i < index));
    setAnchor(Math.max(startWord, index));
    finalTokensRef.current = [];
    setConfirmed([]); setHeard([]); setHint(null);
    setRevealedAyah(null);
  };

  const start = () => {
    const id = ++session.current;
    setNotice('');
    if (geminiKey.trim()) {
      localStorage.setItem('tajweed-gemini-key', geminiKey.trim());
      liveRef.current = startGeminiLive({
        apiKey: geminiKey.trim(),
        onTranscript: (text) => {
          if (id !== session.current) return;
          const tokens = [...finalTokensRef.current, ...text.split(/\s+/).filter(Boolean)];
          finalTokensRef.current = tokens;
          setConfirmed(tokens); setHeard(tokens);
        },
        onError: () => {
          if (id !== session.current) return;
          setNotice('تعذر الاتصال بـGemini Live، تحقق من المفتاح');
          stop();
        },
        onClose: () => { if (id === session.current) stop(); },
      });
      setListening(true);
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setNotice('التعرف على الصوت مش متاح في المتصفح ده — دوس على الكلمة عشان تتقدم، أو استخدم مفتاح Gemini Live تحت');
      return;
    }
    const rec = new SR();
    rec.lang = 'ar-SA';
    rec.continuous = true;
    rec.interimResults = true;
    const previous = finalTokensRef.current;
    rec.onresult = (e) => {
      if (id !== session.current) return;
      const finals = [...previous];
      const interim = [];
      for (const result of Array.from(e.results)) {
        const tokens = result[0].transcript.split(/\s+/).filter(Boolean);
        (result.isFinal ? finals : interim).push(...tokens);
      }
      finalTokensRef.current = finals;
      setConfirmed(finals);
      setHeard([...finals, ...interim]);
    };
    rec.onerror = (e) => {
      if (id !== session.current) return;
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        setNotice('إذن الميكروفون مرفوض — اسمح بيه من إعدادات المتصفح أو التطبيق');
      }
    };
    rec.onend = () => { if (id === session.current) stop(); };
    recRef.current = rec;
    try { rec.start(); setListening(true); } catch { setNotice('تعذّر بدء التعرف على الصوت'); }
  };

  // «اختبرني»: card appears immediately in view with loading state;
  // a failed fetch falls back to the current surah instead of silence.
  const startExam = async () => {
    setExam({ state: 'loading', show: false });
    requestAnimationFrame(() => examRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
    const pick = (meta, ayahs) => {
      const i = Math.floor(Math.random() * ayahs.length);
      setExam({ state: 'ready', show: false, item: { s: meta, ayahNo: i + 1, text: ayahs[i] } });
    };
    const meta = SURAH_META[Math.floor(Math.random() * SURAH_META.length)];
    try {
      const d = await loadSurah(meta.n);
      pick(meta, d.ayahs);
    } catch {
      if (surahAyahs?.length) pick(surah, surahAyahs);
      else setExam({ state: 'error', show: false });
    }
    requestAnimationFrame(() => examRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
  };

  const goToExamAyah = () => {
    if (!exam?.item) return;
    setNum(exam.item.s.n);
    setStartAyah(exam.item.ayahNo);
    reset(exam.item.ayahNo);
    setExam(null);
  };

  const switchView = (v) => { setView(v); localStorage.setItem('tajweed-musammi-view', v); };
  const skipAyah = () => {
    const next = ayahWords.slice(0, currentAyah).reduce((a, b) => a + b.length, 0);
    seek(Math.min(next, words.length));
    setRevealedAyah(null);
  };
  const wordSpan = (x, i, ayahNo, big = false) => {
    const revealed = revealedAyah === ayahNo;
    const visible = (hint === pos && pos === i) || !hideMode || i < pos || revealed || (slipWord && i === pos);
    return (
      <span key={i} onClick={() => seek(i + 1)}
        className={i < pos && missed.has(i) ? (big ? 'text-amber-200 underline' : 'text-amber-800 underline')
          : i < pos ? (big ? 'text-emerald-200' : 'text-emerald-600')
          : slipWord && i === pos ? 'font-bold text-red-500 underline decoration-wavy'
            : revealed || !hideMode ? 'font-bold opacity-95'
              : i === pos ? `rounded px-1 ${big ? 'bg-white/20 text-amber-200' : 'bg-amber-200 text-amber-700'}`
                : big ? 'text-white/40' : 'text-black/25'}>
        {visible ? x.w : '•'.repeat(Math.min(8, Math.max(3, x.w.replace(/[ً-ٰٟ]/g, '').length)))}{' '}
      </span>
    );
  };
  // Ayah window: previous ayah, current, next few — each ayah separate.
  const fromAyah = Math.max(1, currentAyah - 1);
  const toAyah = Math.min(ayahWords.length, currentAyah + 4);
  const visibleAyahs = ayahWords.slice(fromAyah - 1, toAyah);
  let wordCursor = ayahWords.slice(0, fromAyah - 1).reduce((s, a) => s + a.length, 0);

  return (
    <main className={`mx-auto min-h-screen max-w-2xl space-y-4 p-4 pb-28 ${prayer ? 'bg-black text-white' : ''}`} dir="rtl">
      <header className="flex items-center gap-3">
        <button onClick={() => navigate('/')} aria-label="رجوع" className="rounded-full bg-white p-2 shadow"><ArrowRight size={18} /></button>
        <h1 className="flex-1 font-ui text-xl font-extrabold">المسمّع</h1>
        <button onClick={() => setPrayer(!prayer)} className="rounded-full bg-white p-2 shadow" aria-label="وضع الصلاة"><Moon size={18} /></button>
      </header>
      <div className="flex flex-wrap gap-2">
        {RECITERS.map((r) => (
          <button key={r.id} onClick={() => { setReciter(r.id); localStorage.setItem('tajweed-reciter', r.id); prefetchTimings(r.id); }}
            className={`rounded-full px-3 py-1 font-ui text-sm ${r.id === reciter ? 'bg-emerald-700 text-white' : 'bg-white shadow'}`}>{r.name}</button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select value={num} onChange={(e) => { setNum(+e.target.value); setStartAyah(1); reset(1); }} aria-label="السورة"
          className="rounded-full bg-white px-3 py-1 font-ui text-sm shadow">
          {SURAH_META.map((s) => <option key={s.n} value={s.n}>{s.n}. سورة {s.name}</option>)}
        </select>
        <label className="font-ui text-sm font-bold">من الآية
          <select value={startAyah} onChange={(e) => reset(+e.target.value)} aria-label="من الآية"
            className="mr-1 rounded-full bg-white px-3 py-1 font-ui text-sm shadow">
            {Array.from({ length: surah.ayahs }, (_, i) => i + 1).map((a) => <option key={a} value={a}>{arNum(a)}</option>)}
          </select>
        </label>
      </div>
      <p className="text-center font-ui text-sm font-bold opacity-70">
        سورة {surah.name} · الآية {arNum(currentAyah)} من {arNum(surah.ayahs)}
        {words.length > 0 && ` · ${arNum(Math.round(progress))}٪`}
      </p>
      {words.length > 0 && (
        <div className="h-2 overflow-hidden rounded-full bg-black/10">
          <div className="h-full bg-emerald-600 transition-all" style={{ width: `${progress}%` }} />
        </div>
      )}
      {words.length > 0 && (
        <div className="flex justify-center gap-2">
          <button onClick={() => switchView('ayah')} className={`rounded-full px-4 py-2 font-ui font-bold ${view === 'ayah' ? 'bg-teal-700 text-white' : 'bg-white shadow'}`}>آية واحدة</button>
          <button onClick={() => switchView('page')} className={`flex items-center gap-1 rounded-full px-4 py-2 font-ui font-bold ${view === 'page' ? 'bg-teal-700 text-white' : 'bg-white shadow'}`}><BookOpen size={16} /> صفحة المصحف</button>
        </div>
      )}
      {!surahAyahs && <p className="text-center font-ui text-sm font-bold">{loadError ? 'تعذّر تحميل السورة — تحقق من الاتصال' : 'جارٍ تحميل السورة…'}</p>}

      {view === 'ayah' && words.length > 0 && (
        <section className="overflow-hidden rounded-[2rem] bg-teal-800 text-white shadow-lg">
          <div className="flex items-center justify-between p-4">
            <button onClick={skipAyah} className="flex items-center gap-1 rounded-full bg-white/15 px-4 py-2 font-ui font-bold">تخطي <SkipForward size={16} /></button>
            <span className="font-ui text-sm font-bold opacity-80">سورة {surah.name} · {arNum(currentAyah)}:{arNum(surah.n)}</span>
          </div>
          <div className="px-5 py-10 text-center text-4xl leading-[2.1]">
            {(ayahWords[currentAyah - 1] || []).map((x, j) => {
              const i = ayahWords.slice(0, currentAyah - 1).reduce((a, b) => a + b.length, 0) + j;
              return wordSpan(x, i, currentAyah, true);
            })}
            <span className="font-ui text-2xl text-amber-200">﴿{arNum(currentAyah)}﴾</span>
          </div>
          <div className="rounded-t-[2rem] bg-white p-5 text-center text-slate-800">
            <p className="font-ui text-lg font-extrabold">سورة {surah.name}</p>
            <p className="font-ui font-bold opacity-60">{arNum(surah.n)}:{arNum(currentAyah)}</p>
            <p className="mt-2 font-ui font-bold opacity-70">{listening ? 'جارٍ تتبّع التلاوة…' : done ? 'وصلت إلى نهاية السورة' : 'دوس الميكروفون وسمّع الآية'}</p>
            <div className="my-3 flex justify-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-slate-300" /><span className={`h-2.5 w-2.5 rounded-full ${listening ? 'animate-pulse bg-teal-600' : 'bg-slate-500'}`} /><span className="h-2.5 w-2.5 rounded-full bg-slate-300" /></div>
            <button onClick={listening ? stop : start} className="w-full rounded-full bg-amber-400 py-3 font-ui text-lg font-extrabold text-teal-900">
              {listening ? <span className="flex items-center justify-center gap-2"><Pause size={20} /> إيقاف مؤقت</span> : 'ابدأ التسميع'}
            </button>
          </div>
        </section>
      )}

      {view === 'page' && words.length > 0 && (
        <section className="rounded-[1.5rem] bg-[#fffdf4] p-5 shadow ring-1 ring-amber-900/10">
          <div className="mb-3 flex items-center justify-between border-b border-amber-900/15 pb-2 font-ui text-sm font-bold opacity-70">
            <span>سورة {surah.name}</span><span>الآية {arNum(currentAyah)} من {arNum(surah.ayahs)}</span>
          </div>
          <p className="text-center text-[1.7rem] leading-[2.3]">
            {visibleAyahs.map((ayah, vi) => {
              const ayahNo = fromAyah + vi;
              const startIdx = ayahWords.slice(0, ayahNo - 1).reduce((a, b) => a + b.length, 0);
              return (
                <span key={ayahNo} ref={ayahNo === currentAyah ? currentAyahRef : null}
                  className={ayahNo === currentAyah && !done ? 'rounded-xl bg-amber-100/80 px-1' : ''}>
                  {ayah.map((x, j) => wordSpan(x, startIdx + j, ayahNo))}
                  <span className="mx-1 inline-flex h-8 w-8 items-center justify-center rounded-full border border-emerald-700/40 align-middle font-ui text-sm font-extrabold text-emerald-800">{arNum(ayahNo)}</span>{' '}
                </span>
              );
            })}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button onClick={() => setHideMode(!hideMode)} className="flex items-center gap-1 rounded-full bg-white px-4 py-2 font-ui font-bold shadow">
              {hideMode ? <><Eye size={16} /> إظهار</> : <><EyeOff size={16} /> إخفاء</>}
            </button>
            <button onClick={listening ? stop : start} aria-label={listening ? 'إيقاف' : 'ابدأ التسميع'}
              className={`flex h-16 w-16 items-center justify-center rounded-full text-white shadow-lg ${listening ? 'animate-pulse bg-red-600' : 'bg-emerald-500'}`}>
              {listening ? <Square size={26} /> : <Mic size={30} />}
            </button>
          </div>
        </section>
      )}

      {words.length > 0 && (
        <section className="space-y-2 rounded-2xl bg-white p-3 text-center font-ui text-slate-800 shadow">
          <div className="flex flex-wrap justify-center gap-2">
            {!done && <button className="rounded-full bg-amber-100 px-4 py-2 font-bold text-amber-900"
              aria-pressed={hint === pos} onClick={() => setHint(hint === pos ? null : pos)}>
              {hint === pos ? 'إخفاء التلميح' : 'تلميح بكلمة'}
            </button>}
            <button className="rounded-full bg-teal-50 px-4 py-2 font-bold text-teal-900"
              aria-expanded={showErrors} onClick={() => setShowErrors(!showErrors)}>
              للمراجعة ({arNum(review.length)})
            </button>
          </div>
          {showErrors && <>
            <p className="text-sm">كلمات لم يلتقطها التعرّف الصوتي. هذا ليس تقييمًا لأحكام التجويد.</p>
            {!review.length && <p>لا توجد كلمات للمراجعة الآن</p>}
            {review.map(i => <button key={i} onClick={() => reset(words[i].ayah)}
              className="block w-full rounded-xl bg-amber-50 p-2 text-amber-900">
              الآية {arNum(words[i].ayah)} · «{words[i].w}» · ابدأ من هذه الآية
            </button>)}
          </>}
        </section>
      )}
      {slipWord && <p className="text-center font-ui text-lg font-extrabold text-red-600">{prayer ? 'سبحان الله' : 'أعِد'} — {slipWord}</p>}
      {done && <p className="text-center font-ui text-lg font-extrabold text-emerald-700">وصلت إلى نهاية السورة</p>}
      {notice && <p className="rounded-2xl bg-amber-50 p-3 text-center font-ui text-sm font-bold text-amber-800 shadow">{notice}</p>}

      {exam && (
        <section ref={examRef} className="rounded-3xl bg-violet-50 p-4 text-center shadow ring-2 ring-violet-300">
          {exam.state === 'loading' && <p className="font-ui font-bold">جارٍ تجهيز سؤال الاختبار…</p>}
          {exam.state === 'error' && (
            <>
              <p className="font-ui font-bold text-red-700">تعذّر تجهيز الاختبار — تحقق من الاتصال</p>
              <button onClick={startExam} className="mt-2 rounded-full bg-violet-600 px-4 py-1 font-ui font-bold text-white">حاول تاني</button>
            </>
          )}
          {exam.state === 'ready' && (
            <>
              <p className="font-ui font-bold">اختبرني: أكمل من سورة {exam.item.s.name} — الآية {arNum(exam.item.ayahNo)}</p>
              <p className="mt-2 text-2xl leading-[2]">{exam.show ? exam.item.text : `${exam.item.text.split(' ').slice(0, 3).join(' ')}…`}</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {!exam.show && <button onClick={() => setExam({ ...exam, show: true })} className="rounded-full bg-teal-700 px-4 py-1 font-ui font-bold text-white">أظهر الآية</button>}
                <button onClick={goToExamAyah} className="rounded-full bg-emerald-700 px-4 py-1 font-ui font-bold text-white">سمّعها هنا</button>
                <button onClick={startExam} className="rounded-full bg-violet-600 px-4 py-1 font-ui font-bold text-white">سؤال جديد</button>
                <button onClick={() => setExam(null)} className="rounded-full bg-white px-4 py-1 font-ui font-bold shadow">إغلاق</button>
              </div>
            </>
          )}
        </section>
      )}

      <div className="flex flex-col items-center gap-3">
        <button onClick={listening ? stop : start}
          className={`flex h-24 w-24 items-center justify-center rounded-full text-white shadow-lg ${listening ? 'animate-pulse bg-red-600' : 'bg-teal-700'}`}
          aria-label={listening ? 'إيقاف' : 'ابدأ التسميع'}>
          {listening ? <Square size={34} /> : <Mic size={38} />}
        </button>
        <div className="flex flex-wrap justify-center gap-2">
          <button onClick={fath} className="flex items-center gap-1 rounded-full bg-amber-500 px-4 py-2 font-ui font-bold text-white">
            <Play size={16} /> {fathState === 'playing' ? 'بيشغّل الآية…' : 'افتح عليّ'}
          </button>
          <button onClick={startExam} className="rounded-full bg-violet-600 px-4 py-2 font-ui font-bold text-white">اختبرني</button>
          <button onClick={() => reset(startAyah)} className="rounded-full bg-white px-4 py-2 font-ui font-bold shadow">من الأول</button>
        </div>
        <p className="font-ui text-xs opacity-60">اضغط الميكروفون للتسميع. الضغط على كلمة ينقل المؤشر بعدها ويوقف الاستماع.</p>
      </div>

      <label className="block rounded-2xl bg-white p-3 shadow">
        <span className="font-ui text-sm font-bold">مفتاح Gemini Live (اختياري، يبقى على هاتفك)</span>
        <input type="password" value={geminiKey} onChange={(e) => setGeminiKey(e.target.value)}
          placeholder="الصق مفتاحك من Google AI Studio"
          className="mt-1 w-full rounded-xl border p-2 font-ui text-sm" dir="ltr" />
        <span className="font-ui text-xs opacity-60">من غير مفتاح يشتغل التعرف الصوتي بتاع المتصفح</span>
      </label>
      <p className="text-center font-ui text-xs opacity-60">{reciter === 'husary' ? 'اقرأ بصوتك والكلمات تتلون أخضر · الفتح بصوت الشيخ الحصري عبر EveryAyah' : `اقرأ بصوتك والكلمات تتلون أخضر · التلاوة بصوت الشيخ ${SUDANESE_RECITERS[reciter]?.name} · وقف لوجه الله، للاستعمال المجاني`}</p>
    </main>
  );
}
