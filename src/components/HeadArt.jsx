// A realistic anatomical plate of the speech organs (a sagittal section,
// face to the right like the drawn Head), animated the way the 3D makhraj
// videos are: the articulation point glows and pulses, and the view glides
// in on it. Same props contract as Head (hl / pose / lips / nasal / air /
// label / sel / onPick), so MouthPicker can offer both and the student can
// switch: the plate for the real anatomy, the drawing for tongue poses.
import { HEAD_ART } from '../data/headArt';
import { HEAD_ZONES } from './Head';

// Zone points on the plate: x/y in % of the plate, r = glow radius in %.
// Mapped by eye onto the artwork and checked against the anatomy.
export const ART_ZONES = {
  khayshum: { x: 74.4, y: 25.5, r: 10 },
  hanak: { x: 62.8, y: 31.9, r: 11 },
  jawf: { x: 60.5, y: 39.0, r: 16 },
  'adna-halq': { x: 39.5, y: 41.8, r: 9 },
  'aqsa-lisan': { x: 47.0, y: 45.5, r: 10 },
  'wasat-lisan': { x: 58.1, y: 48.2, r: 10 },
  'hafa-lisan': { x: 54.1, y: 51.1, r: 10 },
  'taraf-lisan': { x: 79.7, y: 45.4, r: 9 },
  asnan: { x: 80.8, y: 41.8, r: 8 },
  shafatan: { x: 87.8, y: 47.5, r: 9 },
  'wasat-halq': { x: 39.0, y: 55.3, r: 9 },
  'aqsa-halq': { x: 39.5, y: 72.3, r: 10 },
};

// Where each drawn pose articulates, as a point on the plate.
const POSE_ART = {
  tipUp: [79.7, 44.0], interdental: [81.5, 45.5], sibilant: [80.5, 47.0],
  midUp: [58.1, 48.2], side: [58.1, 48.2], backUp: [49.0, 44.0],
  velar: [51.2, 44.0], uvular: [45.9, 46.1], glottal: [39.5, 72.3], pharynx: [39.0, 55.3],
};
const LIP_ART = { closed: [87.8, 47.5], labiodental: [84.5, 45.0], round: [88.5, 47.5] };

export default function HeadArt({ pose = 'rest', lips = 'open', nasal = false, air = null, label, hl = [], sel = null, onPick = null }) {
  const zones = hl.filter((z) => ART_ZONES[z]);
  const selZone = sel && ART_ZONES[sel] ? sel : null;
  const focus = selZone
    ? [ART_ZONES[selZone].x, ART_ZONES[selZone].y]
    : POSE_ART[pose] || LIP_ART[lips] || (zones.length === 1 ? [ART_ZONES[zones[0]].x, ART_ZONES[zones[0]].y] : null);
  const lit = [...new Set([...zones, ...(selZone ? [selZone] : []), ...(nasal ? ['khayshum'] : [])])];
  return (
    <div className="ha-stage">
      <div
        className="ha-zoom"
        style={focus ? { transform: 'scale(1.65)', transformOrigin: `${focus[0]}% ${focus[1]}%` } : undefined}
      >
        <img src={HEAD_ART} alt="مقطع تشريحي لجهاز النطق" draggable="false" />
        {air === 'oral' && (
          <svg className="ha-flow" viewBox="0 0 100 123" preserveAspectRatio="none" aria-hidden="true">
            <path d="M87 47 C 92 46 96 43 99.5 37" />
          </svg>
        )}
        {air === 'nasal' && (
          <svg className="ha-flow" viewBox="0 0 100 123" preserveAspectRatio="none" aria-hidden="true">
            <path d="M74.5 25.5 C 81 21.5 88 16.5 93.5 9.5" />
          </svg>
        )}
        {lit.map((z) => (
          <span
            key={z}
            className={`ha-glow ${z === selZone ? 'sel' : ''}`}
            style={{ left: `${ART_ZONES[z].x}%`, top: `${ART_ZONES[z].y}%`, width: `${ART_ZONES[z].r * 2}%` }}
          />
        ))}
        {onPick && Object.entries(ART_ZONES).map(([k, z]) => (
          <button
            key={k}
            type="button"
            className={`ha-tap ${k === selZone ? 'on' : ''}`}
            style={{ left: `${z.x}%`, top: `${z.y}%` }}
            aria-label={HEAD_ZONES[k]?.name || k}
            onClick={() => onPick(k)}
          />
        ))}
      </div>
      {label && focus && (
        <span className="ha-pill" style={{ left: `${focus[0]}%`, top: `${focus[1]}%` }}>{label}</span>
      )}
    </div>
  );
}
