import { useEffect, useRef, useState } from 'react';

// «استماع هادئ» — Asl Al-Tilawa-inspired, original implementation.
// Audio: mp3quran.net public surah streams + Qurango radio, verified
// 2026-12-27 (HTTP 206/200 audio/mpeg). Reciters named; free app only.
// Haflat/ibtihalat: no documented waqf source verified yet -> «قريباً».

const pad3 = (n) => String(n).padStart(3, '0');
// Sudanese mushafs (waqf, free app only, reciters named): three archive.org
// full recordings + Alzain and Noreen (al-Duri) via mp3quran.net streams.
const SUDANESE_MUSHAFS = [
  { id: 'hajali', name: 'محمد عثمان حاج علي 🇸🇩', url: (s, names) => `https://archive.org/download/z250926_1526xxxs/${encodeURIComponent(`${pad3(s)} - ${names[s - 1]}.mp3`)}` },
  { id: 'taher', name: 'أحمد محمد طاهر 🇸🇩', url: (s) => `https://archive.org/download/z_201904zzzzzzzzzzzzzzz15/${pad3(s)}.mp3` },
  { id: 'halim', name: 'عبد الحليم حسين 🇸🇩', url: (s) => `https://archive.org/download/Abdualhaleem-Hussain/${pad3(s)}.mp3` },
  { id: 'alzain', name: 'الزين محمد أحمد 🇸🇩', base: 'https://server9.mp3quran.net/alzain' },
  { id: 'nourin', name: 'نورين محمد صديق 🇸🇩 (الدوري)', base: 'https://server16.mp3quran.net/nourin_siddig/Rewayat-Aldori-A-n-Abi-Amr' },
];
const RECITERS = [
  { id: 'minsh', name: 'محمد صديق المنشاوي', base: 'https://server10.mp3quran.net/minsh' },
  { id: 'husr', name: 'محمود خليل الحصري', base: 'https://server13.mp3quran.net/husr' },
  { id: 'basit', name: 'عبد الباسط عبد الصمد', base: 'https://server7.mp3quran.net/basit' },
  { id: 'afs', name: 'مشاري راشد العفاسي', base: 'https://server8.mp3quran.net/afs' },
  { id: 'yasser', name: 'ياسر الدوسري', base: 'https://server11.mp3quran.net/yasser' },
];
const SURAHS = ['الفاتحة','البقرة','آل عمران','النساء','المائدة','الأنعام','الأعراف','الأنفال','التوبة','يونس','هود','يوسف','الرعد','إبراهيم','الحجر','النحل','الإسراء','الكهف','مريم','طه','الأنبياء','الحج','المؤمنون','النور','الفرقان','الشعراء','النمل','القصص','العنكبوت','الروم','لقمان','السجدة','الأحزاب','سبأ','فاطر','يس','الصافات','ص','الزمر','غافر','فصلت','الشورى','الزخرف','الدخان','الجاثية','الأحقاف','محمد','الفتح','الحجرات','ق','الذاريات','الطور','النجم','القمر','الرحمن','الواقعة','الحديد','المجادلة','الحشر','الممتحنة','الصف','الجمعة','المنافقون','التغابن','الطلاق','التحريم','الملك','القلم','الحاقة','المعارج','نوح','الجن','المزمل','المدثر','القيامة','الإنسان','المرسلات','النبأ','النازعات','عبس','التكوير','الانفطار','المطففين','الانشقاق','البروج','الطارق','الأعلى','الغاشية','الفجر','البلد','الشمس','الليل','الضحى','الشرح','التين','العلق','القدر','البينة','الزلزلة','العاديات','القارعة','التكاثر','العصر','الهمزة','الفيل','قريش','الماعون','الكوثر','الكافرون','النصر','المسد','الإخلاص','الفلق','الناس'];
const RADIO = 'https://qurango.net/radio/tarateel';
const pad = pad3;
const surahUrl = (r, s) => (r.url ? r.url(s, SURAHS) : `${r.base}/${pad(s)}.mp3`);

