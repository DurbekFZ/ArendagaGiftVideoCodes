import '@fontsource/rubik/800.css';
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, random, spring, staticFile,
  useCurrentFrame,
} from 'remotion';
import {clamp} from '../kit';
import type {CustomVideo} from './registry';

// "BIR TEGINISH" — eleventh @TaqdimotKerakBot video. One variable under test against the two minimal openings
// ("Qiyinmi?", "Dushanbaga"), whose first two seconds were a still frame: here a visual event happens inside the first
// second, as in "Ertaga" (where a real slide landed on an empty one at 1.3 s). Frame one: an empty slide I drew myself
// (cursor blinking in an empty title box, grey bars, an empty icon circle), the deadline question in very large type and
// the plain offer in one pill. At 0.5 s a sunflower tap lands on the empty slide and the real finished slide opens out of
// it in a circle (healthy/01) by 1.0 s. Every later slide arrives the same way: an empty one slides in, a tap, the real one
// opens (healthy 03, 08, 05, 09, 10). Blocks: "Matni ham yozilgan bo‘ladi", "Narxlarni botda bilib oling". Ending:
// @TaqdimotKerakBot on a cream card, "Telegramda qidiring".
// The deadline ("Ertaga", true: posted on a Sunday for a Monday) is the viewer's; nothing says when the work is delivered.
const ID = 'V20261206b';
const HEAD = "'Rubik', sans-serif";

// Palette from the healthy deck: background family deep forest green (the deck's own cover green); accent sunflower
// (the deck's apple icon, warm and split-complementary to green); neutrals cream and green ink. No extra hue: the slides
// bring their own icon colours.
const G1 = '#0d2c1f';
const G2 = '#15402c';
const G3 = '#1d5538';
const SUN = '#ffc83d';
const CREAM = '#fbf6e8';
const INK = '#0f2a1d';
const SHADOW = 'rgba(2,16,9,.55)';

const FRAMES = 570; // 19.0 s

const SL_W = 940;
const SL_H = Math.round((SL_W * 901) / 1600); // 529
const SL_L = 70;
const SL_T = 236;

// at: the frame the empty slide is in place (0 for the first), tap: the tap, the real slide opens over OPEN frames.
const SLIDES = [
  {src: 'healthy/01', at: 0, tap: 10, tx: 0.72, ty: 0.46},
  {src: 'healthy/03', at: 74, tap: 84, tx: 0.3, ty: 0.55},
  {src: 'healthy/08', at: 150, tap: 160, tx: 0.62, ty: 0.42},
  {src: 'healthy/05', at: 222, tap: 232, tx: 0.38, ty: 0.5},
  {src: 'healthy/09', at: 296, tap: 306, tx: 0.66, ty: 0.58},
  {src: 'healthy/10', at: 362, tap: 372, tx: 0.45, ty: 0.45},
];
const SWAP = 16; // frames for the outgoing / incoming slide
const OPEN = 12; // frames for the circle to open

const OPEN_OUT = 134;
const BLOCKS = [
  {at: 148, out: 264, lines: ['Matni ham', 'yozilgan', 'bo‘ladi'], hi: 1},
  {at: 278, out: 382, lines: ['Narxlarni', 'botda', 'bilib oling'], hi: 1},
];
const END = 394;
const TG = 414;

