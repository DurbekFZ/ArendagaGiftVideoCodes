import '@fontsource/fraunces/900.css';
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, spring, staticFile,
  useCurrentFrame,
} from 'remotion';
import {clamp} from '../kit';
import type {CustomVideo} from './registry';

// "QAYSI FANDAN?" — fourth @TaqdimotKerakBot video. A school-notebook world in mustard yellow and navy ink.
// Frame one asks the viewer one short question in very large serif type, "Qaysi fandan?", with the offer in a navy
// pill under it ("Tayyor taqdimot buyurtma qiling"), and four real sample covers already sit in a 2 x 2 grid above as
// the answer. A navy selection frame hops across the grid (pvid, quyosh, jahon) and the chosen cover grows to full
// width. Then three subjects follow as folder-divider tabs: Tarix (jahon), Tibbiyot (pvid), Informatika (gemini).
// Each deck's cover lands large at the top and an inner slide is dealt onto it, with one short line below. The
// ending brings back a grid of four covers, @TaqdimotKerakBot in a navy card, "Telegramda qidiring", and a reason
// to share: "Kursdoshingizga yuboring".
const ID = 'V20261129b';
const SERIF = "'Fraunces', serif";
const SANS = "'Manrope', sans-serif";

// Palette: background family mustard yellow (the gold of the islom/gemini decks, warmed); neutral navy ink (the
// jahon/gemini navy) and white; no extra hue. The covers are all dark, so they stand out on the yellow.
const Y1 = '#f9cf55';
const Y2 = '#f2b631';
const RULE = 'rgba(160,98,0,.17)';
const NAVY = '#10203f';
const WHITE = '#ffffff';
const SHADOW = 'rgba(96,58,0,.34)';

// Timeline (30 fps).
const HOOK_OUT = 110;
const BLOCKS = [
  {at: 120, out: 228, tab: 'Tarix', lines: ['Slaydlar matni', 'bilan tayyor']},
  {at: 238, out: 334, tab: 'Tibbiyot', lines: ['Bular — haqiqiy', 'namunalar']},
  {at: 344, out: 452, tab: 'Informatika', lines: ['Botga kiring,', 'narxlarni ko‘ring']},
];
const END = 456;
const FRAMES = 594; // 19.8 s
const SHARE = 506;

const RATIO = 900 / 1600;
const HERO = {cx: 540, cy: 236 + (1040 * RATIO) / 2, w: 1040};
// 2 x 2 grid in the top band (y 240-822), full frame width: the right-hand buttons only start below y 850.
const GW = 500;
const GRID = [
  {cx: 285, cy: 240 + (GW * RATIO) / 2, rot: -1.6},
  {cx: 795, cy: 240 + (GW * RATIO) / 2, rot: 1.4},
  {cx: 285, cy: 542 + (GW * RATIO) / 2, rot: 1.2},
  {cx: 795, cy: 542 + (GW * RATIO) / 2, rot: -1.3},
];
const HOOK_GRID = ['jahon/01', 'pvid/01', 'islom/01', 'quyosh/01'];
const END_GRID = ['jahon/01', 'pvid/01', 'islom/01', 'gemini/01'];
// Selection frame hops: pvid, quyosh, then jahon (the one that is opened).
const HOPS = [{at: 22, k: 1}, {at: 48, k: 3}, {at: 76, k: 0}];

type Deal = {src: string; at: number; from: {x: number; y: number; rot: number; w: number}; rot: number; dx: number; dy: number};
const DEALS: Deal[] = [
  {src: 'jahon/01', at: 112, from: {x: GRID[0].cx, y: GRID[0].cy, rot: GRID[0].rot, w: GW}, rot: -1, dx: 0, dy: 0},
  {src: 'jahon/04', at: 166, from: {x: 1500, y: 980, rot: 14, w: 1040}, rot: 1.2, dx: 6, dy: 4},
  {src: 'pvid/01', at: 230, from: {x: -480, y: 900, rot: -14, w: 1040}, rot: -1.1, dx: -4, dy: 2},
  {src: 'pvid/12', at: 284, from: {x: 1500, y: 980, rot: 14, w: 1040}, rot: 1, dx: 5, dy: 4},
  {src: 'gemini/01', at: 338, from: {x: -480, y: 900, rot: -14, w: 1040}, rot: -1.2, dx: -4, dy: 2},
  {src: 'gemini/06', at: 392, from: {x: 1500, y: 980, rot: 14, w: 1040}, rot: 1, dx: 5, dy: 4},
];
const ALL = Array.from(new Set([...HOOK_GRID, ...END_GRID, ...DEALS.map((d) => d.src)]));

