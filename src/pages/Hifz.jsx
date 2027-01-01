import { useMemo, useRef, useState } from 'react';
import { BAQARAH_AYAHS } from '../data/baqarah';
import { RECITER_OPTIONS, playAyah, reciterName } from '../lib/ayahAudio';

// «حفظ القرآن — ورد اليوم» — approved 2027-01-01, original design/content
// inspired by the daily-wird idea only (nothing copied from Sanad).
// Daily small portion, read/listen, voice recite revealing words with
// 3 hints, surprise quiz, progress on device.
// Audio: REAL recitation, Sheikh Mahmoud Khalil Al-Husary via EveryAyah
// (waqf, free app only, reciter named). No synthesised speech.
// Voice recite uses browser speech recognition when available, with an
// honest manual/typed fallback.

const SURAHS = [
  { name: 'البقرة', num: 2, ayahs: BAQARAH_AYAHS },
  { name: 'الإخلاص', num: 112, ayahs: ['قُلْ هُوَ ٱللَّهُ أَحَدٌ', 'ٱللَّهُ ٱلصَّمَدُ', 'لَمْ يَلِدْ وَلَمْ يُولَدْ', 'وَلَمْ يَكُن لَّهُۥ كُفُوًا أَحَدٌ'] },
  { name: 'الفلق', num: 113, ayahs: ['قُلْ أَعُوذُ بِرَبِّ ٱلْفَلَقِ', 'مِن شَرِّ مَا خَلَقَ', 'وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ', 'وَمِن شَرِّ ٱلنَّفَّٰثَٰتِ فِى ٱلْعُقَدِ', 'وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ'] },
  { name: 'الناس', num: 114, ayahs: ['قُلْ أَعُوذُ بِرَبِّ ٱلنَّاسِ', 'مَلِكِ ٱلنَّاسِ', 'إِلَٰهِ ٱلنَّاسِ', 'مِن شَرِّ ٱلْوَسْوَاسِ ٱلْخَنَّاسِ', 'ٱلَّذِى يُوَسْوِسُ فِى صُدُورِ ٱلنَّاسِ', 'مِنَ ٱلْجِنَّةِ وَٱلنَّاسِ'] },
  { name: 'الكوثر', num: 108, ayahs: ['إِنَّآ أَعْطَيْنَٰكَ ٱلْكَوْثَرَ', 'فَصَلِّ لِرَبِّكَ وَٱنْحَرْ', 'إِنَّ شَانِئَكَ هُوَ ٱلْأَبْتَرُ'] },
  { name: 'العصر', num: 103, ayahs: ['وَٱلْعَصْرِ', 'إِنَّ ٱلْإِنسَٰنَ لَفِى خُسْرٍ', 'إِلَّا ٱلَّذِينَ ءَامَنُوا۟ وَعَمِلُوا۟ ٱلصَّٰلِحَٰتِ وَتَوَاصَوْا۟ بِٱلْحَقِّ وَتَوَاصَوْا۟ بِٱلصَّبْرِ'] },
];
const norm = (s) => s.replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^\u0621-\u064A ]/g, '').trim();
const ayahUrl = (n, a) => `https://everyayah.com/data/Husary_128kbps/${String(n).padStart(3, '0')}${String(a).padStart(3, '0')}.mp3`;
const loadDone = () => { try { return JSON.parse(localStorage.getItem('hifz-done') || '[]'); } catch { return []; } };