const useAssets = () => {
  const [handle] = useState(() => delayRender('assets'));
  useEffect(() => {
    const images = SLIDES.map((s) => new Promise((resolve) => {
      const img = new Image(); img.onload = resolve; img.onerror = resolve; img.src = staticFile(`taqdimot/${s.src}.jpg`);
    }));
    Promise.all([
      document.fonts.load(`800 10px 'Rubik'`, 'Ertaga taqdimot kerakmi? Tayyor buyurtma qiling Matni ham yozilgan bo‘ladi Narxlarni botda bilib oling @TaqdimotKerakBot Telegramda qidiring'),
      ...images,
    ]).then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

const sp = (f: number, at: number, config = {damping: 16, stiffness: 150, mass: 0.75}) =>
  spring({frame: f - at, fps: 30, config});
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

// ---------- background: forest green, slow rays from the top left, a warm glow behind the slide, dust ----------

const DUST = new Array(40).fill(0).map((_, i) => ({
  x: random(`hx${i}`) * 1080, y: random(`hy${i}`) * 1920, r: 1.5 + random(`hr${i}`) * 2.5, s: 0.2 + random(`hs${i}`) * 0.4,
  tw: random(`ht${i}`) * 6,
}));

const Background: React.FC<{f: number}> = ({f}) => (
  <AbsoluteFill style={{background: `linear-gradient(165deg, ${G3} 0%, ${G2} 45%, ${G1} 100%)`, overflow: 'hidden'}}>
    <div style={{position: 'absolute', left: -1400, top: -1400, width: 2800, height: 2800,
      transform: `rotate(${f * 0.05}deg)`,
      background: `repeating-conic-gradient(from 0deg, rgba(251,246,232,.055) 0deg 5deg, rgba(251,246,232,0) 5deg 14deg)`,
      maskImage: 'radial-gradient(circle, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 62%)',
      WebkitMaskImage: 'radial-gradient(circle, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 62%)'}} />
    <div style={{position: 'absolute', left: 40 + Math.sin(f / 80) * 30, top: 120, width: 1000, height: 780, borderRadius: '50%',
      background: 'radial-gradient(ellipse, rgba(255,200,61,.20) 0%, rgba(255,200,61,0) 65%)'}} />
    <div style={{position: 'absolute', left: 300 + Math.cos(f / 95) * 40, top: 1350, width: 1100, height: 900, borderRadius: '50%',
      background: 'radial-gradient(ellipse, rgba(60,150,100,.35) 0%, rgba(60,150,100,0) 65%)'}} />
    {DUST.map((d, i) => (
      <div key={i} style={{position: 'absolute', left: d.x, top: ((d.y - f * d.s) % 1920 + 1920) % 1920, width: d.r * 2, height: d.r * 2,
        borderRadius: '50%', background: CREAM, opacity: 0.12 + 0.12 * Math.sin(f / 20 + d.tw)}} />
    ))}
  </AbsoluteFill>
);

// ---------- the empty slide, drawn: what the viewer starts from ----------

const Blank: React.FC<{f: number}> = ({f}) => {
  const blink = Math.floor(f / 14) % 2 === 0 ? 1 : 0;
  return (
    <div style={{position: 'absolute', inset: 0, background: '#f3f1ea', borderRadius: 10, overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 56, top: 64, width: 420, height: 104, borderRadius: 12, border: '4px dashed #c9cdc3'}}>
        <div style={{position: 'absolute', left: 26, top: 20, width: 7, height: 64, background: INK, opacity: blink}} />
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} style={{position: 'absolute', left: 56, top: 226 + i * 54, width: [380, 330, 250][i], height: 22,
          borderRadius: 11, background: '#e3e3da'}} />
      ))}
      <div style={{position: 'absolute', left: 560, top: 92, width: 300, height: 300, borderRadius: '50%',
        border: '4px dashed #c9cdc3'}} />
      <div style={{position: 'absolute', left: 692, top: 222, width: 36, height: 36}}>
        <div style={{position: 'absolute', left: 15, top: 0, width: 6, height: 36, borderRadius: 3, background: '#c9cdc3'}} />
        <div style={{position: 'absolute', left: 0, top: 15, width: 36, height: 6, borderRadius: 3, background: '#c9cdc3'}} />
      </div>
    </div>
  );
};

