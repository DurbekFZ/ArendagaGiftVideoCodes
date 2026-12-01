import '@fontsource/paytone-one/400.css';
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, spring, staticFile,
  useCurrentFrame,
} from 'remotion';
import {clamp} from '../kit';
import type {CustomVideo} from './registry';

// "LUPA" — sixth @TaqdimotKerakBot video. One real sample slide sits large and sharp at the top of a deep forest-green
// ground; a lime magnifying glass glides over it from frame one and enlarges its details (the title, the numbers, the
// atom), so the viewer is invited to look closely at real work. Below, in plain words: "Tayyor taqdimot buyurtma
// qiling". Then the English deck "Being Healthy" ("Ingliz tilida ham"), the chemistry deck "Atom tuzilishi"
// ("Slaydlar matni bilan tayyor") and two allowed slides of the business deck ("Botga kiring, narxlarni ko‘ring").
// Ending: three covers in a fan, @TaqdimotKerakBot on a lime card, "Telegramda qidiring", "Do‘stingizga yuboring".
const ID = 'V20261201b';
const HEAD = "'Paytone One', sans-serif";
const SANS = "'Manrope', sans-serif";

// Palette: background family deep forest green (the healthy deck's cover); accent lime (the atom deck's electron
// lime, analogous to the green); neutrals warm white and green ink. No extra hue: the slides bring their own colour.
const G1 = '#1d4a37';
const G2 = '#143628';
const G3 = '#0b2018';
const LIME = '#c9ef4a';
const WHITE = '#f6f8ef';
const INK = '#0b1f16';
const SHADOW = 'rgba(0,12,6,.55)';

const FRAMES = 594; // 19.8 s
const SW = 1000; // slide width on screen
const SLIDE = {cx: 540, cy: 520};

// Slides, when each arrives, and the points (u, v in 0..1 of the slide) the lens visits while it is up.
// healthy: never 06. biznes: only 03 and 05. atom: no "haqiqiy" beside it.
type Shot = {src: string; at: number; ratio: number; path: [number, number, number][]}; // [frame offset, u, v]
const R169 = 900 / 1600;
// The lens only ever rests on pictures (icons, the atom), never on words, so it never shows half a word.
const SHOTS: Shot[] = [
  {src: 'healthy/01', at: 0, ratio: 901 / 1600, path: [[0, 0.745, 0.47], [46, 0.745, 0.47], [76, 0.6, 0.21], [104, 0.6, 0.21], [126, 0.875, 0.72]]},
  {src: 'healthy/08', at: 134, ratio: 901 / 1600, path: [[14, 0.57, 0.39], [36, 0.57, 0.39], [56, 0.8, 0.39]]},
  {src: 'healthy/03', at: 196, ratio: 901 / 1600, path: []},
  {src: 'atom/01', at: 242, ratio: R169, path: [[14, 0.72, 0.5], [40, 0.72, 0.5], [56, 0.81, 0.2]]},
  {src: 'atom/03', at: 300, ratio: R169, path: [[12, 0.28, 0.61], [36, 0.28, 0.61], [52, 0.2, 0.74]]},
  {src: 'biznes/05', at: 352, ratio: 901 / 1600, path: []},
  {src: 'biznes/03', at: 408, ratio: 901 / 1600, path: []},
];
const END = 460;
const TG = 492;
const SHARE = 526;
const FAN = ['healthy/01', 'atom/01', 'biznes/05'];
const ALL = Array.from(new Set([...SHOTS.map((s) => s.src), ...FAN]));

const BLOCKS = [
  {at: 140, out: 232, lines: ['Ingliz', 'tilida ham']},
  {at: 248, out: 344, lines: ['Slaydlar', 'matni bilan tayyor']},
  {at: 354, out: 450, lines: ['Botga kiring,', 'narxlarni ko‘ring']},
];

