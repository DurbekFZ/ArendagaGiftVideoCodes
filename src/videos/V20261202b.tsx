import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, spring, staticFile,
  useCurrentFrame,
} from 'remotion';
import {clamp} from '../kit';
import type {CustomVideo} from './registry';

// "ERTAGA" — seventh @TaqdimotKerakBot video. Every earlier one opened on a slide or on words about presentations.
// This one opens on the viewer's own situation, drawn flat: a calendar reminder "Ertaga: taqdimot" and an empty slide
// with a blinking cursor, with the plain offer under it from frame one ("Tayyor taqdimot buyurtma qiling"). At 1.3 s a
// real finished slide lands on the empty one, then more, building a pile of real work (suv, marketing). Blocks:
// "Slaydlar matni bilan tayyor", "Botga kiring, narxlarni ko‘ring". Ending: three slides in a fan, @TaqdimotKerakBot on
// a navy card, "Telegramda qidiring", "Bu videoni sinfdoshingizga yuboring".
// "Ertaga" describes the viewer's deadline only; nothing says or implies when the service delivers.
const ID = 'V20261202b';
const HEAD = "'Unbounded', sans-serif";
const SANS = "'Manrope', sans-serif";

// Palette: background family cobalt (analogous to the suv deck's blues); accent coral (the marketing deck's coral,
// complementary to the blue); neutrals cool white and navy ink. No extra hue: the slides bring their own colour.
const C1 = '#3360e0';
const C2 = '#2447bd';
const C3 = '#18318e';
const CORAL = '#ff7d5e';
const WHITE = '#f6f8ff';
const INK = '#0d1a4b';
const GREY = '#c9d0e4';
const SHADOW = 'rgba(6,14,52,.45)';

const FRAMES = 576; // 19.2 s
const SW = 860; // slide width in the pile
const SH = Math.round((SW * 9) / 16);
const PILE = {cx: 540, cy: 372 + SH / 2};

// Slides landing on the pile. suv and marketing: no "haqiqiy" beside them.
const DROPS = [
  {src: 'suv/01', at: 40, rot: 0, dx: 0, dy: 0},
  {src: 'suv/03', at: 84, rot: -2.2, dx: -8, dy: 6},
  {src: 'suv/02', at: 152, rot: 1.8, dx: 10, dy: -4},
  {src: 'marketing/01', at: 204, rot: -1.4, dx: -6, dy: 4},
  {src: 'marketing/02', at: 284, rot: 2.2, dx: 8, dy: 2},
  {src: 'marketing/03', at: 336, rot: -1.6, dx: -4, dy: -6},
];
const END = 396;
const TG = 428;
const SHARE = 466;
// The fan at the end: which dropped slides spread, and where to.
const FAN: Record<string, {x: number; rot: number; z: number}> = {
  'suv/01': {x: -236, rot: -8, z: 0},
  'marketing/01': {x: 236, rot: 8, z: 1},
  'marketing/03': {x: 0, rot: 0, z: 2},
};
const ALL = DROPS.map((d) => d.src);

const OPEN_OUT = 132;
const BLOCKS = [
  {at: 146, out: 262, lines: ['Slaydlar', 'matni bilan tayyor']},
  {at: 278, out: 388, lines: ['Botga kiring,', 'narxlarni ko‘ring']},
];

