// لوح المعلم: whiteboard with ayah, class tools (name wheel, timer,
// repetition counter, stars) and a parent WhatsApp report. Original
// implementation inspired by teacher-board platforms.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Eraser, Pen, Play, RotateCcw, Star, Timer } from 'lucide-react';
import { RECITER_OPTIONS, playAyah, reciterName } from '../lib/ayahAudio';
import { SURAH_META } from '../data/surahs';
import { useSurah } from '../lib/quran';


export default function TeacherBoard() {
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const drawing = useRef(false);
  const [num, setNum] = useState(1);
  const [ayahIdx, setAyahIdx] = useState(0);
  const { meta, ayahs: surahAyahs, error: loadError } = useSurah(num);
  const ayah = surahAyahs?.[Math.min(ayahIdx, (surahAyahs?.length || 1) - 1)] || (loadError ? 'تعذّر تحميل السورة — تحقق من الاتصال' : 'جارٍ تحميل السورة…');
  const [reciter, setReciter] = useState(() => localStorage.getItem('tajweed-reciter') || 'husary');
  const audioRef = useRef(null);
  const [names, setNames] = useState(() => localStorage.getItem('board-names') || '');
  const [picked, setPicked] = useState('');
  const [used, setUsed] = useState([]);
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [reps, setReps] = useState(0);
  const [stars, setStars] = useState(0);
  const [student, setStudent] = useState('');
  const [attendance, setAttendance] = useState('٣ حصص من ٣');
  const [memorized, setMemorized] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!running) return undefined;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [running]);

  const pos = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    const t = e.touches?.[0] || e;
    return { x: t.clientX - r.left, y: t.clientY - r.top };
  };
  const draw = (e) => {
    if (!drawing.current) return;
    const ctx = canvasRef.current.getContext('2d');
    const { x, y } = pos(e);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0f5c50';
    ctx.lineTo(x, y);
    ctx.stroke();
  };
  const startDraw = (e) => {
    drawing.current = true;
    const ctx = canvasRef.current.getContext('2d');
    const { x, y } = pos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };
  const clearBoard = () => {
    const c = canvasRef.current;
    c.getContext('2d').clearRect(0, 0, c.width, c.height);
  };

  const spin = () => {
    const list = names.split(/[،,\n]/).map((n) => n.trim()).filter(Boolean);
    if (!list.length) return;
    localStorage.setItem('board-names', names);
    let pool = list.filter((n) => !used.includes(n));
    if (!pool.length) { pool = list; setUsed([]); }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setPicked(pick);
    setUsed((u) => [...u, pick]);
  };

  const report = `تقرير ${student || 'الطالب'} لهذا الأسبوع\nالحضور: ${attendance}\nالحفظ الجديد: ${memorized || '—'}\nالنجوم: ${stars} ⭐\nملاحظة المعلم: ${note || '—'}`;
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');

  return (
    <div className="page" dir="rtl">
      <button className="btn" onClick={() => navigate(-1)}><ArrowRight size={18} /> رجوع</button>
      <h1>🖊️ لوح المعلم</h1>

      <section className="card" style={{ background: '#fffdf5' }}>
        <p style={{ fontSize: 30, lineHeight: 1.9, textAlign: 'center', fontWeight: 700 }}>{ayah}</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <select value={num} onChange={(e) => { setNum(+e.target.value); setAyahIdx(0); }} aria-label="السورة">
            {SURAH_META.map((s) => <option key={s.n} value={s.n}>{s.n}. سورة {s.name}</option>)}
          </select>
          <select value={ayahIdx} onChange={(e) => setAyahIdx(+e.target.value)} aria-label="الآية">
            {Array.from({ length: meta.ayahs }, (_, i) => <option key={i} value={i}>الآية {i + 1}</option>)}
          </select>
          <span>سورة {meta.name} · الآية {ayahIdx + 1} من {meta.ayahs} · النص من <a href="https://tanzil.net" target="_blank" rel="noreferrer">Tanzil Project</a></span>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', marginTop: 8 }}>
          <select value={reciter} onChange={(e) => { setReciter(e.target.value); localStorage.setItem('tajweed-reciter', e.target.value); }} aria-label="القارئ">
            {RECITER_OPTIONS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <button className="btn pri" onClick={() => { if (!audioRef.current) audioRef.current = new Audio(); playAyah(audioRef.current, reciter, num, ayahIdx + 1, {}); }}>
            <Play size={16} /> اسمع الآية — {reciterName(reciter)}
          </button>
        </div>
        <canvas
          ref={canvasRef}
          width={640}
          height={220}
          style={{ width: '100%', height: 220, background: '#fff', border: '2px dashed #d8cfba', borderRadius: 16, marginTop: 12, touchAction: 'none' }}
          onMouseDown={startDraw}
          onMouseMove={draw}
          onMouseUp={() => { drawing.current = false; }}
          onTouchStart={startDraw}
          onTouchMove={draw}
          onTouchEnd={() => { drawing.current = false; }}
        />
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <span className="btn"><Pen size={16} /> اكتب بالقلم على اللوح</span>
          <button className="btn" onClick={clearBoard}><Eraser size={16} /> امسح اللوح</button>
        </div>
      </section>

      <section className="card">
        <h2>🎡 عجلة الأسماء</h2>
        <textarea className="input" rows={2} placeholder="أسماء الطلاب، افصل بينها بفاصلة" value={names} onChange={(e) => setNames(e.target.value)} style={{ width: '100%' }} />
        <button className="btn pri" onClick={spin}><RotateCcw size={16} /> اختر طالباً</button>
        {picked && <p style={{ fontSize: 24, fontWeight: 800, textAlign: 'center' }}>{picked}</p>}
        <p className="muted">تمر على الجميع قبل أن تعيد أحداً.</p>
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <section className="card" style={{ textAlign: 'center' }}>
          <h2><Timer size={18} /> مؤقت</h2>
          <p style={{ fontSize: 34, fontWeight: 800 }}>{mm}:{ss}</p>
          <button className="btn pri" onClick={() => setRunning(!running)}>{running ? 'إيقاف' : 'ابدأ'}</button>
          <button className="btn" onClick={() => { setSeconds(0); setRunning(false); }}>تصفير</button>
        </section>
        <section className="card" style={{ textAlign: 'center' }}>
          <h2>🔁 عدّاد التكرار</h2>
          <p style={{ fontSize: 34, fontWeight: 800 }}>{reps}</p>
          <button className="btn pri" onClick={() => setReps(reps + 1)}>+١ تكرار</button>
          <button className="btn" onClick={() => setReps(0)}>تصفير</button>
        </section>
      </div>

      <section className="card" style={{ textAlign: 'center' }}>
        <h2><Star size={18} /> النجوم</h2>
        <p style={{ fontSize: 30 }}>{'⭐'.repeat(Math.min(stars, 10)) || '—'} {stars}</p>
        <button className="btn pri" onClick={() => setStars(stars + 1)}>+ نجمة</button>
        <button className="btn" onClick={() => setStars(0)}>تصفير</button>
      </section>

      <section className="card">
        <h2>💬 تقرير ولي الأمر</h2>
        <input className="input" placeholder="اسم الطالب" value={student} onChange={(e) => setStudent(e.target.value)} style={{ width: '100%', marginBottom: 8 }} />
        <input className="input" placeholder="الحضور" value={attendance} onChange={(e) => setAttendance(e.target.value)} style={{ width: '100%', marginBottom: 8 }} />
        <input className="input" placeholder="الحفظ الجديد، مثال: سورة الملك ١-١١" value={memorized} onChange={(e) => setMemorized(e.target.value)} style={{ width: '100%', marginBottom: 8 }} />
        <input className="input" placeholder="ملاحظة المعلم" value={note} onChange={(e) => setNote(e.target.value)} style={{ width: '100%', marginBottom: 8 }} />
        <pre style={{ whiteSpace: 'pre-wrap', background: '#f4efe2', borderRadius: 12, padding: 12 }}>{report}</pre>
        <a className="btn pri" href={`https://wa.me/?text=${encodeURIComponent(report)}`} target="_blank" rel="noreferrer">إرسال واتساب</a>
      </section>
    </div>
  );
}
