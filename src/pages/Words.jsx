import { useEffect, useMemo, useRef, useState } from 'react';
import { SURAH_META } from '../data/surahs';
import { loadSurah } from '../lib/quran';
import { RECITER_OPTIONS, playAyah as playReciterAyah, reciterName } from '../lib/ayahAudio';

// «الكلمات القرآنية» — approved preview 2026-12-31, original content.
// Cards from Al-Fatiha and Al-Baqarah words, adjustable size, coloured diacritics,
// match / complete / listen activities, teacher custom words.
// Audio: REAL recitation of the ayah containing the word, Sheikh Mahmoud
// Khalil Al-Husary via EveryAyah (waqf, free app only, reciter named).
// No synthesised speech. Teacher words have no audio and say so honestly.

const BASE = [
  { w: 'ٱلْحَمْدُ', m: 'الثناء والشكر لله', s: 'الفاتحة ٢', ayah: 2, surah: 1 },
  { w: 'رَبِّ', m: 'المالك المربّي المدبّر', s: 'الفاتحة ٢', ayah: 2, surah: 1 },
  { w: 'ٱلْعَٰلَمِينَ', m: 'جميع الخلق', s: 'الفاتحة ٢', ayah: 2, surah: 1 },
  { w: 'مَٰلِكِ', m: 'صاحب المُلك والحكم', s: 'الفاتحة ٤', ayah: 4, surah: 1 },
  { w: 'يَوْمِ', m: 'يوم القيامة', s: 'الفاتحة ٤', ayah: 4, surah: 1 },
  { w: 'ٱلدِّينِ', m: 'الجزاء والحساب', s: 'الفاتحة ٤', ayah: 4, surah: 1 },
  { w: 'نَعْبُدُ', m: 'نخصّك بالعبادة', s: 'الفاتحة ٥', ayah: 5, surah: 1 },
  { w: 'نَسْتَعِينُ', m: 'نطلب العون منك', s: 'الفاتحة ٥', ayah: 5, surah: 1 },
  { w: 'ٱهْدِنَا', m: 'دلّنا ووفّقنا', s: 'الفاتحة ٦', ayah: 6, surah: 1 },
  { w: 'ٱلصِّرَٰطَ', m: 'الطريق الواضح', s: 'الفاتحة ٦', ayah: 6, surah: 1 },
  { w: 'ٱلْمُسْتَقِيمَ', m: 'المعتدل الذي لا عوج فيه', s: 'الفاتحة ٦', ayah: 6, surah: 1 },
  { w: 'ٱلضَّآلِّينَ', m: 'التائهين عن الحق', s: 'الفاتحة ٧', ayah: 7, surah: 1 },
];

const BAQARAH = [
  { w: 'ٱلْكِتَٰبُ', m: 'القرآن الكريم', s: 'البقرة ٢', ayah: 2, surah: 2 },
  { w: 'رَيْبَ', m: 'شكّ', s: 'البقرة ٢', ayah: 2, surah: 2 },
  { w: 'هُدًى', m: 'هداية وإرشاد', s: 'البقرة ٢', ayah: 2, surah: 2 },
  { w: 'ٱلْمُتَّقِينَ', m: 'الذين يخافون الله ويطيعونه', s: 'البقرة ٢', ayah: 2, surah: 2 },
  { w: 'بِٱلْغَيْبِ', m: 'بما غاب عن الحواس', s: 'البقرة ٣', ayah: 3, surah: 2 },
  { w: 'يُنفِقُونَ', m: 'يتصدقون من مالهم', s: 'البقرة ٣', ayah: 3, surah: 2 },
  { w: 'ٱلْمُفْلِحُونَ', m: 'الفائزون بالخير', s: 'البقرة ٥', ayah: 5, surah: 2 },
  { w: 'ٱلْقَيُّومُ', m: 'القائم بنفسه القائم على خلقه', s: 'البقرة ٢٥٥', ayah: 255, surah: 2 },
  { w: 'سِنَةٌ', m: 'نعاس خفيف', s: 'البقرة ٢٥٥', ayah: 255, surah: 2 },
  { w: 'كُرْسِيُّهُ', m: 'موضع قدمي الرحمن، وقيل علمه وملكه', s: 'البقرة ٢٥٥', ayah: 255, surah: 2 },
  { w: 'يَؤُودُهُۥ', m: 'يثقله ويتعبه', s: 'البقرة ٢٥٥', ayah: 255, surah: 2 },
  { w: 'وُسْعَهَا', m: 'طاقتها وقدرتها', s: 'البقرة ٢٨٦', ayah: 286, surah: 2 },
];
const ALL_CARDS = [...BASE, ...BAQARAH].map((c) => ({ ...c, curated: true }));
// For the other 112 surahs, cards are generated from the surah text
// itself (Tanzil Uthmani verbatim): up to 24 distinct words spread
// across the surah, each with its ayah source. No meanings are
// invented for them; match then asks for the word's source.
function generatedCards(meta, ayahs) {
  const seen = new Set(); const out = [];
  const step = Math.max(1, Math.floor(ayahs.length / 24));
  for (let ai = 0; ai < ayahs.length && out.length < 24; ai += step) {
    for (const w of ayahs[ai].split(/\s+/)) {
      const clean = w.replace(/[\u064B-\u0652\u0670\u0640]/g, '');
      if (clean.length < 3 || seen.has(clean)) continue;
      seen.add(clean);
      out.push({ w, m: `${meta.name} ${ai + 1}`, s: `${meta.name} ${ai + 1}`, ayah: ai + 1, surah: meta.n, curated: false });
      break;
    }
  }
  return out;
}
const DIAC = /[\u064B-\u0652\u0670]/;
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const sample = (a, n) => [...a].sort(() => Math.random() - 0.5).slice(0, n);
const ayahUrl = (surah, ayah) => `https://everyayah.com/data/Husary_128kbps/${String(surah).padStart(3, '0')}${String(ayah).padStart(3, '0')}.mp3`;