const useAssets = () => {
  const [handle] = useState(() => delayRender('assets'));
  useEffect(() => {
    const images = ALL.map((s) => new Promise((resolve) => {
      const img = new Image(); img.onload = resolve; img.onerror = resolve; img.src = staticFile(`taqdimot/${s}.jpg`);
    }));
    Promise.all([
      document.fonts.load(`700 10px 'Unbounded'`, 'Tayyor taqdimot Slaydlar Botga kiring, @TaqdimotKerakBot Telegramda qidiring'),
      document.fonts.load(`800 10px 'Manrope'`, 'buyurtma qiling matni bilan tayyor narxlarni ko‘ring Ertaga: taqdimot DEK 3 Bu videoni sinfdoshingizga yuboring'),
      document.fonts.load(`500 10px 'Manrope'`, '09:00 Kalendar'),
      ...images,
    ]).then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

const sp = (f: number, at: number, config = {damping: 15, stiffness: 140, mass: 0.8}) =>
  spring({frame: f - at, fps: 30, config});
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ---------- ground: cobalt, two slow glows, a large tonal calendar grid drifting upwards ----------

const Ground: React.FC<{f: number}> = ({f}) => {
  const cell = 150;
  const drift = (f * 0.5) % cell;
  const cols = 9;
  const rows = 16;
  return (
    <AbsoluteFill style={{background: `linear-gradient(170deg, ${C1} 0%, ${C2} 52%, ${C3} 100%)`, overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: -260 + Math.sin(f / 70) * 60, top: 1100 + Math.cos(f / 80) * 50, width: 900, height: 900,
        borderRadius: '50%', background: 'radial-gradient(circle, rgba(120,160,255,.38) 0%, rgba(120,160,255,0) 70%)'}} />
      <div style={{position: 'absolute', left: 520 + Math.cos(f / 90) * 50, top: -240 + Math.sin(f / 75) * 40, width: 820, height: 820,
        borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,125,94,.16) 0%, rgba(255,125,94,0) 70%)'}} />
      <div style={{position: 'absolute', left: -110, top: -cell - drift, width: cols * cell, height: rows * cell,
        transform: 'rotate(-8deg)', transformOrigin: '50% 50%'}}>
        {Array.from({length: rows * cols}, (_, i) => {
          const r = Math.floor(i / cols);
          const c = i % cols;
          const day = ((r * cols + c) % 31) + 1;
          return (
            <div key={i} style={{position: 'absolute', left: c * cell, top: r * cell, width: cell - 10, height: cell - 10,
              borderRadius: 22, border: '2px solid rgba(255,255,255,.07)', boxSizing: 'border-box'}}>
              <div style={{position: 'absolute', left: 16, top: 10, fontFamily: SANS, fontWeight: 800, fontSize: 30,
                color: 'rgba(255,255,255,.08)'}}>{day}</div>
            </div>
          );
        })}
      </div>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 40%, rgba(0,0,0,0) 45%, rgba(8,16,60,.35) 100%)'}} />
    </AbsoluteFill>
  );
};

// ---------- the reminder: a calendar notification ----------

const Reminder: React.FC<{f: number; y?: number; still?: boolean}> = ({f, y = 232, still}) => {
  // a short buzz at the start, then rest; it leaves upwards when the opening ends
  const buzz = still ? 0 : Math.sin(f * 2.4) * interpolate(f, [2, 24], [10, 0], clamp);
  const out = still ? 0 : interpolate(f, [OPEN_OUT - 4, OPEN_OUT + 10], [0, 1], clamp);
  return (
    <div style={{position: 'absolute', left: 70, top: y - out * 260, width: 940, height: 118, borderRadius: 34,
      background: 'rgba(246,248,255,.96)', boxShadow: `0 18px 40px ${SHADOW}`, display: 'flex', alignItems: 'center',
      transform: `translateX(${buzz}px)`, opacity: 1 - out}}>
      <div style={{marginLeft: 22, width: 76, height: 80, borderRadius: 16, overflow: 'hidden', background: '#fff',
        boxShadow: '0 0 0 2px #e3e7f3'}}>
        <div style={{height: 26, background: CORAL, color: '#fff', fontFamily: SANS, fontWeight: 800, fontSize: 17,
          letterSpacing: 2, textAlign: 'center', lineHeight: '26px'}}>DEK</div>
        <div style={{fontFamily: SANS, fontWeight: 800, fontSize: 42, color: INK, textAlign: 'center', lineHeight: '52px'}}>3</div>
      </div>
      <div style={{marginLeft: 26, fontFamily: SANS, fontWeight: 800, fontSize: 54, color: INK, letterSpacing: -1}}>
        Ertaga: taqdimot
      </div>
      <div style={{marginLeft: 'auto', marginRight: 34, fontFamily: SANS, fontWeight: 500, fontSize: 32, color: '#6b7697'}}>09:00</div>
    </div>
  );
};

// ---------- the empty slide the viewer starts from ----------

const BlankSlide: React.FC<{f: number}> = ({f}) => {
  const blink = Math.floor(f / 15) % 2 === 0 ? 1 : 0;
  return (
    <div style={{position: 'absolute', left: 0, top: 0, width: SW, height: SH, background: '#ffffff', borderRadius: 12}}>
      <div style={{position: 'absolute', left: 64, top: 70, width: 560, height: 110, borderRadius: 10,
        border: `4px dashed ${GREY}`}}>
        <div style={{position: 'absolute', left: 28, top: 22, width: 7, height: 64, background: INK, opacity: blink}} />
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} style={{position: 'absolute', left: 64, top: 236 + i * 58, width: [600, 520, 380][i], height: 22,
          borderRadius: 11, background: '#eef1f8'}} />
      ))}
      <div style={{position: 'absolute', right: 40, bottom: 28, fontFamily: SANS, fontWeight: 500, fontSize: 22, color: '#b4bbd0'}}>1 / 1</div>
    </div>
  );
};