const useAssets = () => {
  const [handle] = useState(() => delayRender('assets'));
  useEffect(() => {
    const images = ALL.map((s) => new Promise((resolve) => {
      const img = new Image(); img.onload = resolve; img.onerror = resolve; img.src = staticFile(`taqdimot/${s}.jpg`);
    }));
    Promise.all([
      document.fonts.load(`400 10px 'Paytone One'`, 'Tayyor taqdimot Ingliz tilida ham Slaydlar Botga kiring, narxlarni ko‘ring @TaqdimotKerakBot Telegramda qidiring'),
      document.fonts.load(`800 10px 'Manrope'`, 'buyurtma qiling matni bilan tayyor Do‘stingizga yuboring'),
      ...images,
    ]).then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

const sp = (f: number, at: number, config = {damping: 15, stiffness: 130, mass: 0.8}) =>
  spring({frame: f - at, fps: 30, config});
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

// ---------- ground: deep green, soft drifting glows, a faint dot field, slow orbit lines in the corners ----------

const Ground: React.FC<{f: number}> = ({f}) => (
  <AbsoluteFill style={{background: `linear-gradient(175deg, ${G1} 0%, ${G2} 50%, ${G3} 100%)`}}>
    <div style={{position: 'absolute', left: 540 - 760 + 60 * Math.sin(f / 70), top: 520 - 760 + 40 * Math.cos(f / 85),
      width: 1520, height: 1520, borderRadius: '50%',
      background: 'radial-gradient(circle, rgba(120,200,110,.30) 0%, rgba(120,200,110,0) 60%)'}} />
    <div style={{position: 'absolute', left: -300 + 50 * Math.cos(f / 60), top: 1300 + 40 * Math.sin(f / 75),
      width: 900, height: 900, borderRadius: '50%',
      background: 'radial-gradient(circle, rgba(201,239,74,.13) 0%, rgba(201,239,74,0) 62%)'}} />
    <div style={{position: 'absolute', inset: 0, opacity: 0.5, backgroundPosition: `0 ${(-f * 0.6) % 36}px`,
      backgroundImage: 'radial-gradient(rgba(220,255,210,.13) 1.6px, transparent 1.8px)', backgroundSize: '36px 36px'}} />
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
      <g transform={`translate(1010 1700) rotate(${f * 0.35})`} fill="none" strokeWidth={3}>
        <ellipse rx={330} ry={110} stroke="rgba(201,239,74,.32)" />
        <ellipse rx={330} ry={110} stroke="rgba(220,255,210,.2)" transform="rotate(60)" />
        <ellipse rx={330} ry={110} stroke="rgba(220,255,210,.2)" transform="rotate(120)" />
      </g>
      <g transform={`translate(1040 120) rotate(${-f * 0.3})`} fill="none" strokeWidth={3}>
        <ellipse rx={200} ry={70} stroke="rgba(220,255,210,.16)" />
        <ellipse rx={200} ry={70} stroke="rgba(201,239,74,.24)" transform="rotate(70)" />
      </g>
    </svg>
  </AbsoluteFill>
);

// ---------- slide card ----------

const Card: React.FC<{src: string; cx: number; cy: number; w: number; ratio?: number; rot?: number; opacity?: number}> =
  ({src, cx, cy, w, ratio = R169, rot = 0, opacity = 1}) => {
    const h = w * ratio;
    const b = Math.max(5, w * 0.008);
    return (
      <div style={{position: 'absolute', left: cx - w / 2 - b, top: cy - h / 2 - b, width: w + 2 * b, height: h + 2 * b,
        transform: `rotate(${rot}deg)`, opacity, background: WHITE, borderRadius: 14 + b, padding: b,
        boxShadow: `0 ${w * 0.04}px ${w * 0.08}px ${SHADOW}`}}>
        <Img src={staticFile(`taqdimot/${src}.jpg`)} style={{width: w, height: h, objectFit: 'cover', borderRadius: 14, display: 'block'}} />
      </div>
    );
  };

// Which shot is current, and how far into its entrance the next one is.
const shotIndex = (f: number) => {
  let k = 0;
  SHOTS.forEach((s, i) => { if (f >= s.at) k = i; });
  return k;
};

// The hero slide: the new one rises from below with a slight turn and settles; the old one sinks back and fades.
const Slides: React.FC<{f: number}> = ({f}) => {
  if (f > END + 16) return null;
  const leave = interpolate(f, [END - 4, END + 14], [0, 1], clamp);
  const k = shotIndex(f);
  const float = 5 * Math.sin(f / 20);
  const out: React.ReactNode[] = [];
  [k - 1, k].forEach((i) => {
    if (i < 0) return;
    const s = SHOTS[i];
    const next = SHOTS[i + 1];
    const p = s.at === 0 ? 1 : sp(f, s.at, {damping: 17, stiffness: 120, mass: 0.85});
    const q = next && f >= next.at ? interpolate(f, [next.at, next.at + 12], [0, 1], clamp) : 0;
    if (q >= 1) return;
    const w = SW * (1 - q * 0.1) * (1 - leave * 0.25);
    const cy = lerp(SLIDE.cy + 160, SLIDE.cy, p) + float - leave * 60;
    const rot = lerp(6, 0, p);
    out.push(<Card key={s.src} src={s.src} ratio={s.ratio} w={w} cx={SLIDE.cx} cy={cy} rot={rot} opacity={Math.min(1, p * 2.5) * (1 - q) * (1 - leave)} />);
  });
  return <>{out}</>;
};

// ---------- the magnifying glass ----------

const LR = 128; // lens radius
const MAG = 2.0;

const lensAt = (f: number) => {
  const k = shotIndex(f);
  const s = SHOTS[k];
  const g = f - s.at;
  const pts = s.path;
  if (!pts.length) return {s, u: 0, v: 0, show: 0};
  let u = pts[0][1]; let v = pts[0][2];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, u0, v0] = pts[i];
    const [b, u1, v1] = pts[i + 1];
    if (g >= a && g <= b) {
      const t = ease((g - a) / (b - a));
      u = lerp(u0, u1, t); v = lerp(v0, v1, t);
    } else if (g > b) { u = u1; v = v1; }
  }
  // visible from the first waypoint until just before the next slide arrives
  const next = SHOTS[k + 1];
  const endAt = next ? next.at - 2 : END - 2;
  const show = s.at === 0
    ? interpolate(f, [endAt - 8, endAt], [1, 0], clamp)
    : interpolate(f, [s.at + pts[0][0] - 8, s.at + pts[0][0], endAt - 8, endAt], [0, 1, 1, 0], clamp);
  return {s, u, v, show};
};

const Lens: React.FC<{f: number}> = ({f}) => {
  if (f > END) return null;
  const {s, u, v, show} = lensAt(f);
  if (show <= 0) return null;
  const h = SW * s.ratio;
  const left0 = SLIDE.cx - SW / 2;
  const top0 = SLIDE.cy - h / 2 + 5 * Math.sin(f / 20);
  const x = left0 + u * SW;
  const y = top0 + v * h;
  const sc = lerp(0.6, 1, show);
  const bw = SW * MAG;
  const bh = h * MAG;
  return (
    <div style={{position: 'absolute', left: x - LR, top: y - LR, width: 2 * LR, height: 2 * LR, opacity: Math.min(1, show * 1.5),
      transform: `scale(${sc})`}}>
      {/* handle */}
      <div style={{position: 'absolute', left: LR + LR * 0.66, top: LR + LR * 0.66, width: 128, height: 34, borderRadius: 17,
        background: `linear-gradient(180deg, ${LIME}, #9fc42c)`, transform: 'rotate(45deg)', transformOrigin: '0 50%',
        boxShadow: `0 10px 20px ${SHADOW}`}} />
      <div style={{position: 'absolute', inset: 0, borderRadius: '50%', overflow: 'hidden', background: WHITE,
        boxShadow: `0 22px 44px ${SHADOW}, 0 0 0 12px ${LIME}, 0 0 0 15px rgba(11,31,22,.35)`}}>
        <Img src={staticFile(`taqdimot/${s.src}.jpg`)}
          style={{position: 'absolute', width: bw, height: bh, left: LR - u * bw, top: LR - v * bh, maxWidth: 'none'}} />
        <div style={{position: 'absolute', inset: 0, borderRadius: '50%',
          background: 'radial-gradient(circle at 32% 28%, rgba(255,255,255,.35) 0%, rgba(255,255,255,0) 38%)'}} />
      </div>
    </div>
  );
};

// ---------- text ----------

const head: React.CSSProperties = {fontFamily: HEAD, fontWeight: 400, lineHeight: 1.12, color: WHITE, letterSpacing: -0.5,
  textShadow: `0 6px 18px ${SHADOW}`};
const sans: React.CSSProperties = {fontFamily: SANS, fontWeight: 800, letterSpacing: -1, lineHeight: 1.1, color: INK};

const Pill: React.FC<{children: React.ReactNode; size?: number}> = ({children, size = 76}) => (
  <div style={{display: 'inline-block', marginTop: 26, padding: '16px 34px 20px', borderRadius: 999, background: LIME,
    boxShadow: `0 16px 30px ${SHADOW}`}}>
    <div style={{...sans, fontSize: size}}>{children}</div>
  </div>
);

const HOOK_OUT = 126;
const Hook: React.FC<{f: number}> = ({f}) => {
  if (f > HOOK_OUT + 10) return null;
  const o = interpolate(f, [HOOK_OUT, HOOK_OUT + 9], [0, 1], clamp);
  return (
    <div style={{position: 'absolute', left: 70, top: 960, width: 820, opacity: 1 - o, transform: `translateY(${o * 50}px)`}}>
      <div style={{...head, fontSize: 132}}>Tayyor</div>
      <div style={{...head, fontSize: 132}}>taqdimot</div>
      <Pill>buyurtma qiling</Pill>
    </div>
  );
};

const Block: React.FC<{f: number; k: number}> = ({f, k}) => {
  const b = BLOCKS[k];
  if (f < b.at || f > b.out + 10) return null;
  const i = sp(f, b.at, {damping: 15, stiffness: 160, mass: 0.7});
  const o = interpolate(f, [b.out, b.out + 9], [0, 1], clamp);
  return (
    <div style={{position: 'absolute', left: 70, top: 990, width: 820, opacity: Math.min(1, i * 2) * (1 - o),
      transform: `translateY(${(1 - i) * 60 + o * 50}px)`}}>
      <div style={{...head, fontSize: 124}}>{b.lines[0]}</div>
      <Pill size={74}>{b.lines[1]}</Pill>
    </div>
  );
};

const ShareIcon: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size} viewBox="0 0 48 48">
    <path d="M27 9 L42 22 L27 35 L27 27 C17 27 10 30 6 39 C7 26 14 18 27 17 Z" fill={LIME} />
  </svg>
);