export default function Listen() {
  const audio = useRef(null);
  const [reciter, setReciter] = useState(RECITERS[0]);
  const [surah, setSurah] = useState(18);
  const [playing, setPlaying] = useState(false);
  const [src, setSrc] = useState('');
  const [title, setTitle] = useState('');
  const [repeat, setRepeat] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [sleep, setSleep] = useState(0);
  const [dock, setDock] = useState(false);
  const [favs, setFavs] = useState(() => JSON.parse(localStorage.getItem('tajweed-favs') || '[]'));
  const [cached, setCached] = useState({});
  const [msg, setMsg] = useState('');

  useEffect(() => { localStorage.setItem('tajweed-favs', JSON.stringify(favs)); }, [favs]);
  useEffect(() => {
    if (!sleep) return undefined;
    const t = setTimeout(() => { audio.current?.pause(); setPlaying(false); setMsg('توقف بمؤقّت النوم'); }, sleep * 60000);
    return () => clearTimeout(t);
  }, [sleep, playing]);

  const play = (url, name) => {
    setSrc(url); setTitle(name);
    requestAnimationFrame(() => { audio.current.playbackRate = speed; audio.current.play().then(() => setPlaying(true)).catch(() => setMsg('تعذّر التشغيل — تحقق من الاتصال')); });
  };
  const playSurah = (r = reciter, s = surah) => play(surahUrl(r, s), `سورة ${SURAHS[s - 1]} · ${r.name}`);
  const toggle = () => {
    if (!src) { playSurah(); return; }
    if (playing) { audio.current.pause(); setPlaying(false); }
    else audio.current.play().then(() => setPlaying(true));
  };
  const download = async () => {
    const url = surahUrl(reciter, surah);
    try {
      const cache = await caches.open('tajweed-audio');
      await cache.add(url);
      const res = await cache.match(url);
      const blob = await res.blob();
      setCached({ ...cached, [url]: (blob.size / 1048576).toFixed(1) });
      setMsg(`نُزّلت سورة ${SURAHS[surah - 1]} (${(blob.size / 1048576).toFixed(1)} MB) — تعمل دون اتصال`);
    } catch { setMsg('تعذّر التنزيل الآن'); }
  };
  const favKey = `${reciter.id}:${surah}`;
  const isFav = favs.includes(favKey);

  if (dock) return (
    <div className="fixed inset-0 z-50 grid place-items-center text-center" style={{ background: '#0b4f4a', color: '#fff' }}>
      <audio ref={audio} src={src} loop={repeat} onEnded={() => setPlaying(false)} />
      <div>
        <div style={{ fontSize: 15, opacity: .8 }}>وضع Dock · استماع هادئ</div>
        <div style={{ fontSize: 40, fontWeight: 800, margin: '10px 0' }}>{title || `سورة ${SURAHS[surah - 1]}`}</div>
        <button onClick={toggle} aria-label="تشغيل أو إيقاف" style={{ width: 84, height: 84, borderRadius: '50%', background: '#e88b2e', color: '#fff', fontSize: 32 }}>{playing ? '⏸' : '▶'}</button>
        <div><button onClick={() => setDock(false)} style={{ marginTop: 18, background: 'rgba(255,255,255,.16)', borderRadius: 999, padding: '8px 20px', color: '#fff' }}>خروج من Dock</button></div>
      </div>
    </div>
  );

  return (
    <main className="max-w-3xl mx-auto px-4 pb-28 pt-4" dir="rtl">
      <audio ref={audio} src={src} loop={repeat} onEnded={() => { if (!repeat) setPlaying(false); }} />
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold">مفاتيح التجويد</h1>
        <span className="badge" style={{ background: '#0b4f4a', color: '#fff', borderRadius: 999, padding: '4px 12px', fontSize: 12, fontWeight: 700 }}>استماع هادئ</span>
      </div>

      <section style={{ background: '#0b4f4a', color: '#fff', borderRadius: 28, padding: 16, margin: '14px 0' }}>
        <div style={{ fontSize: 13, opacity: .85 }}>الآن يُتلى · مصحف مرتل</div>
        <div style={{ fontSize: 21, fontWeight: 800, margin: '4px 0' }}>الشيخ {reciter.name}</div>
        <div style={{ fontSize: 13, opacity: .9 }}>{title || `سورة ${SURAHS[surah - 1]}`}</div>
        <div className="flex gap-2 items-center" style={{ marginTop: 12, flexWrap: 'wrap' }}>
          <button onClick={toggle} aria-label="تشغيل أو إيقاف" style={{ width: 52, height: 52, borderRadius: '50%', background: '#e88b2e', color: '#fff', fontSize: 20 }}>{playing ? '⏸' : '▶'}</button>
          <button onClick={() => setRepeat(!repeat)} style={{ background: repeat ? '#e88b2e' : 'rgba(255,255,255,.16)', borderRadius: 999, padding: '6px 12px', fontSize: 12, color: '#fff' }}>تكرار{repeat ? ' ✓' : ''}</button>
          {[0.75, 1, 1.25, 1.5].map((s) => (
            <button key={s} onClick={() => { setSpeed(s); if (audio.current) audio.current.playbackRate = s; }}
              style={{ background: speed === s ? '#e88b2e' : 'rgba(255,255,255,.16)', borderRadius: 999, padding: '6px 10px', fontSize: 12, color: '#fff' }}>{s}×</button>
          ))}
          <select value={sleep} onChange={(e) => setSleep(+e.target.value)} aria-label="مؤقّت النوم"
            style={{ background: 'rgba(255,255,255,.16)', borderRadius: 999, padding: '6px 10px', fontSize: 12, color: '#fff' }}>
            <option value={0}>مؤقّت نوم</option><option value={15}>١٥ دقيقة</option><option value={30}>٣٠ دقيقة</option><option value={60}>ساعة</option>
          </select>
          <button onClick={() => setFavs(isFav ? favs.filter((f) => f !== favKey) : [...favs, favKey])}
            style={{ background: isFav ? '#e88b2e' : 'rgba(255,255,255,.16)', borderRadius: 999, padding: '6px 12px', fontSize: 12, color: '#fff' }}>{isFav ? '★ في المفضلة' : '☆ مفضلة'}</button>
        </div>
        {msg && <div style={{ fontSize: 12, marginTop: 8 }}>{msg}</div>}
      </section>

      <h2 className="font-extrabold" style={{ margin: '8px 0' }}>المصاحف السودانية 🇸🇩</h2>
      <div className="flex gap-2" style={{ flexWrap: 'wrap', marginBottom: 10 }}>
        {SUDANESE_MUSHAFS.map((r) => (
          <button key={r.id} onClick={() => { setReciter(r); playSurah(r, surah); }}
            style={{ borderRadius: 999, padding: '7px 14px', fontSize: 13, fontWeight: 700, background: reciter.id === r.id ? '#0b4f4a' : '#fff', color: reciter.id === r.id ? '#fff' : '#1c2b2a', border: '1px solid #eadfc6' }}>{r.name}</button>
        ))}
      </div>
      <div className="flex gap-2" style={{ flexWrap: 'wrap', marginBottom: 10 }}>
        {RECITERS.map((r) => (
          <button key={r.id} onClick={() => { setReciter(r); playSurah(r, surah); }}
            style={{ borderRadius: 999, padding: '7px 14px', fontSize: 13, fontWeight: 700, background: reciter.id === r.id ? '#0b4f4a' : '#fff', color: reciter.id === r.id ? '#fff' : '#1c2b2a', border: '1px solid #eadfc6' }}>{r.name}</button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2" style={{ marginBottom: 12 }}>
        <button onClick={() => play(RADIO, 'إذاعة تراتيل — بث حي')} style={{ background: '#fff', border: '1px solid #eadfc6', borderRadius: 24, padding: 14, textAlign: 'right' }}>
          <b>📻 الإذاعة الحية</b><div style={{ color: '#6b7a76', fontSize: 12, marginTop: 4 }}>تراتيل — بث مباشر الآن · إذاعة القاهرة قريباً</div>
        </button>
        <button onClick={download} style={{ background: '#fff', border: '1px solid #eadfc6', borderRadius: 24, padding: 14, textAlign: 'right' }}>
          <b>⬇ تنزيل دون اتصال</b><div style={{ color: '#6b7a76', fontSize: 12, marginTop: 4 }}>سورة {SURAHS[surah - 1]} بصوت {reciter.name}{cached[surahUrl(reciter, surah)] ? ` · منزّلة ${cached[surahUrl(reciter, surah)]} MB` : ''}</div>
        </button>
        <div style={{ background: '#fff', border: '1px solid #eadfc6', borderRadius: 24, padding: 14 }}>
          <b>🎙 حفلات نادرة</b><div style={{ color: '#6b7a76', fontSize: 12, marginTop: 4 }}>مصطفى إسماعيل · البنا · عبد الباسط — قريباً بعد توثيق مصدر وقفي</div>
        </div>
        <div style={{ background: '#fff', border: '1px solid #eadfc6', borderRadius: 24, padding: 14 }}>
          <b>🌙 ابتهالات</b><div style={{ color: '#6b7a76', fontSize: 12, marginTop: 4 }}>النقشبندي · طوبار — قريباً بعد توثيق مصدر وقفي</div>
        </div>
      </div>

      <button onClick={() => setDock(true)} className="w-full flex items-center justify-between"
        style={{ background: '#fff', border: '1px solid #eadfc6', borderRadius: 999, padding: '10px 14px', marginBottom: 12 }}>
        <span style={{ fontSize: 13 }}><b>وضع Dock المائل</b> · شاشة هادية للاستماع</span>
        <span style={{ background: '#e88b2e', color: '#fff', borderRadius: 999, padding: '4px 12px', fontSize: 12, fontWeight: 800 }}>فعّل</span>
      </button>

      <h2 className="font-extrabold" style={{ margin: '8px 0' }}>المصاحف — اختر سورة</h2>
      <div className="grid grid-cols-3 gap-2">
        {SURAHS.map((name, i) => (
          <button key={name} onClick={() => { setSurah(i + 1); playSurah(reciter, i + 1); }}
            style={{ background: surah === i + 1 ? '#0b4f4a' : '#fff', color: surah === i + 1 ? '#fff' : '#1c2b2a', border: '1px solid #eadfc6', borderRadius: 16, padding: '9px 4px', fontSize: 13, fontWeight: 700 }}>
            {i + 1}. {name}
          </button>
        ))}
      </div>
      <p style={{ color: '#6b7a76', fontSize: 12, marginTop: 14 }}>الصوت من mp3quran.net وarchive.org وإذاعة تراتيل، بأسماء القراء، وقف للاستخدام المجاني فقط — لا يُباع ولا يدخل تطبيقاً مدفوعاً.</p>
    </main>
  );
}
