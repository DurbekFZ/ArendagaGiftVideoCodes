import '@fontsource/anton/400.css';
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, spring, staticFile,
  useCurrentFrame,
} from 'remotion';
import {clamp} from '../kit';
import type {CustomVideo} from './registry';

// "SLAYD OQIMI" — fifth @TaqdimotKerakBot video. The earlier four opened on still cards on quiet grounds; this one
// opens in motion. From frame one two tilted belts of real sample slides stream across the top half of a saturated
// vermilion ground in opposite directions, and they never stop during the hook. Below them, steady and large on clean
// ground: "Taqdimotingiz tayyormi?" with the plain offer in a lemon pill, "Tayyor taqdimot buyurtma qiling".
// At 4.3 s the belts rush off and one slide after another riffles in from the right to a large, readable hero
// (jahon, suv, marketing, pvid) under two short lines. The belts come back for the ending: @TaqdimotKerakBot on an
// ink card, "Telegramda qidiring", and a share line "Guruhdoshingizga ulashing".
const ID = 'V20261130b';
const COND = "'Anton', sans-serif";
const SANS = "'Manrope', sans-serif";

// Palette: background family vermilion (the coral of the marketing deck pushed to full saturation, complementary to
// the navy and teal of most decks so the slides pop); accent lemon (analogous warm); neutrals cream and ink.
const V1 = '#ff5c38';
const V2 = '#ec3f24';
const V3 = '#cf2c18';
const CREAM = '#fff4e6';
const INK = '#2a0d0a';
const LEMON = '#ffd84a';
const SHADOW = 'rgba(80,8,0,.42)';

const RATIO = 900 / 1600;
const FRAMES = 555; // 18.5 s
const HOOK_OUT = 128;
const MID_END = 384;
const END = 396;
const SHARE = 462;

const BLOCKS = [
  {at: 142, out: 252, lines: ['Slaydlar', 'matni bilan tayyor']},
  {at: 266, out: 380, lines: ['Botga kiring,', 'narxlarni ko‘ring']},
];

// Hook and ending belts. No gemini or chatgpt; no slides with real names (jahon/05, jahon/06, islom/03, islom/08);
// not pvid/02 or pvid/03. islom appears only as its unaltered title slide, with nothing drawn over it.
const BELT1 = ['jahon/01', 'quyosh/01', 'pvid/01', 'suv/01', 'marketing/01', 'islom/01', 'jahon/09', 'quyosh/03', 'pvid/06'];
const BELT2 = ['suv/02', 'marketing/03', 'jahon/07', 'pvid/11', 'quyosh/02', 'jahon/10', 'suv/03', 'pvid/14', 'marketing/02'];
const HEROES = [
  {src: 'jahon/04', at: 128},
  {src: 'suv/03', at: 198},
  {src: 'marketing/02', at: 258},
  {src: 'pvid/06', at: 322},
];
const HERO = {cx: 540, cy: 520, w: 1000};
const ALL = Array.from(new Set([...BELT1, ...BELT2, ...HEROES.map((h) => h.src)]));

