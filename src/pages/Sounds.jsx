// أصوات الحروف والمدود — a new section: every letter with its makhraj
// (place), its method (how the sound is made), and an interactive
// "3D-style" player: the realistic plate lights up ONLY the organ that
// produces the sound, glides in on it, and plays the sound. The madds
// play with a live haraka counter.
import { useEffect, useRef, useState } from 'react';
import { Play, Volume2 } from 'lucide-react';
import HeadArt from '../components/HeadArt';
import { LETTERS, MADDS, REGIONS } from '../data/letters';
import { canMeter, canSpeak, letterSound, meter, speak, stopMeter } from '../lib/sound';
import { arN } from '../lib/util';

function BeatDots({ n, beat }) {
  return (
    <div className="flex items-center justify-center gap-2" dir="ltr">
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className={`h-3.5 w-3.5 rounded-full transition-all duration-200 ${beat > i ? 'bg-gold-500 scale-110' : 'bg-line'}`}
          style={beat > i ? { background: 'var(--gold, #C99A22)' } : undefined} />
      ))}
    </div>
  );
}

function useMeter() {
  const [run, setRun] = useState(null); // { n, beat }
  const play = (n) => {
    setRun({ n, beat: 0 });
    meter(n, {
      onBeat: (i) => setRun({ n, beat: i }),
      onEnd: () => setTimeout(() => setRun(null), 450),
    });
  };
  useEffect(() => () => stopMeter(), []);
  return { run, play, stop: () => { stopMeter(); setRun(null); } };
}

function LetterPlayer({ L }) {
  const { run, play, stop } = useMeter();
  useEffect(() => { stop(); /* eslint-disable-next-line */ }, [L.ch]);
  return (
    <div className="surface rounded-3xl p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-ui font-bold text-xl">{L.name}</p>
          <p className="text-xs text-muted font-ui mt-0.5">{L.region}</p>
        </div>
        <span className="font-display font-bold leading-none" style={{ fontSize: 64 }}>{L.ch}</span>
      </div>

      <div className="mt-2">
        <HeadArt sel={L.zone} pose={L.pose || 'rest'} lips={L.lips || 'open'}
          nasal={!!L.nasal} air={L.nasal ? 'nasal' : 'oral'} label={L.ch} />
      </div>

      <dl className="mt-3 space-y-2 text-[15px] leading-relaxed">
        <div><dt className="font-ui font-bold text-brand-700 dark:text-brand-300 inline">المخرج: </dt><dd className="inline">{L.makhraj}</dd></div>
        <div><dt className="font-ui font-bold text-brand-700 dark:text-brand-300 inline">الطريقة: </dt><dd className="inline">{L.method}</dd></div>
        <div><dt className="font-ui font-bold text-brand-700 dark:text-brand-300 inline">الصفة: </dt><dd className="inline">{L.sifat}</dd></div>
        <div><dt className="font-ui font-bold text-brand-700 dark:text-brand-300 inline">مثال: </dt><dd className="inline font-display text-lg">{L.ex}</dd></div>
      </dl>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {canSpeak() && (
          <button type="button" onClick={() => speak(letterSound(L.ch))}
            className="flex items-center gap-2 rounded-full px-4 py-2 font-ui font-bold text-white bg-brand-600 active:scale-95 transition">
            <Volume2 size={18} /> اسمع صوت الحرف
          </button>
        )}
        {L.madd && canMeter() && (
          <button type="button" onClick={() => play(2)}
            className="flex items-center gap-2 rounded-full px-4 py-2 font-ui font-bold surface border active:scale-95 transition" style={{ borderColor: 'var(--line)' }}>
            <Play size={17} /> اسمع مدّه الطبيعي (٢)
          </button>
        )}
        {run && <BeatDots n={run.n} beat={run.beat} />}
      </div>
    </div>
  );
}