// One slide card: the empty one underneath, the real one opening out of the tap point in a circle.
const Card: React.FC<{f: number; s: typeof SLIDES[number]; still?: boolean}> = ({f, s, still}) => {
  const t = still ? 1 : interpolate(f, [s.tap + 2, s.tap + 2 + OPEN], [0, 1], clamp);
  const r = ease(t) * 1150;
  const px = s.tx * SL_W;
  const py = s.ty * SL_H;
  const tapAge = f - s.tap;
  const ring = interpolate(tapAge, [0, 16], [0, 1], clamp);
  // a small settle after the slide opens
  const settle = still ? 1 : interpolate(f, [s.tap + 2 + OPEN, s.tap + 2 + OPEN + 5, s.tap + 2 + OPEN + 12], [1, 1.018, 1], clamp);
  return (
    <div style={{position: 'absolute', left: 0, top: 0, width: SL_W, height: SL_H, borderRadius: 16, background: '#fff', padding: 8,
      boxSizing: 'border-box', boxShadow: `0 30px 60px ${SHADOW}`, transform: `scale(${settle})`}}>
      <div style={{position: 'relative', width: '100%', height: '100%', borderRadius: 10, overflow: 'hidden'}}>
        {t < 1 && <Blank f={f} />}
        {t > 0 && (
          <Img src={staticFile(`taqdimot/${s.src}.jpg`)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%',
            objectFit: 'cover', clipPath: t < 1 ? `circle(${r}px at ${px}px ${py}px)` : undefined}} />
        )}
        {t > 0 && t < 1 && (
          <div style={{position: 'absolute', left: px - r, top: py - r, width: r * 2, height: r * 2, borderRadius: '50%',
            border: `10px solid ${SUN}`, boxSizing: 'border-box', opacity: 1 - t * 0.6}} />
        )}
      </div>
      {!still && tapAge >= -4 && tapAge < 20 && (
        <>
          {/* the tap: a sunflower dot pressing in, a ring going out */}
          <div style={{position: 'absolute', left: 8 + px - 34, top: 8 + py - 34, width: 68, height: 68, borderRadius: '50%',
            background: SUN, boxShadow: `0 0 0 6px rgba(255,200,61,.35)`,
            transform: `scale(${interpolate(tapAge, [-4, 0, 3, 10], [0.4, 1.1, 0.8, 0], clamp)})`}} />
          <div style={{position: 'absolute', left: 8 + px - 60, top: 8 + py - 60, width: 120, height: 120, borderRadius: '50%',
            border: `6px solid ${SUN}`, boxSizing: 'border-box', opacity: (1 - ring) * (tapAge >= 0 ? 1 : 0),
            transform: `scale(${0.4 + ring * 1.8})`}} />
        </>
      )}
    </div>
  );
};

const Deck: React.FC<{f: number}> = ({f}) => {
  // at the end the deck lifts a little to make room for the bot card
  const e = sp(f, END, {damping: 18, stiffness: 110, mass: 0.9});
  return (
    <div style={{position: 'absolute', left: SL_L, top: SL_T, width: SL_W, height: SL_H,
      transform: `translateY(${-e * 10}px) scale(${1 - e * 0.04})`, transformOrigin: '50% 0%'}}>
      {SLIDES.map((s, i) => {
        const next = SLIDES[i + 1];
        if (f < s.at - SWAP - 2) return null;
        if (next && f > next.at + 2) return null;
        // incoming from the right, outgoing to the left
        const inT = i === 0 ? 1 : easeOut(interpolate(f, [s.at - SWAP, s.at], [0, 1], clamp));
        const outT = next ? ease(interpolate(f, [next.at - SWAP, next.at], [0, 1], clamp)) : 0;
        const x = (1 - inT) * 1120 - outT * 1160;
        const rot = (1 - inT) * 5 - outT * 5;
        return (
          <div key={s.src} style={{position: 'absolute', left: 0, top: 0, width: SL_W, height: SL_H,
            transform: `translateX(${x}px) rotate(${rot}deg)`, zIndex: i}}>
            <Card f={f} s={s} />
          </div>
        );
      })}
    </div>
  );
};

// ---------- type ----------

const head: React.CSSProperties = {fontFamily: HEAD, fontWeight: 800, color: CREAM, letterSpacing: -2, lineHeight: 1.04};

const Pill: React.FC<{lines: string[]; size: number}> = ({lines, size}) => (
  <div style={{display: 'inline-block', background: SUN, borderRadius: 26, padding: `${size * 0.28}px ${size * 0.5}px ${size * 0.32}px`,
    boxShadow: `0 16px 30px ${SHADOW}`}}>
    {lines.map((l) => (
      <div key={l} style={{fontFamily: HEAD, fontWeight: 800, fontSize: size, color: INK, letterSpacing: -1, lineHeight: 1.12,
        whiteSpace: 'nowrap'}}>{l}</div>
    ))}
  </div>
);

const Opening: React.FC<{f: number}> = ({f}) => {
  const out = interpolate(f, [OPEN_OUT, OPEN_OUT + 10], [0, 1], clamp);
  if (f > OPEN_OUT + 12) return null;
  return (
    <div style={{position: 'absolute', left: 70, top: 838, width: 800, opacity: 1 - out, transform: `translateX(${-out * 80}px)`}}>
      <div style={{...head, fontSize: 132}}>
        <span style={{color: SUN}}>Ertaga</span><br />taqdimot<br />kerakmi?
      </div>
      <div style={{marginTop: 40}}><Pill lines={['Tayyor taqdimot', 'buyurtma qiling']} size={58} /></div>
    </div>
  );
};