const useAssets = () => {
  const [handle] = useState(() => delayRender('assets'));
  useEffect(() => {
    const images = ALL.map((s) => new Promise((resolve) => {
      const img = new Image(); img.onload = resolve; img.onerror = resolve; img.src = staticFile(`taqdimot/${s}.jpg`);
    }));
    Promise.all([
      document.fonts.load(`400 10px 'Anton'`, 'Taqdimotingiz tayyormi? Slaydlar Botga kiring narxlarni ko‘ring @TaqdimotKerakBot Telegramda qidiring'),
      document.fonts.load(`800 10px 'Manrope'`, 'Tayyor taqdimot buyurtma qiling Guruhdoshingizga ulashing matni bilan tayyor'),
      ...images,
    ]).then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

const sp = (f: number, at: number, config = {damping: 15, stiffness: 130, mass: 0.8}) =>
  spring({frame: f - at, fps: 30, config});
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ---------- ground: saturated vermilion with broad light bands sliding diagonally, never still ----------

const Ground: React.FC<{f: number}> = ({f}) => {
  const drift = (f * 2.2) % 240;
  return (
    <AbsoluteFill style={{background: `linear-gradient(170deg, ${V1} 0%, ${V2} 55%, ${V3} 100%)`}}>
      <div style={{position: 'absolute', left: -400, top: -400, width: 1880, height: 2720, transform: `translateX(${drift}px)`,
        backgroundImage: 'repeating-linear-gradient(115deg, rgba(255,214,190,.0) 0 120px, rgba(255,214,190,.075) 120px 240px)'}} />
      <div style={{position: 'absolute', left: 540 - 700, top: 560 - 700, width: 1400, height: 1400, borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(255,190,120,.45) 0%, rgba(255,190,120,0) 60%)'}} />
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 700,
        background: 'linear-gradient(180deg, rgba(120,10,0,0) 0%, rgba(120,10,0,.22) 100%)'}} />
    </AbsoluteFill>
  );
};

// ---------- a slide card ----------

const Card: React.FC<{src: string; cx: number; cy: number; w: number; rot?: number; opacity?: number}> =
  ({src, cx, cy, w, rot = 0, opacity = 1}) => {
    const h = w * RATIO;
    const b = Math.max(5, w * 0.009);
    return (
      <div style={{position: 'absolute', left: cx - w / 2 - b, top: cy - h / 2 - b, width: w + 2 * b, height: h + 2 * b,
        transform: `rotate(${rot}deg)`, opacity, background: CREAM, borderRadius: 12 + b, padding: b,
        boxShadow: `0 ${w * 0.035}px ${w * 0.07}px ${SHADOW}`}}>
        <Img src={staticFile(`taqdimot/${src}.jpg`)} style={{width: w, height: h, objectFit: 'cover', borderRadius: 12, display: 'block'}} />
      </div>
    );
  };

// A belt of slides moving sideways; `pos` is how far it has travelled (px). Tilted as a whole.
const BW = 560;
const STEP = BW + 40;
const Belt: React.FC<{slides: string[]; pos: number; cy: number; rot: number; opacity?: number; dy?: number}> =
  ({slides, pos, cy, rot, opacity = 1, dy = 0}) => {
    const L = slides.length * STEP;
    return (
      <div style={{position: 'absolute', left: -300, top: cy - 200 + dy, width: 1680, height: 400, transform: `rotate(${rot}deg)`, opacity}}>
        {slides.map((s, i) => {
          let x = (((i * STEP + pos) % L) + L) % L; // 0..L
          x -= STEP; // start one slot off the left edge
          if (x > 1680 + STEP) return null;
          return <Card key={s} src={s} w={BW} cx={x + BW / 2} cy={200} />;
        })}
      </div>
    );
  };

// Distance travelled by a belt: constant speed with a rush when it leaves (frames 116-140).
const travel = (f: number, speed: number) => f * speed + Math.max(0, f - 116) ** 2 * speed * 0.09;

const Belts: React.FC<{f: number}> = ({f}) => {
  if (f <= HOOK_OUT + 16) {
    const out = interpolate(f, [HOOK_OUT - 6, HOOK_OUT + 14], [0, 1], clamp);
    return (
      <>
        <Belt slides={BELT1} pos={-travel(f, 14) + 900} cy={375} rot={-6} opacity={1 - out} dy={-out * 120} />
        <Belt slides={BELT2} pos={travel(f, 14) + 300} cy={712} rot={-6} opacity={1 - out} dy={out * 120} />
      </>
    );
  }
  if (f >= MID_END) {
    const g = f - MID_END;
    const inn = sp(f, MID_END, {damping: 16, stiffness: 110, mass: 0.8});
    return (
      <>
        <Belt slides={BELT2} pos={-g * 9 + 1500} cy={375} rot={-6} opacity={Math.min(1, inn * 1.5)} dy={(1 - inn) * -160} />
        <Belt slides={BELT1} pos={g * 9 + 200} cy={712} rot={-6} opacity={Math.min(1, inn * 1.5)} dy={(1 - inn) * 160} />
      </>
    );
  }
  return null;
};

// Middle: each hero slide riffles in from the right; the previous one is pushed back to the left and fades.
const Heroes: React.FC<{f: number}> = ({f}) => {
  if (f < HEROES[0].at || f > MID_END + 14) return null;
  const leave = interpolate(f, [MID_END - 6, MID_END + 10], [0, 1], clamp);
  const float = 7 * Math.sin(f / 18);
  return (
    <>
      {HEROES.map((h, i) => {
        if (f < h.at) return null;
        const next = HEROES[i + 1];
        if (next && f > next.at + 22) return null;
        const p = sp(f, h.at, {damping: 16, stiffness: 120, mass: 0.85});
        const push = next ? sp(f, next.at, {damping: 18, stiffness: 120, mass: 0.8}) : 0;
        const w = lerp(760, HERO.w, p) * (1 - push * 0.14);
        const cx = lerp(1560, HERO.cx, p) - push * 360 - leave * 900;
        const cy = HERO.cy + float + push * 30;
        const rot = lerp(12, i % 2 ? 1.2 : -1.2, p) - push * 7 - leave * 10;
        return <Card key={h.src} src={h.src} w={w} cx={cx} cy={cy} rot={rot} opacity={(1 - push) * (1 - leave)} />;
      })}
    </>
  );
};

// ---------- text ----------

const cond: React.CSSProperties = {fontFamily: COND, fontWeight: 400, letterSpacing: 0.5, lineHeight: 1.1, color: CREAM,
  textShadow: `0 6px 0 rgba(120,10,0,.35)`};
const sans: React.CSSProperties = {fontFamily: SANS, fontWeight: 800, letterSpacing: -1.2, lineHeight: 1.1, color: INK};

const Offer: React.FC = () => (
  <div style={{display: 'inline-block', marginTop: 40, padding: '20px 34px 24px', borderRadius: 26, background: LEMON,
    boxShadow: `0 16px 30px ${SHADOW}`, transform: 'rotate(-1.5deg)', transformOrigin: 'left center'}}>
    <div style={{...sans, fontSize: 64}}>Tayyor taqdimot</div>
    <div style={{...sans, fontSize: 64}}>buyurtma qiling</div>
  </div>
);

const HookText: React.FC<{f: number}> = ({f}) => {
  if (f > HOOK_OUT + 10) return null;
  const o = interpolate(f, [HOOK_OUT, HOOK_OUT + 8], [0, 1], clamp);
  return (
    <div style={{position: 'absolute', left: 70, top: 935, width: 820, opacity: 1 - o, transform: `translateY(${o * 50}px)`}}>
      <div style={{...cond, fontSize: 140}}>Taqdimotingiz</div>
      <div style={{...cond, fontSize: 140}}>tayyormi?</div>
      <Offer />
    </div>
  );
};

const Block: React.FC<{f: number; k: number}> = ({f, k}) => {
  const b = BLOCKS[k];
  if (f < b.at || f > b.out + 10) return null;
  const i = sp(f, b.at, {damping: 15, stiffness: 160, mass: 0.7});
  const o = interpolate(f, [b.out, b.out + 8], [0, 1], clamp);
  return (
    <div style={{position: 'absolute', left: 70, top: 990, width: 820, opacity: Math.min(1, i * 2) * (1 - o),
      transform: `translateY(${(1 - i) * 60 + o * 50}px)`}}>
      <div style={{...cond, fontSize: 140}}>{b.lines[0]}</div>
      <div style={{display: 'inline-block', marginTop: 22, padding: '14px 30px 18px', borderRadius: 22, background: INK,
        boxShadow: `0 14px 28px ${SHADOW}`}}>
        <div style={{...sans, fontSize: 70, color: LEMON}}>{b.lines[1]}</div>
      </div>
    </div>
  );
};

const ShareIcon: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size} viewBox="0 0 48 48">
    <path d="M27 9 L42 22 L27 35 L27 27 C17 27 10 30 6 39 C7 26 14 18 27 17 Z" fill={INK} />
  </svg>
);