function MaddPlayer({ M }) {
  const { run, play, stop } = useMeter();
  const [count, setCount] = useState(M.counts[M.counts.length - 1]);
  useEffect(() => { setCount(M.counts[M.counts.length - 1]); stop(); /* eslint-disable-next-line */ }, [M.id]);
  return (
    <div className="surface rounded-3xl p-4">
      <p className="font-ui font-bold text-xl">{M.name}</p>
      <div className="mt-2">
        <HeadArt sel={M.zone} nasal={!!M.nasal} air={M.nasal ? 'nasal' : 'oral'} label={M.nasal ? 'الغنة' : 'المد'} />
      </div>
      <dl className="mt-3 space-y-2 text-[15px] leading-relaxed">
        <div><dt className="font-ui font-bold text-brand-700 dark:text-brand-300 inline">الحكم: </dt><dd className="inline">{M.rule}</dd></div>
        <div><dt className="font-ui font-bold text-brand-700 dark:text-brand-300 inline">أمثلة: </dt><dd className="inline font-display text-lg">{M.ex}</dd></div>
      </dl>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="font-ui font-bold text-sm text-muted">عدد الحركات:</span>
        {M.counts.map((c) => (
          <button key={c} type="button" onClick={() => setCount(c)}
            className={`rounded-full px-3.5 py-1.5 font-ui font-bold transition active:scale-95 ${count === c ? 'text-white bg-brand-600' : 'surface border'}`}
            style={count === c ? undefined : { borderColor: 'var(--line)' }}>
            {arN(c)}
          </button>
        ))}
        {canMeter() && (
          <button type="button" onClick={() => play(count)}
            className="flex items-center gap-2 rounded-full px-4 py-2 font-ui font-bold text-white bg-brand-600 active:scale-95 transition">
            <Play size={17} /> شغّل {M.nasal ? 'الغنة' : 'المد'}
          </button>
        )}
        {run && <BeatDots n={run.n} beat={run.beat} />}
      </div>
    </div>
  );
}

export default function Sounds() {
  const [tab, setTab] = useState('letters');
  const [letter, setLetter] = useState(LETTERS.find((l) => l.ch === 'ض'));
  const [madd, setMadd] = useState(MADDS.find((m) => m.id === 'lazim'));
  const topRef = useRef(null);
  const pick = (L) => { setLetter(L); topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  return (
    <div className="min-h-screen">
      <main className="max-w-3xl mx-auto px-4 pt-5 pb-28 space-y-5">
        <header ref={topRef}>
          <h1 className="font-ui font-extrabold text-2xl">أصوات الحروف والمدود</h1>
          <p className="text-sm text-muted font-ui mt-1 leading-relaxed">
            كل حرف بمخرجه وطريقة نطقه على الصورة التشريحية — يضيء العضو الذي يُنتج الصوت وحده.
            اختر حرفًا وشاهد واسمع.
          </p>
        </header>

        <div className="grid grid-cols-2 gap-2 p-1 rounded-full surface" role="tablist">
          {[['letters', 'الحروف'], ['madds', 'المدود والغنة']].map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
              className={`rounded-full py-2 font-ui font-bold transition ${tab === id ? 'text-white bg-brand-600' : 'text-muted'}`}>
              {label}
            </button>
          ))}
        </div>

        {tab === 'letters' ? (
          <>
            <LetterPlayer L={letter} />
            {REGIONS.map((region) => {
              const ls = LETTERS.filter((l) => l.region === region);
              if (!ls.length) return null;
              return (
                <section key={region}>
                  <h2 className="font-ui font-bold text-lg mb-2">{region}</h2>
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {ls.map((L) => (
                      <button key={L.ch} type="button" onClick={() => pick(L)}
                        className={`surface rounded-2xl py-3 flex flex-col items-center gap-1 transition active:scale-95 ${letter.ch === L.ch ? 'ring-2 ring-brand-500' : ''}`}>
                        <span className="font-display font-bold text-3xl leading-none">{L.ch}</span>
                        <span className="text-[11px] font-ui text-muted">{L.name}</span>
                      </button>
                    ))}
                  </div>
                </section>
              );
            })}
          </>
        ) : (
          <>
            <MaddPlayer M={madd} />
            <section className="space-y-2">
              {MADDS.map((M) => (
                <button key={M.id} type="button" onClick={() => { setMadd(M); topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
                  className={`surface w-full text-right rounded-2xl p-3.5 transition active:scale-[0.99] ${madd.id === M.id ? 'ring-2 ring-brand-500' : ''}`}>
                  <span className="font-ui font-bold block">{M.name}</span>
                  <span className="text-xs text-muted font-ui block mt-0.5">
                    يُمَدّ {M.counts.map((c) => arN(c)).join(' أو ')} {M.counts.length > 1 || M.counts[0] > 2 ? 'حركات' : 'حركتين'}
                  </span>
                </button>
              ))}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