const useAssets = () => {
  const [handle] = useState(() => delayRender('assets'));
  useEffect(() => {
    const images = ALL.map((s) => new Promise((resolve) => {
      const img = new Image(); img.onload = resolve; img.onerror = resolve; img.src = staticFile(`taqdimot/${s}.jpg`);
    }));
    Promise.all([
      document.fonts.load(`900 10px 'Fraunces'`, 'Qaysi fandan? Tarix Tibbiyot Informatika Telegramda qidiring'),
      document.fonts.load(`800 10px 'Manrope'`, 'Tayyor taqdimot buyurtma qiling @TaqdimotKerakBot ko‘ring'),
      ...images,
    ]).then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

const sp = (f: number, at: number, config = {damping: 15, stiffness: 130, mass: 0.8}) =>
  spring({frame: f - at, fps: 30, config});
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ---------- ground: ruled notebook paper in mustard, drifting slowly, with a few navy doodles at the edges ----------

const Ground: React.FC<{f: number}> = ({f}) => {
  const drift = (f * 0.45) % 64;
  const bob = (k: number) => 8 * Math.sin(f / 40 + k * 1.9);
  return (
    <AbsoluteFill style={{background: `linear-gradient(180deg, ${Y1} 0%, ${Y2} 100%)`}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: -64, bottom: -64, transform: `translateY(${-drift}px)`,
        backgroundImage: `repeating-linear-gradient(180deg, transparent 0 61px, ${RULE} 61px 64px)`}} />
      <div style={{position: 'absolute', left: 540 - 620 + 40 * Math.sin(f / 90), top: 530 - 620, width: 1240, height: 1240,
        borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,236,160,.75) 0%, rgba(255,236,160,0) 62%)'}} />
      <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
        <g stroke={NAVY} strokeWidth={6} fill="none" strokeLinecap="round" opacity={0.85}>
          <circle cx={968} cy={1650 + bob(1)} r={34} />
          <path d={`M 70 ${1730 + bob(2)} q 30 -26 60 0 t 60 0 t 60 0 t 60 0`} />
          <path d={`M ${990} ${130 + bob(3)} l 0 52 M ${964} ${156 + bob(3)} l 52 0`} />
          <path d={`M ${92} ${150 + bob(4)} l 30 30 M ${122} ${150 + bob(4)} l -30 30`} />
        </g>
        <g fill={NAVY} opacity={0.85}>
          <circle cx={1010} cy={1770 + bob(5)} r={9} />
          <circle cx={52} cy={1600 + bob(6)} r={8} />
        </g>
      </svg>
    </AbsoluteFill>
  );
};

// ---------- a slide card ----------

const Card: React.FC<{src: string; cx: number; cy: number; w: number; rot?: number; opacity?: number; scale?: number}> =
  ({src, cx, cy, w, rot = 0, opacity = 1, scale = 1}) => {
    const h = w * RATIO;
    const b = Math.max(4, w * 0.008);
    return (
      <div style={{position: 'absolute', left: cx - w / 2 - b, top: cy - h / 2 - b, width: w + 2 * b, height: h + 2 * b,
        transform: `rotate(${rot}deg) scale(${scale})`, opacity, background: WHITE, borderRadius: 14 + b, padding: b,
        boxShadow: `0 ${w * 0.03}px ${w * 0.06}px ${SHADOW}`}}>
        <Img src={staticFile(`taqdimot/${src}.jpg`)} style={{width: w, height: h, objectFit: 'cover', borderRadius: 12, display: 'block'}} />
      </div>
    );
  };

// Hook grid: four covers present on frame one with a small settle; at 112 the chosen one becomes the first deal and the
// other three fly out.
const HookGrid: React.FC<{f: number}> = ({f}) => {
  if (f > 132) return null;
  return (
    <>
      {HOOK_GRID.map((src, k) => {
        if (k === 0 && f >= DEALS[0].at) return null;
        const g = GRID[k];
        const settle = sp(f, k * 2, {damping: 12, stiffness: 160, mass: 0.6});
        const out = interpolate(f, [112, 128], [0, 1], clamp);
        const dirs = [[0, 0], [1, -0.5], [-1, 0.6], [1, 0.6]];
        return (
          <Card key={src} src={src} w={GW} rot={g.rot + out * dirs[k][0] * 20}
            cx={g.cx + out * dirs[k][0] * 700} cy={g.cy + out * dirs[k][1] * 600}
            scale={lerp(0.94, 1, settle)} opacity={1 - out * out} />
        );
      })}
    </>
  );
};

// Navy selection frame that hops between grid cards during the hook.
const Selector: React.FC<{f: number}> = ({f}) => {
  if (f < HOPS[0].at || f > 116) return null;
  let x = GRID[HOPS[0].k].cx; let y = GRID[HOPS[0].k].cy; let r = GRID[HOPS[0].k].rot;
  for (let i = 1; i < HOPS.length; i++) {
    const p = sp(f, HOPS[i].at, {damping: 16, stiffness: 170, mass: 0.6});
    const a = GRID[HOPS[i - 1].k]; const b = GRID[HOPS[i].k];
    if (f >= HOPS[i].at) { x = lerp(a.cx, b.cx, p); y = lerp(a.cy, b.cy, p); r = lerp(a.rot, b.rot, p); }
  }
  const appear = sp(f, HOPS[0].at, {damping: 12, stiffness: 180, mass: 0.6});
  const fade = interpolate(f, [104, 114], [1, 0], clamp);
  const w = GW + 44; const h = GW * RATIO + 44;
  return (
    <div style={{position: 'absolute', left: x - w / 2, top: y - h / 2, width: w, height: h, borderRadius: 26,
      border: `9px solid ${NAVY}`, transform: `rotate(${r}deg) scale(${lerp(1.15, 1, appear)})`, opacity: appear * fade}} />
  );
};

// Dealt slides: each lands at the hero position; only the newest two are drawn.
const Stack: React.FC<{f: number}> = ({f}) => {
  if (f < DEALS[0].at || f > END + 16) return null;
  const leave = interpolate(f, [END - 4, END + 12], [0, 1], clamp);
  return (
    <>
      {DEALS.map((d, i) => {
        if (f < d.at) return null;
        const next2 = DEALS[i + 2];
        if (next2 && f > next2.at + 14) return null;
        const p = sp(f, d.at, {damping: 17, stiffness: 120, mass: 0.9});
        const w = lerp(d.from.w, HERO.w, p);
        return (
          <Card key={d.src} src={d.src} w={w} rot={lerp(d.from.rot, d.rot, p) + leave * (i % 2 ? 6 : -6)}
            cx={lerp(d.from.x, HERO.cx + d.dx, p)} cy={lerp(d.from.y, HERO.cy + d.dy, p) + leave * 120}
            scale={1 - leave * 0.25} opacity={1 - leave} />
        );
      })}
    </>
  );
};

const EndGrid: React.FC<{f: number}> = ({f}) => {
  if (f < END) return null;
  return (
    <>
      {END_GRID.map((src, k) => {
        const p = sp(f, END + 2 + k * 3, {damping: 13, stiffness: 140, mass: 0.7});
        const g = GRID[k];
        return <Card key={src} src={src} w={GW} cx={g.cx} cy={g.cy + (1 - p) * 80} rot={g.rot + (1 - p) * (k % 2 ? 10 : -10)}
          scale={lerp(0.6, 1, p)} opacity={Math.min(1, p * 1.6)} />;
      })}
    </>
  );
};

// ---------- text ----------

const serif: React.CSSProperties = {fontFamily: SERIF, fontWeight: 900, letterSpacing: -2, lineHeight: 0.98, color: NAVY};
const sans: React.CSSProperties = {fontFamily: SANS, fontWeight: 800, letterSpacing: -1.5, lineHeight: 1.08, color: NAVY};

const showOut = (f: number, at: number) => interpolate(f, [at, at + 8], [0, 1], clamp);

const Offer: React.FC<{size?: number}> = ({size = 58}) => (
  <div style={{display: 'inline-block', marginTop: 34, padding: '18px 32px 22px', borderRadius: 24, background: NAVY,
    boxShadow: `0 16px 30px ${SHADOW}`}}>
    <div style={{...sans, fontSize: size, color: WHITE, letterSpacing: -1}}>Tayyor taqdimot</div>
    <div style={{...sans, fontSize: size, color: Y1, letterSpacing: -1}}>buyurtma qiling</div>
  </div>
);

const Hook: React.FC<{f: number}> = ({f}) => {
  if (f > HOOK_OUT + 10) return null;
  const o = showOut(f, HOOK_OUT);
  return (
    <div style={{position: 'absolute', left: 70, top: 880, width: 800, opacity: 1 - o, transform: `translateY(${o * 40}px)`}}>
      <div style={{...serif, fontSize: 182}}>Qaysi</div>
      <div style={{...serif, fontSize: 182}}>fandan?</div>
      <Offer />
    </div>
  );
};

const Block: React.FC<{f: number; k: number}> = ({f, k}) => {
  const b = BLOCKS[k];
  if (f < b.at || f > b.out + 10) return null;
  const tab = sp(f, b.at, {damping: 14, stiffness: 150, mass: 0.7});
  const line = interpolate(f, [b.at + 2, b.at + 9], [0, 1], clamp);
  const o = showOut(f, b.out);
  const tabSize = b.tab.length > 9 ? 104 : 124;
  return (
    <div style={{position: 'absolute', left: 70, top: 890, width: 800, opacity: 1 - o, transform: `translateY(${o * 40}px)`}}>
      <div style={{transform: `translateY(${(1 - tab) * -50}px)`, opacity: Math.min(1, tab * 2)}}>
        <div style={{display: 'inline-block', padding: '18px 40px 22px', background: NAVY, borderRadius: '30px 30px 0 0'}}>
          <div style={{...serif, fontSize: tabSize, color: WHITE, letterSpacing: -1.5}}>{b.tab}</div>
        </div>
        <div style={{height: 12, width: 800, background: NAVY, borderRadius: '0 6px 6px 6px'}} />
      </div>
      <div style={{marginTop: 40, opacity: line, transform: `translateY(${(1 - line) * 30}px)`}}>
        {b.lines.map((l) => <div key={l} style={{...sans, fontSize: 86}}>{l}</div>)}
      </div>
    </div>
  );
};

const ShareIcon: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size} viewBox="0 0 48 48">
    <path d="M27 9 L42 22 L27 35 L27 27 C17 27 10 30 6 39 C7 26 14 18 27 17 Z" fill={NAVY} />
  </svg>
);