const Ending: React.FC<{f: number}> = ({f}) => {
  if (f < END) return null;
  const fan = sp(f, END, {damping: 16, stiffness: 110, mass: 0.85});
  const a = sp(f, END + 6, {damping: 14, stiffness: 140, mass: 0.7});
  const t = sp(f, TG, {damping: 15, stiffness: 150, mass: 0.7});
  const s = sp(f, SHARE, {damping: 13, stiffness: 150, mass: 0.7});
  const float = 5 * Math.sin(f / 22);
  return (
    <>
      {[0, 2, 1].map((i) => {
        const src = FAN[i];
        const d = i - 1;
        return (
          <Card key={src} src={src} ratio={src.startsWith('atom') ? R169 : 901 / 1600} w={640}
            cx={540 + d * 250 * fan} cy={lerp(1100, 520, fan) + Math.abs(d) * 40 + float}
            rot={d * 9 * fan} opacity={Math.min(1, fan * 2)} />
        );
      })}
      <div style={{position: 'absolute', left: 60, top: 920, width: 820}}>
        <div style={{padding: '24px 0 30px', borderRadius: 30, background: LIME, textAlign: 'center',
          boxShadow: `0 18px 36px ${SHADOW}`, transform: `scale(${lerp(0.8, 1, a)})`, opacity: Math.min(1, a * 2)}}>
          <div style={{fontFamily: HEAD, fontSize: 74, color: INK, lineHeight: 1.05}}>@TaqdimotKerakBot</div>
        </div>
        <div style={{...head, fontSize: 118, marginTop: 26, marginLeft: 10, opacity: f < TG ? 0 : Math.min(1, t * 2),
          transform: `translateY(${(1 - t) * 30}px)`}}>
          <div>Telegramda</div><div>qidiring</div>
        </div>
        <div style={{display: 'inline-flex', alignItems: 'center', gap: 20, marginTop: 30, marginLeft: 10,
          padding: '16px 34px 20px 26px', borderRadius: 999, border: `4px solid ${LIME}`, background: 'rgba(11,31,22,.55)',
          transform: `scale(${lerp(0.7, 1, s)})`, transformOrigin: 'left center', opacity: f < SHARE ? 0 : Math.min(1, s * 2)}}>
          <ShareIcon size={56} />
          <div style={{...sans, fontSize: 56, color: WHITE}}>Do‘stingizga yuboring</div>
        </div>
      </div>
    </>
  );
};