const Ending: React.FC<{f: number}> = ({f}) => {
  if (f < END) return null;
  const a = sp(f, END + 2, {damping: 14, stiffness: 140, mass: 0.7});
  const t = sp(f, END + 32, {damping: 15, stiffness: 150, mass: 0.7});
  const s = sp(f, SHARE, {damping: 13, stiffness: 150, mass: 0.7});
  return (
    <div style={{position: 'absolute', left: 60, top: 935, width: 820}}>
      <div style={{padding: '26px 0 32px', borderRadius: 30, background: INK, textAlign: 'center',
        boxShadow: `0 18px 36px ${SHADOW}`, transform: `scale(${lerp(0.8, 1, a)})`, opacity: Math.min(1, a * 2)}}>
        <div style={{...cond, fontSize: 88, letterSpacing: 1, textShadow: 'none', lineHeight: 1.05}}>
          <span style={{color: LEMON}}>@</span>TaqdimotKerakBot
        </div>
      </div>
      <div style={{...cond, fontSize: 124, marginTop: 22, marginLeft: 10, opacity: Math.min(1, t * 2), transform: `translateY(${(1 - t) * 30}px)`}}>
        <div>Telegramda</div><div>qidiring</div>
      </div>
      <div style={{display: 'inline-flex', alignItems: 'center', gap: 20, marginTop: 30, marginLeft: 10, padding: '18px 34px 20px 24px',
        borderRadius: 30, background: CREAM, boxShadow: `0 14px 28px ${SHADOW}`,
        transform: `scale(${lerp(0.7, 1, s)}) rotate(-1.5deg)`, transformOrigin: 'left center', opacity: f < SHARE ? 0 : Math.min(1, s * 2)}}>
        <ShareIcon size={58} />
        <div style={{...sans, fontSize: 52}}>Guruhdoshingizga ulashing</div>
      </div>
    </div>
  );
};

const Video: React.FC = () => {
  useAssets();
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: V2}}>
      <Ground f={f} />
      <Belts f={f} />
      <Heroes f={f} />
      <HookText f={f} />
      {BLOCKS.map((_, k) => <Block key={k} f={f} k={k} />)}
      <Ending f={f} />
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 8, FRAMES - 30, FRAMES], [0, 0.28, 0.28, 0], clamp)} />
      {HEROES.map((h) => (
        <Sequence key={h.src} from={h.at + 2}><Audio src={staticFile('audio/draft.wav')} volume={0.16} /></Sequence>
      ))}
      <Sequence from={MID_END}><Audio src={staticFile('audio/lift.wav')} volume={0.14} /></Sequence>
    </AbsoluteFill>
  );
};

const Cover: React.FC = () => {
  useAssets();
  return (
    <AbsoluteFill style={{background: V2}}>
      <Ground f={0} />
      <Belts f={0} />
      <div style={{position: 'absolute', left: 70, top: 935, width: 900}}>
        <div style={{...cond, fontSize: 140}}>Taqdimotingiz</div>
        <div style={{...cond, fontSize: 140}}>tayyormi?</div>
        <Offer />
        <div style={{...sans, fontSize: 50, marginTop: 26, color: CREAM}}>@TaqdimotKerakBot</div>
      </div>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