const Block: React.FC<{f: number; at: number; out: number; lines: string[]; hi: number}> = ({f, at, out, lines, hi}) => {
  if (f < at - 2 || f > out + 14) return null;
  const leave = interpolate(f, [out, out + 10], [0, 1], clamp);
  return (
    <div style={{position: 'absolute', left: 70, top: 880, width: 800, opacity: 1 - leave, transform: `translateX(${-leave * 80}px)`}}>
      {lines.map((l, i) => {
        const a = sp(f, at + i * 4);
        return (
          <div key={l} style={{...head, fontSize: 120, whiteSpace: 'nowrap', color: i === hi ? SUN : CREAM,
            opacity: Math.min(1, a * 1.6), transform: `translateX(${(1 - a) * 120}px)`}}>{l}</div>
        );
      })}
    </div>
  );
};

const BotCard: React.FC<{size?: number}> = ({size = 70}) => (
  <div style={{display: 'inline-block', background: CREAM, borderRadius: 30, padding: '30px 40px 34px',
    boxShadow: `0 20px 40px ${SHADOW}`}}>
    <div style={{fontFamily: HEAD, fontWeight: 800, fontSize: size, color: INK, letterSpacing: -1.5, whiteSpace: 'nowrap'}}>
      <span style={{color: '#d99a00'}}>@</span>TaqdimotKerakBot
    </div>
  </div>
);

const Ending: React.FC<{f: number}> = ({f}) => {
  if (f < END) return null;
  const a = sp(f, END + 2);
  const b = sp(f, TG);
  return (
    <>
      <div style={{position: 'absolute', left: 70, top: 852, opacity: Math.min(1, a * 2), transform: `scale(${0.86 + a * 0.14})`,
        transformOrigin: '0% 50%'}}>
        <BotCard />
      </div>
      <div style={{position: 'absolute', left: 70, top: 1056, opacity: Math.min(1, b * 1.6), transform: `translateX(${(1 - b) * 120}px)`}}>
        <div style={{...head, fontSize: 124}}>Telegramda<br /><span style={{color: SUN}}>qidiring</span></div>
      </div>
    </>
  );
};

const Video: React.FC = () => {
  useAssets();
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: G2}}>
      <Background f={f} />
      <Deck f={f} />
      <Opening f={f} />
      {BLOCKS.map((b) => <Block key={b.at} f={f} {...b} />)}
      <Ending f={f} />
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 10, FRAMES - 30, FRAMES], [0, 0.28, 0.28, 0], clamp)} />
      {SLIDES.map((s, i) => (
        <Sequence key={s.src} from={s.tap}><Audio src={staticFile('audio/magnet.wav')} volume={i === 0 ? 0.22 : 0.12} /></Sequence>
      ))}
      <Sequence from={END}><Audio src={staticFile('audio/silk.wav')} volume={0.12} /></Sequence>
    </AbsoluteFill>
  );
};

// ---------- cover: the real slide opened out of an empty one, the offer in plain words ----------

const Cover: React.FC = () => {
  useAssets();
  return (
    <AbsoluteFill style={{background: G2}}>
      <Background f={60} />
      {/* the empty slide peeks out behind the real one: before and after */}
      <div style={{position: 'absolute', left: SL_L, top: SL_T + 40, width: SL_W, height: SL_H,
        transform: 'rotate(-5deg) translate(-30px, 18px) scale(.94)', borderRadius: 16, background: '#fff', padding: 8,
        boxSizing: 'border-box', boxShadow: `0 20px 40px ${SHADOW}`}}>
        <div style={{position: 'relative', width: '100%', height: '100%', borderRadius: 10, overflow: 'hidden'}}><Blank f={0} /></div>
      </div>
      <div style={{position: 'absolute', left: SL_L, top: SL_T + 40, width: SL_W, height: SL_H, transform: 'rotate(1.5deg)'}}>
        <Card f={0} s={SLIDES[0]} still />
      </div>
      <div style={{position: 'absolute', left: 70, top: 880, width: 900}}>
        <div style={{...head, fontSize: 132}}><span style={{color: SUN}}>Ertaga</span><br />taqdimot<br />kerakmi?</div>
        <div style={{marginTop: 40}}><Pill lines={['Tayyor taqdimot', 'buyurtma qiling']} size={60} /></div>
      </div>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