const Video: React.FC = () => {
  useAssets();
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: G2}}>
      <Ground f={f} />
      <Slides f={f} />
      <Lens f={f} />
      <Hook f={f} />
      {BLOCKS.map((_, k) => <Block key={k} f={f} k={k} />)}
      <Ending f={f} />
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 8, FRAMES - 30, FRAMES], [0, 0.28, 0.28, 0], clamp)} />
      <Sequence from={2}><Audio src={staticFile('audio/hover.wav')} volume={0.12} /></Sequence>
      {[SHOTS[1].at, SHOTS[3].at, SHOTS[5].at].map((at) => (
        <Sequence key={at} from={at + 6}><Audio src={staticFile('audio/magnet.wav')} volume={0.16} /></Sequence>
      ))}
      <Sequence from={END}><Audio src={staticFile('audio/hover.wav')} volume={0.1} /></Sequence>
    </AbsoluteFill>
  );
};

const Cover: React.FC = () => {
  useAssets();
  const f = 40;
  return (
    <AbsoluteFill style={{background: G2}}>
      <Ground f={f} />
      <Slides f={f} />
      <Lens f={f} />
      <div style={{position: 'absolute', left: 70, top: 960, width: 900}}>
        <div style={{...head, fontSize: 132}}>Tayyor</div>
        <div style={{...head, fontSize: 132}}>taqdimot</div>
        <Pill>buyurtma qiling</Pill>
        <div style={{...sans, fontSize: 50, marginTop: 30, color: WHITE}}>@TaqdimotKerakBot</div>
      </div>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