const Ending: React.FC<{f: number}> = ({f}) => {
  if (f < END + 4) return null;
  const a = sp(f, END + 6, {damping: 14, stiffness: 140, mass: 0.7});
  const t = interpolate(f, [END + 10, END + 17], [0, 1], clamp);
  const s = sp(f, SHARE, {damping: 13, stiffness: 150, mass: 0.7});
  return (
    <div style={{position: 'absolute', left: 50, top: 892, width: 820}}>
      <div style={{padding: '30px 0 36px', borderRadius: 30, background: NAVY, textAlign: 'center',
        boxShadow: `0 18px 36px ${SHADOW}`, transform: `scale(${lerp(0.8, 1, a)})`, opacity: Math.min(1, a * 2)}}>
        <div style={{...sans, fontSize: 76, color: WHITE, letterSpacing: -1.2, lineHeight: 1}}>
          <span style={{color: Y1}}>@</span>TaqdimotKerakBot
        </div>
      </div>
      <div style={{...serif, fontSize: 92, marginTop: 34, marginLeft: 20, opacity: t, transform: `translateY(${(1 - t) * 24}px)`}}>
        Telegramda qidiring
      </div>
      <div style={{display: 'inline-flex', alignItems: 'center', gap: 22, marginTop: 44, marginLeft: 20, padding: '18px 34px 20px 26px',
        borderRadius: 30, background: WHITE, boxShadow: `0 14px 28px ${SHADOW}`,
        transform: `scale(${lerp(0.7, 1, s)}) rotate(${-1.5}deg)`, transformOrigin: 'left center', opacity: f < SHARE ? 0 : Math.min(1, s * 2)}}>
        <ShareIcon size={64} />
        <div style={{...sans, fontSize: 60, letterSpacing: -1}}><div>Kursdoshingizga</div><div>yuboring</div></div>
      </div>
    </div>
  );
};

