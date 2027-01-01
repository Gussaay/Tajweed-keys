// المسمّع (idea from kmbenjel/musammi, AGPL — original implementation):
// voice recitation teacher. Recite, words turn green as followed, a slip
// shows «أعِد» with the word in red, «افتح عليّ» plays Husary's ayah from
// EveryAyah, exam mode, and a dark prayer mode with automatic fath.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Mic, Moon, Play, Square } from 'lucide-react';
import { SURAH_META } from '../data/surahs';
import { loadSurah, useSurah } from '../lib/quran';
import { playAyah as playReciterAyah, RECITER_OPTIONS } from '../lib/ayahAudio';
import { startGeminiLive } from '../lib/geminiLive';
import { SUDANESE_RECITERS } from '../data/reciters';

const RECITERS = RECITER_OPTIONS;

const norm = (w) => w.replace(/[ً-ٰٟ]/g, '').replace(/[إأآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim();

export default function Musammi() {
  const navigate = useNavigate();
  const [num, setNum] = useState(112);
  const { meta: surah, ayahs: surahAyahs, error: loadError } = useSurah(num);
  const [listening, setListening] = useState(false);
  const [pos, setPos] = useState(0); // flat word index reached
  const [slip, setSlip] = useState(null);
  const [prayer, setPrayer] = useState(false);
  const [exam, setExam] = useState(null);
  const recRef = useRef(null);
  const liveRef = useRef(null);
  const [reciter, setReciter] = useState(() => localStorage.getItem('tajweed-reciter') || 'husary');
  const [geminiKey, setGeminiKey] = useState(() => localStorage.getItem('tajweed-gemini-key') || '');
  const audioRef = useRef(null);
  const stallRef = useRef(null);

  const words = (surahAyahs || []).flatMap((a, ai) => a.split(' ').filter(Boolean).map((w) => ({ w, ayah: ai + 1 })));

  const playAyah = (ayahNo) => {
    if (!audioRef.current) audioRef.current = new Audio();
    playReciterAyah(audioRef.current, reciter, surah.n, ayahNo, {});
  };
  const fath = () => { const cur = words[Math.min(pos, words.length - 1)]; if (cur) playAyah(cur.ayah); };

  useEffect(() => {
    if (!prayer || !listening) return undefined;
    stallRef.current = setTimeout(fath, 3500);
    return () => clearTimeout(stallRef.current);
  }, [pos, prayer, listening]);

  const stop = () => { recRef.current?.stop(); liveRef.current?.stop(); liveRef.current = null; setListening(false); };
  const feedHeard = (text) => {
    const heard = text.split(/\s+/).map(norm).filter(Boolean);
    setPos((p) => {
      let i = p;
      for (const h of heard) {
        if (i < words.length && norm(words[i].w) === h) { i += 1; setSlip(null); }
        else if (i < words.length && h.length > 2) setSlip(words[i].w);
      }
      return i;
    });
  };
  const start = () => {
    if (geminiKey.trim()) {
      localStorage.setItem('tajweed-gemini-key', geminiKey.trim());
      liveRef.current = startGeminiLive({
        apiKey: geminiKey.trim(),
        onTranscript: feedHeard,
        onError: () => { setSlip('تعذر الاتصال بـGemini Live، تحقق من المفتاح'); setListening(false); },
        onClose: () => setListening(false),
      });
      setListening(true);
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setSlip('المتصفح لا يدعم التعرف على الصوت'); return; }
    const rec = new SR();
    rec.lang = 'ar-SA';
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      const heard = [...e.results].map((r) => r[0].transcript).join(' ').split(/\s+/).map(norm).filter(Boolean);
      setPos((p) => {
        let i = p;
        for (const h of heard.slice(-6)) {
          if (i < words.length && norm(words[i].w) === h) { i += 1; setSlip(null); }
          else if (i < words.length && h.length > 2) setSlip(words[i].w);
        }
        return i;
      });
    };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    rec.start();
    setListening(true);
  };

  const startExam = async () => {
    const meta = SURAH_META[Math.floor(Math.random() * SURAH_META.length)];
    try {
      const d = await loadSurah(meta.n);
      const i = Math.floor(Math.random() * d.ayahs.length);
      setExam({ item: { s: meta, ayahNo: i + 1, text: d.ayahs[i] }, show: false });
    } catch { /* offline: no exam */ }
  };

  return (
    <main className={`mx-auto min-h-screen max-w-2xl space-y-4 p-4 ${prayer ? 'bg-black text-white' : ''}`} dir="rtl">
      <header className="flex items-center gap-3">
        <button onClick={() => navigate('/')} aria-label="رجوع" className="rounded-full bg-white p-2 shadow"><ArrowRight size={18} /></button>
        <h1 className="flex-1 font-ui text-xl font-extrabold">المسمّع</h1>
        <button onClick={() => setPrayer(!prayer)} className="rounded-full bg-white p-2 shadow" aria-label="وضع الصلاة"><Moon size={18} /></button>
      </header>
      <div className="flex flex-wrap gap-2">
        {RECITERS.map((r) => (
          <button key={r.id} onClick={() => { setReciter(r.id); localStorage.setItem('tajweed-reciter', r.id); }}
            className={`rounded-full px-3 py-1 font-ui text-sm ${r.id === reciter ? 'bg-emerald-700 text-white' : 'bg-white shadow'}`}>{r.name}</button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <select value={num} onChange={(e) => { setNum(+e.target.value); setPos(0); setSlip(null); }} aria-label="السورة"
          className="rounded-full bg-white px-3 py-1 font-ui text-sm shadow">
          {SURAH_META.map((s) => <option key={s.n} value={s.n}>{s.n}. سورة {s.name}</option>)}
        </select>
      </div>
      <p className="text-center font-ui text-sm font-bold opacity-70">سورة {surah.name} · الآية {words[Math.min(pos, words.length - 1)]?.ayah || 1} من {surah.ayahs}</p>
      {!surahAyahs && <p className="text-center font-ui text-sm font-bold">{loadError ? 'تعذّر تحميل السورة — تحقق من الاتصال' : 'جارٍ تحميل السورة…'}</p>}
      <section className={`rounded-3xl p-5 text-center text-2xl leading-[2.2] ${prayer ? 'bg-white/10' : 'bg-white shadow'}`}>
        {words.slice(Math.max(0, pos - 40), pos + 140).map((x, j) => { const i = Math.max(0, pos - 40) + j; return (
          <span key={i} className={i < pos ? 'text-emerald-600' : slip && i === pos ? 'font-bold text-red-600' : 'opacity-40'}>
            {x.w}{' '}
          </span>
        ); })}
      </section>
      {slip && <p className="text-center font-ui text-lg font-extrabold text-red-600">{prayer ? 'سبحان الله' : 'أعِد'} — {slip}</p>}
      {words.length > 0 && pos >= words.length && <p className="text-center font-ui text-lg font-extrabold text-emerald-700">أحسنت، أكملت السورة ⭐</p>}
      <div className="flex flex-col items-center gap-3">
        <button onClick={listening ? stop : start}
          className={`flex h-24 w-24 items-center justify-center rounded-full text-white shadow-lg ${listening ? 'animate-pulse bg-red-600' : 'bg-teal-700'}`}
          aria-label={listening ? 'إيقاف' : 'ابدأ التسميع'}>
          {listening ? <Square size={34} /> : <Mic size={38} />}
        </button>
        <div className="flex gap-2">
          <button onClick={fath} className="flex items-center gap-1 rounded-full bg-amber-500 px-4 py-2 font-ui font-bold text-white"><Play size={16} /> افتح عليّ</button>
          <button onClick={startExam} className="rounded-full bg-violet-600 px-4 py-2 font-ui font-bold text-white">اختبرني</button>
          <button onClick={() => { setPos(0); setSlip(null); }} className="rounded-full bg-white px-4 py-2 font-ui font-bold shadow">من الأول</button>
        </div>
      </div>
      {exam && (
        <section className="rounded-3xl bg-white p-4 text-center shadow">
          <p className="font-ui font-bold">أكمل من: {exam.item.s.name} — الآية {exam.item.ayahNo}</p>
          <p className="mt-2 text-xl">{exam.show ? exam.item.text : `${exam.item.text.split(' ').slice(0, 3).join(' ')}…`}</p>
          <button onClick={() => setExam({ ...exam, show: true })} className="mt-2 rounded-full bg-teal-700 px-4 py-1 font-ui font-bold text-white">أظهر الآية</button>
        </section>
      )}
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