function Paint({ w, on }) {
  if (!on) return <>{w}</>;
  return <>{[...w].map((c, i) => (
    <span key={i} style={c === '\u0651' ? { color: '#d97706', fontWeight: 700 } : DIAC.test(c) ? { color: '#c0392b', fontWeight: 700 } : undefined}>{c}</span>
  ))}</>;
}

export default function Words() {
  const [filter, setFilter] = useState('all'); // 'all' | surah number 1..114
  const [customCards, setCustomCards] = useState([]);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [genCards, setGenCards] = useState([]);
  useEffect(() => {
    if (filter === 'all' || filter === 1 || filter === 2) { setGenCards([]); return undefined; }
    let live = true;
    loadSurah(filter).then((d) => { if (live) setGenCards(generatedCards(SURAH_META[filter - 1], d.ayahs)); }).catch(() => {});
    return () => { live = false; };
  }, [filter]);
  const deck = useMemo(() => {
    const base = filter === 'all' ? [...customCards, ...ALL_CARDS]
      : (filter === 1 || filter === 2) ? ALL_CARDS.filter((c) => c.surah === filter)
      : genCards.length ? genCards : ALL_CARDS;
    return shuffleSeed ? sample(base, base.length) : base;
  }, [filter, customCards, shuffleSeed, genCards]);
  const [tab, setTab] = useState('cards');
  const [size, setSize] = useState(56);
  const [diacOn, setDiacOn] = useState(true);
  const [score, setScore] = useState(0);
  const [custom, setCustom] = useState(() => { try { return localStorage.getItem('words-custom') || ''; } catch { return ''; } });
  const [msg, setMsg] = useState('');
  const [seed, setSeed] = useState(0);
  const [reciter, setReciter] = useState(() => localStorage.getItem('tajweed-reciter') || 'husary');
  const audio = useRef(null);

  const playAyah = (card) => {
    if (!card.ayah) { setMsg('كلمات المعلم بلا صوت — الصوت عندنا تلاوة حقيقية فقط'); return; }
    playReciterAyah(audio.current, reciter, card.surah || 1, card.ayah, { onError: () => setMsg('تعذّر التشغيل — تحقق من الاتصال') })
      .then((ok) => { if (!ok) setMsg('لا توقيت آية لهذا القارئ في هذه السورة بعد — جرّب الحصري'); });
  };

  // Activity questions, regenerated on seed / deck change.
  const matchQ = useMemo(() => {
    const ans = pick(deck);
    return { ans, opts: sample([ans, ...sample(deck.filter((c) => c !== ans), 3)], 4) };
  }, [deck, seed]); // eslint-disable-line
  const compQ = useMemo(() => {
    const pool = deck.filter((x) => [...x.w.replace(/[\u064B-\u0652\u0670]/g, '')].length > 2);
    const card = pick(pool.length ? pool : deck);
    const chars = [...card.w];
    const idxs = chars.map((ch, i) => (DIAC.test(ch) ? -1 : i)).filter((i) => i > 0);
    const idx = pick(idxs.length ? idxs : [1]);
    const letters = 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي'.split('').filter((x) => x !== chars[idx]);
    return { card, shown: chars.map((ch, i) => (i === idx ? 'ـ◯ـ' : ch)).join(''), ans: chars[idx], opts: sample([chars[idx], ...sample(letters, 3)], 4) };
  }, [deck, seed]); // eslint-disable-line
  const listenQ = useMemo(() => {
    const withAudio = deck.filter((c) => c.ayah);
    const ans = pick(withAudio.length ? withAudio : deck);
    // Distractors must not be in the same ayah, or they'd also be heard.
    const others = deck.filter((c) => c !== ans && !(c.surah === ans.surah && c.ayah === ans.ayah));
    return { ans, opts: sample([ans, ...sample(others, 3)], 4) };
  }, [deck, seed]); // eslint-disable-line

  const [picked, setPicked] = useState({});
  const answer = (kind, ok) => {
    if (ok && !picked[kind]) { setScore((s) => s + 1); setPicked((p) => ({ ...p, [kind]: true })); }
    setMsg(ok ? 'أحسنت ✅' : 'حاول مرة أخرى');
  };
  const next = () => { setSeed((s) => s + 1); setPicked({}); setMsg(''); };

  const addCustom = () => {
    const words = custom.split(/[،,\n]+/).map((s) => s.trim()).filter(Boolean);
    if (!words.length) { setMsg('اكتب كلمة واحدة على الأقل'); return; }
    try { localStorage.setItem('words-custom', custom); } catch { /* ignore */ }
    setCustomCards(words.map((w) => ({ w, m: 'كلمة المعلم', s: 'من المعلم' }))); setFilter('all');
    setMsg(`أُضيفت ${words.length} كلمة إلى البطاقات والأنشطة ✅ (بلا صوت)`);
    next();
  };

  const btn = (on) => ({ borderRadius: 12, padding: '10px 16px', fontWeight: 700, cursor: 'pointer', border: '1px solid #e3d9bd', background: on ? '#0b5d4f' : '#fff', color: on ? '#fff' : '#12312b' });
  const opt = { background: '#faf7ee', border: '2px solid #e3d9bd', borderRadius: 14, padding: 16, textAlign: 'center', cursor: 'pointer' };

  return (
    <div dir="rtl" style={{ maxWidth: 980, margin: 'auto', padding: 16, paddingBottom: 90 }}>
      <audio ref={audio} />
      <h1 style={{ color: '#0b5d4f' }}>🔑 الكلمات القرآنية</h1>
      <p>بطاقات كلمات كبيرة · تلوين الحركات · مصدر كل كلمة من آيتها · الصوت تلاوة حقيقية للآية كاملة — الحصري أو قراء سودانيون 🇸🇩</p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', background: '#fff', border: '1px solid #e3d9bd', borderRadius: 16, padding: 14, marginBottom: 14 }}>
        <label style={{ fontWeight: 700 }}>حجم الكلمة</label>
        <input type="range" min="34" max="96" value={size} onChange={(e) => setSize(+e.target.value)} style={{ flex: 1, minWidth: 140, accentColor: '#0b5d4f' }} />
        <span>{size}</span>
        <button style={btn(false)} onClick={() => setDiacOn(!diacOn)}>تلوين الحركات: {diacOn ? 'يعمل' : 'متوقف'}</button>
        <button style={btn(false)} onClick={() => setShuffleSeed((s) => s + 1)}>خلط البطاقات</button>
        <label style={{ fontWeight: 700 }}>القارئ</label>
        <select value={reciter} onChange={(e) => { setReciter(e.target.value); localStorage.setItem('tajweed-reciter', e.target.value); }} style={{ padding: 10, borderRadius: 12, border: '2px solid #e3d9bd' }}>
          {RECITER_OPTIONS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <b style={{ color: '#0b5d4f' }}>النقاط: {score} ⭐</b>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14, alignItems: 'center' }}>
        <label style={{ fontWeight: 700 }}>السورة</label>
        <select value={filter} onChange={(e) => { setFilter(e.target.value === 'all' ? 'all' : +e.target.value); setMsg(''); next(); }}
          style={{ padding: 10, borderRadius: 12, border: '2px solid #e3d9bd' }}>
          <option value="all">كل الكلمات (الفاتحة والبقرة بمعانيها)</option>
          {SURAH_META.map((s) => <option key={s.n} value={s.n}>{s.n}. سورة {s.name}</option>)}
        </select>
        {filter !== 'all' && filter !== 1 && filter !== 2 && <span>بطاقات مختارة من نص السورة بمصدر كل كلمة، بلا معانٍ مخترعة</span>}
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        {[['cards', 'البطاقات'], ['match', 'طابِق'], ['complete', 'أكمِل'], ['listen', 'استمع واختر'], ['teacher', 'كلمات المعلم']].map(([id, label]) => (
          <button key={id} style={btn(tab === id)} onClick={() => { setTab(id); setMsg(''); }}>{label}</button>
        ))}
      </div>
      {msg && <p style={{ fontWeight: 700 }}>{msg}</p>}

      {tab === 'cards' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(210px,1fr))', gap: 14 }}>
            {deck.map((c, i) => (
              <div key={i} onClick={() => playAyah(c)} style={{ background: '#fff', border: '2px solid #e3d9bd', borderRadius: 20, padding: '20px 12px', textAlign: 'center', cursor: 'pointer' }}>
                <div style={{ fontFamily: "'Amiri Quran','Traditional Arabic',serif", fontSize: size, lineHeight: 1.5, color: '#0b3d34' }}><Paint w={c.w} on={diacOn} /></div>
                <div style={{ color: '#555', marginTop: 8 }}>{c.m}</div>
                <span style={{ marginTop: 10, color: '#6b5a1e', fontSize: 14, background: '#faf3d7', borderRadius: 999, padding: '4px 10px', display: 'inline-block' }}>📖 {c.s}{c.ayah ? ` · 🔊 الآية بصوت ${reciterName(reciter)}` : ''}</span>
              </div>
            ))}
          </div>
          <p>اضغط أي بطاقة لسماع آيتها بتلاوة الشيخ {reciterName(reciter)} (وقف، مجاناً). كلمات المعلم بلا صوت.</p>
        </>
      )}

      {tab === 'match' && (
        <div style={{ background: '#fff', border: '1px solid #e3d9bd', borderRadius: 18, padding: 18 }}>
          <h2>{matchQ.ans.curated ? 'طابِق الكلمة بمعناها' : 'طابِق الكلمة بمصدرها'}</h2>
          <div style={{ textAlign: 'center', fontFamily: "'Amiri Quran',serif", fontSize: size }}><Paint w={matchQ.ans.w} on={diacOn} /></div>
          <div style={{ textAlign: 'center' }}>📖 {matchQ.ans.s}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 10, marginTop: 14 }}>
            {matchQ.opts.map((o, i) => <div key={i} style={opt} onClick={() => answer('match', o === matchQ.ans)}>{o.m}</div>)}
          </div>
          <p><button style={btn(true)} onClick={next}>التالي</button></p>
        </div>
      )}

      {tab === 'complete' && (
        <div style={{ background: '#fff', border: '1px solid #e3d9bd', borderRadius: 18, padding: 18 }}>
          <h2>أكمِل الكلمة: ما الحرف الناقص؟</h2>
          <div style={{ textAlign: 'center', fontFamily: "'Amiri Quran',serif", fontSize: size }}><Paint w={compQ.shown} on={diacOn} /></div>
          <div style={{ textAlign: 'center' }}>📖 {compQ.card.s} · {compQ.card.m}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(120px,1fr))', gap: 10, marginTop: 14 }}>
            {compQ.opts.map((o, i) => <div key={i} style={{ ...opt, fontSize: 40, fontFamily: "'Amiri Quran',serif" }} onClick={() => { answer('complete', o === compQ.ans); if (o === compQ.ans) playAyah(compQ.card); }}>{o}</div>)}
          </div>
          <p><button style={btn(true)} onClick={next}>التالي</button></p>
        </div>
      )}

      {tab === 'listen' && (
        <div style={{ background: '#fff', border: '1px solid #e3d9bd', borderRadius: 18, padding: 18 }}>
          <h2>استمع للآية ثم اختر الكلمة التي سمعتها فيها</h2>
          <button style={{ ...btn(true), background: '#c9a227', color: '#231a00' }} onClick={() => playAyah(listenQ.ans)}>▶ استمع — {reciterName(reciter)}</button>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 10, marginTop: 14 }}>
            {listenQ.opts.map((o, i) => (
              <div key={i} style={{ ...opt, fontSize: Math.max(34, size - 14), fontFamily: "'Amiri Quran',serif" }} onClick={() => answer('listen', o === listenQ.ans)}><Paint w={o.w} on={diacOn} /></div>
            ))}
          </div>
          <p><button style={btn(true)} onClick={next}>التالي</button></p>
        </div>
      )}

      {tab === 'teacher' && (
        <div style={{ background: '#fff', border: '1px solid #e3d9bd', borderRadius: 18, padding: 18 }}>
          <h2>كلمات المعلم</h2>
          <p>اكتب كلماتك بالتشكيل مفصولة بفاصلة أو سطر جديد، وستدخل البطاقات والأنشطة فوراً وتُحفظ على الجهاز. بلا صوت، لأن الصوت عندنا تلاوة حقيقية فقط.</p>
          <textarea value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="ٱلرَّحْمَٰنِ، ٱلرَّحِيمِ، ٱهْدِنَا" style={{ width: '100%', minHeight: 80, border: '2px solid #e3d9bd', borderRadius: 12, padding: 12, fontSize: 18 }} />
          <p>
            <button style={btn(true)} onClick={addCustom}>أضف إلى البطاقات والأنشطة</button>{' '}
            <button style={btn(false)} onClick={() => { setCustomCards([]); setFilter('all'); setMsg('رجعنا للكلمات الأصلية'); next(); }}>إعادة الكلمات الأصلية</button>
          </p>
        </div>
      )}
    </div>
  );
}