const Video: React.FC = () => {
  useAssets();
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: Y2}}>
      <Ground f={f} />
      <HookGrid f={f} />
      <Selector f={f} />
      <Stack f={f} />
      <EndGrid f={f} />
      <Hook f={f} />
      {BLOCKS.map((_, k) => <Block key={k} f={f} k={k} />)}
      <Ending f={f} />
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 10, FRAMES - 30, FRAMES], [0, 0.27, 0.27, 0], clamp)} />
      {DEALS.slice(1).map((d) => (
        <Sequence key={d.src} from={d.at + 8}><Audio src={staticFile('audio/feltdrop.wav')} volume={0.22} /></Sequence>
      ))}
      <Sequence from={END}><Audio src={staticFile('audio/silk.wav')} volume={0.14} /></Sequence>
    </AbsoluteFill>
  );
};

const Cover: React.FC = () => {
  useAssets();
  return (
    <AbsoluteFill style={{background: Y2}}>
      <Ground f={0} />
      {HOOK_GRID.map((src, k) => <Card key={src} src={src} w={GW} cx={GRID[k].cx} cy={GRID[k].cy} rot={GRID[k].rot} />)}
      <div style={{position: 'absolute', left: 70, top: 880, width: 900}}>
        <div style={{...serif, fontSize: 182}}>Qaysi</div>
        <div style={{...serif, fontSize: 182}}>fandan?</div>
        <Offer />
        <div style={{...sans, fontSize: 52, marginTop: 30, letterSpacing: -0.8}}>@TaqdimotKerakBot</div>
      </div>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