export default function Hifz() {
  const [si, setSi] = useState(0);
  const [start, setStart] = useState(0);
  const [portion, setPortion] = useState(2);
  const [tab, setTab] = useState('read');
  const [hints, setHints] = useState(3);
  const [revealed, setRevealed] = useState(0);
  const [done, setDone] = useState(loadDone);
  const [score, setScore] = useState(0);
  const [msg, setMsg] = useState('');
  const [typed, setTyped] = useState('');
  const [quizSeed, setQuizSeed] = useState(0);
  const [reciter, setReciter] = useState(() => localStorage.getItem('tajweed-reciter') || 'husary');
  const audio = useRef(null);

  const surah = SURAHS[si];
  const ayahs = surah.ayahs.slice(start, start + portion);
  const words = ayahs.join(' ').split(/\s+/);
  const total = SURAHS.reduce((n, s) => n + s.ayahs.length, 0);
  const pct = Math.round((done.length / total) * 100);

  const reset = () => { setHints(3); setRevealed(0); setMsg(''); setTyped(''); };

  const play = (repeat = 1) => {
    let idx = 0; let left = repeat;
    const step = () => {
      if (idx >= ayahs.length) { left -= 1; if (left > 0) { idx = 0; step(); } return; }
      const ok = playAyah(audio.current, reciter, surah.num, start + idx + 1, { onEnded: step, onError: () => setMsg('تعذّر التشغيل — تحقق من الاتصال') });
      if (!ok) setMsg('لا توقيت آية لهذا القارئ في هذه السورة بعد — جرّب الحصري');
      idx += 1;
    };
    step();
  };
  const playOne = (num, a) => {
    const ok = playAyah(audio.current, reciter, num, a, { onError: () => setMsg('تعذّر التشغيل — تحقق من الاتصال') });
    if (!ok) setMsg('لا توقيت آية لهذا القارئ في هذه السورة بعد — جرّب الحصري');
  };

  const markDone = () => {
    const next = [...done];
    ayahs.forEach((_, i) => { const k = `${surah.num}:${start + i + 1}`; if (!next.includes(k)) next.push(k); });
    setDone(next);
    try { localStorage.setItem('hifz-done', JSON.stringify(next)); } catch { /* ignore */ }
    setScore((s) => s + 10);
    setMsg('أحسنت ✅ حُفظ الورد في تقدمك على هذا الجهاز');
    if (start + portion < surah.ayahs.length) setStart(start + portion);
    setHints(3); setRevealed(0); setTab('read');
  };

  const revealFromHeard = (heardText) => {
    const heard = norm(heardText).split(' ');
    const target = words.map(norm);
    let n = revealed;
    while (n < target.length && heard.includes(target[n])) n += 1;
    setRevealed(n);
    setMsg(n >= target.length ? 'ما شاء الله، أكملت الورد ✅' : `ظهرت ${n} من ${target.length} كلمة`);
  };

  const listenVoice = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setMsg('التعرّف الصوتي غير متاح في هذا المتصفح — استخدم إظهار الكلمة أو اكتب ما حفظته.'); return; }
    const r = new SR();
    r.lang = 'ar-SA'; r.interimResults = true;
    setMsg('🎙️ أستمع إليك… سمّع الورد');
    r.onresult = (e) => revealFromHeard([...e.results].map((x) => x[0].transcript).join(' '));
    r.onerror = () => setMsg('تعذّر التسميع الصوتي — جرّب الإظهار اليدوي أو الكتابة');
    r.start();
  };

  const quiz = useMemo(() => {
    const s = SURAHS[Math.floor(Math.random() * SURAHS.length)];
    const i = Math.floor(Math.random() * s.ayahs.length);
    const q = { s, a: s.ayahs[i], i };
    const ws = q.a.split(/\s+/);
    const idx = Math.floor(Math.random() * ws.length);
    const others = [...new Set(s.ayahs.flatMap((a) => a.split(/\s+/)))].filter((w) => norm(w) !== norm(ws[idx]));
    const opts = [ws[idx], ...[...others].sort(() => Math.random() - 0.5).slice(0, 3)].sort(() => Math.random() - 0.5);
    return { ...q, ws, idx, opts };
  }, [quizSeed]); // eslint-disable-line

  const btn = (on) => ({ borderRadius: 12, padding: '10px 16px', fontWeight: 700, cursor: 'pointer', border: '1px solid #e3d9bd', background: on ? '#0b5d4f' : '#fff', color: on ? '#fff' : '#12312b' });
  const gold = { ...btn(false), background: '#c9a227', color: '#231a00', borderColor: '#c9a227' };
  const card = { background: '#fff', border: '1px solid #e3d9bd', borderRadius: 18, padding: 18, marginTop: 14 };
  const ayahStyle = { fontFamily: "'Amiri Quran','Traditional Arabic',serif", fontSize: 42, lineHeight: 2, textAlign: 'center', color: '#0b3d34' };
  const bar = (p) => (
    <div style={{ height: 14, background: '#eee5cc', borderRadius: 99, overflow: 'hidden' }}>
      <div style={{ height: '100%', width: `${p}%`, background: '#0b5d4f' }} />
    </div>
  );

  return (
    <div dir="rtl" style={{ maxWidth: 980, margin: 'auto', padding: 16, paddingBottom: 90 }}>
      <audio ref={audio} />
      <h1 style={{ color: '#0b5d4f' }}>🌿 حفظ القرآن — ورد اليوم</h1>
      <p>ورد صغير كل يوم: اقرأ واسمع تلاوة حقيقية، ثم سمّع بصوتك فتظهر الكلمات، مع تلميحات واختبار مفاجئ. القراء: الحصري وقراء سودانيون 🇸🇩.</p>

      <div style={card}>
        <label style={{ fontWeight: 700 }}>ابدأ من </label>
        <select value={si} onChange={(e) => { setSi(+e.target.value); setStart(0); reset(); }} style={{ padding: 10, borderRadius: 12, border: '2px solid #e3d9bd' }}>
          {SURAHS.map((s, i) => <option key={s.num} value={i}>سورة {s.name}</option>)}
        </select>{' '}
        <label style={{ fontWeight: 700 }}>من الآية </label>
        <select value={start} onChange={(e) => { setStart(+e.target.value); reset(); }} style={{ padding: 10, borderRadius: 12, border: '2px solid #e3d9bd' }}>
          {surah.ayahs.map((_, i) => <option key={i} value={i}>{i + 1}</option>)}
        </select>{' '}
        <label style={{ fontWeight: 700 }}>آيات الورد </label>
        <select value={portion} onChange={(e) => { setPortion(+e.target.value); reset(); }} style={{ padding: 10, borderRadius: 12, border: '2px solid #e3d9bd' }}>
          {[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>{' '}
        <label style={{ fontWeight: 700 }}>القارئ </label>
        <select value={reciter} onChange={(e) => { setReciter(e.target.value); localStorage.setItem('tajweed-reciter', e.target.value); }} style={{ padding: 10, borderRadius: 12, border: '2px solid #e3d9bd' }}>
          {RECITER_OPTIONS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>{' '}
        <span style={{ background: '#faf3d7', color: '#6b5a1e', borderRadius: 999, padding: '4px 10px' }}>ورد اليوم: {new Date().toLocaleDateString('ar-EG')}</span>
        <div style={{ marginTop: 14 }}>{bar(pct)}</div>
        <p>أنجزت <b>{done.length}</b> آية من {total} ({pct}٪) · النقاط {score} ⭐</p>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
        {[['read', 'اقرأ واسمع'], ['recite', 'سمّع بصوتك'], ['quiz', 'اختبار مفاجئ'], ['progress', 'تقدمي']].map(([id, label]) => (
          <button key={id} style={btn(tab === id)} onClick={() => { setTab(id); setMsg(''); }}>{label}</button>
        ))}
      </div>
      {msg && <p style={{ fontWeight: 700 }}>{msg}</p>}

      {tab === 'read' && (
        <div style={card}>
          <span style={{ background: '#faf3d7', color: '#6b5a1e', borderRadius: 999, padding: '4px 10px' }}>سورة {surah.name} · الآيات {start + 1}–{start + ayahs.length}</span>
          <div style={ayahStyle}>{ayahs.map((a, i) => `${a} ﴿${start + i + 1}﴾`).join(' ')}</div>
          <p>اسمع بتلاوة الشيخ {reciterName(reciter)} (وقف، مجاناً)، وكرر حتى يثبت الورد.{surah.num === 2 ? <> نص البقرة العثماني من <a href="https://tanzil.net" target="_blank" rel="noreferrer">Tanzil Project</a>.</> : ''}</p>
          <button style={gold} onClick={() => play(1)}>▶ استمع — {reciterName(reciter)}</button>{' '}
          <button style={btn(false)} onClick={() => play(3)}>🔁 كرر ٣ مرات</button>{' '}
          <button style={btn(true)} onClick={() => setTab('recite')}>جاهز للتسميع</button>
        </div>
      )}

      {tab === 'recite' && (
        <div style={card}>
          <h2>سمّع بصوتك</h2>
          <p>الورد مخفي، وكل كلمة تقولها صح تظهر مكانها. معك {hints} تلميحات. التسميع الصوتي يستخدم تعرّف المتصفح إن توفر ويحتاج اتصالاً وإذن ميكروفون.</p>
          <div style={ayahStyle}>
            {words.map((w, i) => (
              <span key={i} style={i < revealed ? { color: '#0b5d4f' } : { color: 'transparent', background: '#e8e0c8', borderRadius: 8, padding: '0 6px' }}>{w} </span>
            ))}
          </div>
          <p>
            <button style={gold} onClick={listenVoice}>🎙️ ابدأ التسميع</button>{' '}
            <button style={btn(false)} onClick={() => { if (hints <= 0) { setMsg('انتهت التلميحات الثلاثة'); return; } setHints(hints - 1); setRevealed(Math.min(words.length, revealed + 1)); }}>💡 تلميح ({hints})</button>{' '}
            <button style={btn(false)} onClick={() => setRevealed(Math.min(words.length, revealed + 1))}>أظهر كلمة</button>{' '}
            <button style={btn(false)} onClick={() => setRevealed(words.length)}>أظهر الكل</button>
          </p>
          <p>
            <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="أو اكتب ما حفظته هنا" style={{ width: '65%', padding: 10, borderRadius: 12, border: '2px solid #e3d9bd', fontSize: 16 }} />{' '}
            <button style={btn(false)} onClick={() => revealFromHeard(typed)}>تحقق</button>
          </p>
          <button style={btn(true)} onClick={markDone}>أتممت الورد ✅</button>
        </div>
      )}

      {tab === 'quiz' && (
        <div style={card}>
          <h2>اختبار مفاجئ</h2>
          <p>ما الكلمة الناقصة؟ <span style={{ background: '#faf3d7', color: '#6b5a1e', borderRadius: 999, padding: '4px 10px' }}>سورة {quiz.s.name} {quiz.i + 1}</span></p>
          <div style={ayahStyle}>{quiz.ws.map((w, i) => (i === quiz.idx ? '◯' : w)).join(' ')}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 10, marginTop: 14 }}>
            {quiz.opts.map((o, i) => (
              <div key={i} onClick={() => { if (norm(o) === norm(quiz.ws[quiz.idx])) { setScore((s) => s + 5); setMsg('صحيح ✅'); } else setMsg('ليست هذه — حاول مرة أخرى'); }}
                style={{ background: '#faf7ee', border: '2px solid #e3d9bd', borderRadius: 14, padding: 16, textAlign: 'center', cursor: 'pointer', fontSize: 28, fontFamily: "'Amiri Quran',serif" }}>{o}</div>
            ))}
          </div>
          <p>
            <button style={btn(false)} onClick={() => { setQuizSeed((s) => s + 1); setMsg(''); }}>سؤال آخر</button>{' '}
            <button style={gold} onClick={() => playOne(quiz.s.num, quiz.i + 1)}>▶ اسمع الآية — {reciterName(reciter)}</button>
          </p>
        </div>
      )}

      {tab === 'progress' && (
        <div style={card}>
          <h2>تقدمي</h2>
          {SURAHS.map((s) => {
            const d = s.ayahs.filter((_, i) => done.includes(`${s.num}:${i + 1}`)).length;
            return (
              <div key={s.num}>
                <p><b>سورة {s.name}</b> — {d} من {s.ayahs.length} آية</p>
                {bar((d / s.ayahs.length) * 100)}
              </div>
            );
          })}
          <p style={{ color: '#666' }}>التقدم محفوظ على هذا الجهاز.</p>
          <button style={btn(false)} onClick={() => { setDone([]); try { localStorage.removeItem('hifz-done'); } catch { /* ignore */ } }}>تصفير التقدم</button>
        </div>
      )}
    </div>
  );
}
