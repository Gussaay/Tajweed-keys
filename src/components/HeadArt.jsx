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
  khayshum: { x: 56.5, y: 15.0, r: 10 },
  hanak: { x: 50.0, y: 29.6, r: 10 },
  jawf: { x: 43.5, y: 40.4, r: 14 },
  'adna-halq': { x: 15.7, y: 37.0, r: 8 },
  'aqsa-lisan': { x: 27.2, y: 43.6, r: 9 },
  'wasat-lisan': { x: 38.0, y: 50.4, r: 9 },
  'hafa-lisan': { x: 45.2, y: 51.0, r: 9 },
  'taraf-lisan': { x: 57.0, y: 48.4, r: 8 },
  asnan: { x: 62.0, y: 36.6, r: 7 },
  shafatan: { x: 77.8, y: 45.0, r: 8 },
  'wasat-halq': { x: 12.6, y: 55.0, r: 8 },
  'aqsa-halq': { x: 19.1, y: 84.4, r: 9 },
};

// Where each drawn pose articulates, as a point on the plate.
const POSE_ART = {
  tipUp: [55.4, 45.6], interdental: [59.1, 47.0], sibilant: [58.3, 50.0],
  midUp: [38.0, 50.4], side: [38.0, 50.4], backUp: [33.7, 43.0],
  velar: [32.2, 40.4], uvular: [25.7, 41.6], glottal: [19.1, 84.4], pharynx: [12.6, 55.0],
};
const LIP_ART = { closed: [77.8, 45.0], labiodental: [72.8, 41.6], round: [79.3, 46.0] };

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
          <svg className="ha-flow" viewBox="0 0 100 139" preserveAspectRatio="none" aria-hidden="true">
            <path d="M78 63 C 84 62 90 59 95 53" />
          </svg>
        )}
        {air === 'nasal' && (
          <svg className="ha-flow" viewBox="0 0 100 139" preserveAspectRatio="none" aria-hidden="true">
            <path d="M57 21 C 64 15 71 9 78 2" />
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
