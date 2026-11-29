// A realistic anatomical plate of the speech organs (a sagittal section,
// face to the right like the drawn Head), animated the way the 3D makhraj
// videos are: for each sound, ONLY the organ that produces it glows and
// pulses, and the view glides in on it — nothing else is marked. Same
// props contract as Head (hl / pose / lips / nasal / air / label / sel /
// onPick), so MouthPicker can offer both and the student can switch: the
// plate for the real anatomy, the drawing for tongue poses.
import { HEAD_ART } from '../data/headArt';
import { HEAD_ZONES } from './Head';

// Zone points on the plate: x/y in % of the plate, r = glow radius in %.
// Mapped by eye onto the artwork and checked against the anatomy.
export const ART_ZONES = {
  khayshum: { x: 66.0, y: 43.5, r: 10 },
  hanak: { x: 63.0, y: 50.8, r: 10 },
  jawf: { x: 60.0, y: 56.2, r: 14 },
  'adna-halq': { x: 47.2, y: 54.5, r: 8 },
  'aqsa-lisan': { x: 52.5, y: 57.8, r: 9 },
  'wasat-lisan': { x: 57.5, y: 61.2, r: 9 },
  'hafa-lisan': { x: 61.2, y: 62.2, r: 9 },
  'taraf-lisan': { x: 66.2, y: 60.2, r: 8 },
  asnan: { x: 68.5, y: 54.3, r: 7 },
  shafatan: { x: 75.8, y: 58.5, r: 8 },
  'wasat-halq': { x: 45.8, y: 63.5, r: 8 },
  'aqsa-halq': { x: 48.8, y: 78.2, r: 9 },
};

// Where each drawn pose articulates, as a point on the plate.
const POSE_ART = {
  tipUp: [65.5, 58.8], interdental: [67.2, 59.5], sibilant: [66.8, 61.0],
  midUp: [57.5, 61.2], side: [57.5, 61.2], backUp: [55.5, 57.5],
  velar: [54.8, 56.2], uvular: [51.8, 56.8], glottal: [48.8, 78.2], pharynx: [45.8, 63.5],
};
const LIP_ART = { closed: [75.8, 58.5], labiodental: [73.5, 56.8], round: [76.5, 59.0] };

export default function HeadArt({ pose = 'rest', lips = 'open', nasal = false, air = null, label, hl = [], sel = null, onPick = null }) {
  const zones = hl.filter((z) => ART_ZONES[z]);
  const selZone = sel && ART_ZONES[sel] ? sel : null;
  const focus = selZone
    ? [ART_ZONES[selZone].x, ART_ZONES[selZone].y]
    : POSE_ART[pose] || LIP_ART[lips] || (zones.length === 1 ? [ART_ZONES[zones[0]].x, ART_ZONES[zones[0]].y] : null);
  // One sound, one organ: light only the point that produces this sound —
  // the tapped zone if there is one, else the figure's own point, else the
  // nose for a nasal sound (ghunnah). Never several organs at once.
  const lit = selZone ? [selZone] : zones.length ? [zones[0]] : nasal ? ['khayshum'] : [];
  return (
    <div className="ha-stage">
      <div
        className="ha-zoom"
        style={focus ? { transform: 'scale(1.65)', transformOrigin: `${focus[0]}% ${focus[1]}%` } : undefined}
      >
        <img src={HEAD_ART} alt="مقطع تشريحي لجهاز النطق" draggable="false" />
        {air === 'oral' && (
          <svg className="ha-flow" viewBox="0 0 100 128" preserveAspectRatio="none" aria-hidden="true">
            <path d="M76 75 C 82 74 88 71 93 65" />
          </svg>
        )}
        {air === 'nasal' && (
          <svg className="ha-flow" viewBox="0 0 100 128" preserveAspectRatio="none" aria-hidden="true">
            <path d="M66 56 C 72 50 79 44 85 36" />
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