const Framed: React.FC<{src: string}> = ({src}) => (
  <div style={{width: SW, height: SH, borderRadius: 14, background: '#fff', padding: 8, boxSizing: 'border-box'}}>
    <Img src={staticFile(`taqdimot/${src}.jpg`)} style={{width: SW - 16, height: SH - 16, objectFit: 'cover', borderRadius: 8, display: 'block'}} />
  </div>
);

// ---------- the pile: real slides landing on the empty one, spreading into a fan at the end ----------

const Pile: React.FC<{f: number}> = ({f}) => {
  const e = sp(f, END, {damping: 18, stiffness: 110, mass: 0.9});
  const scale = lerp(1, 0.6, e);
  const cy = lerp(PILE.cy, 468, e);
  const landed = DROPS.filter((d) => f >= d.at);
  return (
    <div style={{position: 'absolute', left: PILE.cx, top: cy, width: 0, height: 0}}>
      {/* the empty slide sits at the bottom of the pile */}
      <div style={{position: 'absolute', left: -SW / 2, top: -SH / 2, width: SW, height: SH,
        transform: `scale(${scale})`, boxShadow: `0 24px 50px ${SHADOW}`, borderRadius: 12,
        opacity: interpolate(e, [0, 0.4], [1, 0], clamp)}}>
        <BlankSlide f={f} />
      </div>
      {landed.map((d, i) => {
        const land = sp(f, d.at, {damping: 16, stiffness: 170, mass: 0.7});
        const drop = 1 - land;
        const fan = FAN[d.src];
        const isTop = i === landed.length - 1;
        // slides not in the fan fade as the fan opens; those in it move to their places
        const rot = lerp(d.rot, fan ? fan.rot : d.rot, e);
        const x = lerp(d.dx, fan ? fan.x / scale : d.dx, e);
        const y = lerp(d.dy, fan ? Math.abs(fan.rot) * 4 / scale : d.dy, e);
        const op = fan ? 1 : 1 - interpolate(e, [0, 0.5], [0, 1], clamp);
        return (
          <div key={d.src} style={{position: 'absolute', left: -SW / 2, top: -SH / 2, width: SW, height: SH,
            zIndex: fan && e > 0.5 ? 10 + fan.z : i,
            opacity: op * interpolate(land, [0, 0.25], [0, 1], clamp),
            transform: `scale(${scale}) translate(${x}px, ${y - drop * 90}px) rotate(${rot + drop * 3}deg) scale(${1 + drop * 0.2})`,
            boxShadow: `0 ${isTop ? 26 : 10}px ${isTop ? 54 : 22}px ${SHADOW}`, borderRadius: 14}}>
            <Framed src={d.src} />
          </div>
        );
      })}
    </div>
  );
};

// ---------- type ----------

const head: React.CSSProperties = {fontFamily: HEAD, fontWeight: 700, color: WHITE, letterSpacing: -2, lineHeight: 1.08};
const sans: React.CSSProperties = {fontFamily: SANS, fontWeight: 800, letterSpacing: -1, lineHeight: 1.1, color: INK};

const Pill: React.FC<{text: string; size: number; bg?: string; color?: string}> = ({text, size, bg = CORAL, color = INK}) => (
  <div style={{display: 'inline-block', background: bg, borderRadius: 22, padding: `${size * 0.2}px ${size * 0.42}px ${size * 0.26}px`,
    boxShadow: `0 14px 28px ${SHADOW}`}}>
    <div style={{...sans, fontSize: size, color}}>{text}</div>
  </div>
);

const Opening: React.FC<{f: number}> = ({f}) => {
  const out = interpolate(f, [OPEN_OUT, OPEN_OUT + 10], [0, 1], clamp);
  return (
    <div style={{position: 'absolute', left: 70, top: 952, width: 820, opacity: 1 - out, transform: `translateY(${out * 50}px)`}}>
      <div style={{...head, fontSize: 112}}>Tayyor<br />taqdimot</div>
      <div style={{marginTop: 34}}><Pill text="buyurtma qiling" size={66} /></div>
    </div>
  );
};

const Block: React.FC<{f: number; at: number; out: number; lines: string[]}> = ({f, at, out, lines}) => {
  if (f < at - 2 || f > out + 14) return null;
  const leave = interpolate(f, [out, out + 10], [0, 1], clamp);
  return (
    <div style={{position: 'absolute', left: 70, top: 982, width: 820, opacity: 1 - leave, transform: `translateY(${leave * 50}px)`}}>
      {lines.map((l, i) => {
        const a = sp(f, at + i * 5);
        return (
          <div key={i} style={{opacity: Math.min(1, a * 1.6), transform: `translateY(${(1 - a) * 70}px)`, marginTop: i ? 26 : 0}}>
            {i === 0 ? <div style={{...head, fontSize: 104}}>{l}</div> : <Pill text={l} size={64} />}
          </div>
        );
      })}
    </div>
  );
};

