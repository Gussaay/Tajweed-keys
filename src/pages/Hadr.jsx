import { useEffect, useRef, useState } from 'react';

const FONT = 'https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2/p';
const API = 'https://api.quran.com/api/v4/verses/by_page/';
const AUD = 'https://archive.org/download/zzzzzzzzzzzzzz0220219zzzz/';
const juzPages = [1,22,42,62,82,102,121,142,162,182,201,222,242,262,282,302,322,342,362,382,402,422,442,462,482,502,522,542,562,582];
const pad = (p) => String(p).padStart(3, '0');
const cache = {}; const loadedFonts = {};

async function loadFont(p) {
  const name = 'QCF4-p' + p;
  if (loadedFonts[p]) return name;
  const f = new FontFace(name, `url(${FONT}${p}.woff2) format('woff2')`);
  await f.load(); document.fonts.add(f); loadedFonts[p] = 1; return name;
}

export default function Hadr() {
  const [page, setPage] = useState(() => Math.min(604, Math.max(1, +localStorage.getItem('hadr_page') || 2)));
  const [lines, setLines] = useState(null);
  const [font, setFont] = useState('');
  const [error, setError] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [rep, setRep] = useState(false);
  const [auto, setAuto] = useState(true);
  const [jump, setJump] = useState(page);
  const audioRef = useRef(null);
  const stateRef = useRef({}); stateRef.current = { page, rep, auto };

  useEffect(() => {
    localStorage.setItem('hadr_page', page); setJump(page); setError(false); setLines(null);
    let live = true;
    (async () => {
      try {
        const [f, data] = await Promise.all([loadFont(page),
          cache[page] || fetch(`${API}${page}?words=true&word_fields=code_v2,line_number&mushaf=19&per_page=50`)
            .then((r) => { if (!r.ok) throw 0; return r.json(); })]);
        cache[page] = data; if (!live) return;
        const byLine = {};
        data.verses.flatMap((v) => v.words).forEach((w) => { (byLine[w.line_number] = byLine[w.line_number] || []).push(w.code_v2); });
        setFont(f);
        setLines(Object.keys(byLine).map(Number).sort((a, b) => a - b).map((n) => byLine[n]));
      } catch { if (live) setError(true); }
    })();
    return () => { live = false; };
  }, [page]);

  const go = (p, play) => {
    const np = Math.min(604, Math.max(1, p));
    setPage(np); window.scrollTo({ top: 0, behavior: 'smooth' });
    const a = audioRef.current; if (!a) return;
    a.src = AUD + pad(np) + '.mp3'; setPlaying(false);
    if (play) a.play().catch(() => {});
  };
  const toggle = () => { const a = audioRef.current; if (!a) return; if (a.paused) a.play().catch(() => {}); else a.pause(); };

  return (
    <div style={{ minHeight: '100vh', background: '#0b4f4a', color: '#1c2b2a', paddingBottom: 150 }}>
      <main style={{ maxWidth: 600, margin: 'auto', padding: '8px 10px' }}>
        <header style={{ textAlign: 'center', color: '#fff', padding: '4px 2px 8px' }}>
          <h1 style={{ margin: 0, fontSize: 'clamp(16px,4.8vw,20px)', fontWeight: 900, lineHeight: 1.4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            مصحف الحدر · بصوت الشيخ د. <span style={{ color: '#f2c879' }}>أحمد ديبان</span>
          </h1>
        </header>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, color: '#fff', padding: '2px 2px 8px', whiteSpace: 'nowrap' }}>
          <button onClick={() => go(page + 1)} style={{ border: 0, borderRadius: 999, padding: '8px 16px', fontWeight: 800, background: '#ffffff22', color: '#fff', fontSize: 15, whiteSpace: 'nowrap' }}>التالي ›</button>
          <div style={{ fontSize: 17, fontWeight: 900, textAlign: 'center', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            الوجه {page} <small style={{ fontSize: 12, fontWeight: 600, opacity: .9 }}>· مصحف التجويد QCF V4</small>
          </div>
        </div>
        <div style={{ background: '#fffdf4', borderRadius: 16, boxShadow: '0 12px 34px #0007', border: '3px solid #c9a24b', minHeight: 300, padding: '18px 14px' }}>
          {error ? <div style={{ color: '#0b4f4a', fontWeight: 800, padding: 40, textAlign: 'center' }}>تعذّر تحميل الوجه — تحقق من الاتصال</div>
            : !lines ? <div style={{ color: '#0b4f4a', fontWeight: 800, padding: 40, textAlign: 'center' }}>جارٍ تحميل الوجه…</div>
            : lines.map((ws, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: ws.length < 6 ? 'center' : 'space-between', gap: ws.length < 6 ? '.35em' : 0, alignItems: 'center', direction: 'rtl', fontSize: 'clamp(21px,6.4vw,36px)', lineHeight: 1.85, minHeight: '1.85em', fontFamily: `'${font}'` }}>
                {ws.map((c, j) => <span key={j} style={{ whiteSpace: 'nowrap' }}>{c}</span>)}
              </div>))}
        </div>
        <details style={{ marginTop: 10, color: '#fff', fontSize: 14 }}>
          <summary style={{ cursor: 'pointer', opacity: .92, padding: 6, fontWeight: 700 }}>خيارات</summary>
          <div style={{ background: '#ffffff14', borderRadius: 14, padding: 12, lineHeight: 2 }}>
            <div>اذهب لوجه <input type="number" min="1" max="604" value={jump} onChange={(e) => setJump(e.target.value)} style={{ width: 80, padding: 8, borderRadius: 10, border: 0, fontSize: 15 }} />{' '}
              <button onClick={() => go(+jump)} style={{ border: 0, borderRadius: 999, padding: '8px 14px', fontWeight: 800, background: '#fff', color: '#0b4f4a' }}>اذهب</button></div>
            <div>الجزء <select onChange={(e) => go(juzPages[+e.target.value - 1])} style={{ padding: 8, borderRadius: 10, border: 0, fontSize: 15 }}>
              {juzPages.map((p, i) => <option key={i} value={i + 1}>{i + 1} (وجه {p})</option>)}</select></div>
            <div><label><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> الانتقال للوجه التالي تلقائياً</label></div>
            <p style={{ fontSize: 12, opacity: .88, lineHeight: 1.9 }}>الآيات بخط QCF V4 لمجمع الملك فهد: خط منفصل لكل وجه، كل رمز فيه كلمة كاملة وألوان أحكام التجويد مرسومة داخل الحروف نفسها، فيُحمَّل خط الوجه المفتوح فقط من غير صور صفحات. الصوت فقط، من غير يوتيوب ومن غير فيديو: ملف لكل وجه بصوت الشيخ د. أحمد ديبان يُبث من مصدره العام على Internet Archive من غير نسخ داخل التطبيق، للاستعمال المجاني والقارئ مذكور بالاسم. حدود الترخيص صريحة: خطوط QCF V4 للصدقة، والطباعة والنشر بإذن مجمع الملك فهد ودار المعرفة، ولا بيع ولا تعديل؛ وشروط Quran.com تمنع تضمين محتواها داخل التطبيق أو إعادة توزيعه؛ ومصدر الصوت لا يذكر ترخيصاً مكتوباً — فيلزم تأكيد الإذن.</p>
          </div>
        </details>
      </main>
      <div style={{ position: 'fixed', bottom: 64, right: 0, left: 0, background: '#083f3b', padding: 10, boxShadow: '0 -6px 20px #0005', zIndex: 40 }}>
        <div style={{ maxWidth: 600, margin: 'auto', display: 'flex', gap: 8, flexWrap: 'nowrap' }}>
          <button onClick={() => go(page - 1)} style={{ flex: 1, border: 0, borderRadius: 999, padding: '14px 8px', fontSize: 16, fontWeight: 900, background: '#ffffff22', color: '#fff', whiteSpace: 'nowrap' }}>‹ السابق</button>
          <button onClick={toggle} style={{ flex: 1.5, border: 0, borderRadius: 999, padding: '14px 8px', fontSize: 17, fontWeight: 900, background: '#e88b2e', color: '#fff', whiteSpace: 'nowrap' }}>{playing ? '⏸ إيقاف مؤقت' : '▶ تشغيل'}</button>
          <button onClick={() => setRep(!rep)} style={{ flex: 1, border: 0, borderRadius: 999, padding: '14px 8px', fontSize: 16, fontWeight: 900, background: rep ? '#fff' : '#ffffff22', color: rep ? '#0b4f4a' : '#fff', whiteSpace: 'nowrap' }}>🔁 تكرار</button>
        </div>
      </div>
      <audio ref={audioRef} preload="none" src={AUD + pad(page) + '.mp3'}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onEnded={() => { const s = stateRef.current; if (s.rep) { audioRef.current.currentTime = 0; audioRef.current.play().catch(() => {}); } else if (s.auto && s.page < 604) go(s.page + 1, true); }} />
    </div>
  );
}