const Ending: React.FC<{f: number}> = ({f}) => {
  const a = sp(f, END + 4);
  const b = sp(f, TG);
  const c = sp(f, SHARE);
  if (f < END) return null;
  return (
    <>
      <div style={{position: 'absolute', left: 60, top: 700, width: 960, height: 138, borderRadius: 32, background: INK,
        boxShadow: `0 20px 40px ${SHADOW}`, display: 'flex', alignItems: 'center', justifyContent: 'center',
        opacity: Math.min(1, a * 2), transform: `scale(${lerp(0.85, 1, a)})`}}>
        <div style={{...head, fontSize: 62, letterSpacing: -1.5}}><span style={{color: CORAL}}>@</span>TaqdimotKerakBot</div>
      </div>
      <div style={{position: 'absolute', left: 70, top: 900, opacity: Math.min(1, b * 1.6), transform: `translateY(${(1 - b) * 60}px)`}}>
        <div style={{...head, fontSize: 96}}>Telegramda<br />qidiring</div>
      </div>
      <div style={{position: 'absolute', left: 70, top: 1188, width: 800, opacity: Math.min(1, c * 1.6),
        transform: `translateY(${(1 - c) * 60}px)`}}>
        <div style={{display: 'inline-flex', alignItems: 'center', background: WHITE, borderRadius: 28, padding: '22px 34px 24px 26px',
          boxShadow: `0 14px 28px ${SHADOW}`}}>
          <svg width="74" height="74" viewBox="0 0 74 74" style={{flexShrink: 0}}>
            <circle cx="37" cy="37" r="37" fill={CORAL} />
            <path d="M22 39 L50 26 L44 52 L36 42 Z" fill={INK} />
            <path d="M36 42 L50 26" stroke={CORAL} strokeWidth="3" />
          </svg>
          <div style={{...sans, fontSize: 48, marginLeft: 24}}>Bu videoni<br />sinfdoshingizga yuboring</div>
        </div>
      </div>
    </>
  );
};

const Video: React.FC = () => {
  useAssets();
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: C2}}>
      <Ground f={f} />
      {f < OPEN_OUT + 14 && <Reminder f={f} />}
      <Pile f={f} />
      {f < OPEN_OUT + 12 && <Opening f={f} />}
      {BLOCKS.map((b) => <Block key={b.at} f={f} {...b} />)}
      <Ending f={f} />
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 12, FRAMES - 30, FRAMES], [0, 0.28, 0.28, 0], clamp)} />
      {DROPS.map((d, i) => (
        <Sequence key={d.src} from={d.at + 4}><Audio src={staticFile('audio/feltdrop.wav')} volume={i === 0 ? 0.2 : 0.11} /></Sequence>
      ))}
      <Sequence from={END}><Audio src={staticFile('audio/swipe.wav')} volume={0.12} /></Sequence>
    </AbsoluteFill>
  );
};

// ---------- cover: the reminder, a real slide landed on the empty one, the offer in plain words ----------

const Cover: React.FC = () => {
  useAssets();
  return (
    <AbsoluteFill style={{background: C2}}>
      <Ground f={40} />
      <Reminder f={0} y={300} still />
      <div style={{position: 'absolute', left: PILE.cx, top: 450 + SH / 2, width: 0, height: 0}}>
        <div style={{position: 'absolute', left: -SW / 2, top: -SH / 2, width: SW, height: SH, transform: 'rotate(-4deg) translate(-20px, 10px)',
          boxShadow: `0 20px 40px ${SHADOW}`, borderRadius: 12}}><BlankSlide f={0} /></div>
        <div style={{position: 'absolute', left: -SW / 2, top: -SH / 2, width: SW, height: SH, transform: 'rotate(1.5deg)',
          boxShadow: `0 26px 54px ${SHADOW}`, borderRadius: 14}}><Framed src="suv/01" /></div>
      </div>
      <div style={{position: 'absolute', left: 70, top: 1010, width: 940}}>
        <div style={{...head, fontSize: 118}}>Tayyor<br />taqdimot</div>
        <div style={{marginTop: 30}}><Pill text="buyurtma qiling" size={70} /></div>
        <div style={{...sans, marginTop: 34, fontSize: 50, color: WHITE}}>
          <span style={{color: CORAL}}>@</span>TaqdimotKerakBot
        </div>
      </div>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
