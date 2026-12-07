import '@fontsource/playfair-display/800.css';
import '@fontsource/playfair-display/800-italic.css';
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, random, spring, staticFile,
  useCurrentFrame,
} from 'remotion';
import {clamp} from '../kit';
import type {CustomVideo} from './registry';

// "EKRANDA" — twelfth @TaqdimotKerakBot video. No opening micro-test this time: a clear, good-looking video for a
// student or teacher who needs a presentation. The world is the moment the presentation is shown: a dark room, a
// pull-down projector screen at the top, a warm beam from a lens behind a row of listeners' silhouettes, dust in the
// light. Real sample slides are projected large on the screen and change like a real show (push to the left, a soft
// breath of the beam), while a small apricot laser dot rests on the pictures, never on the slide text.
// Frame one: marketing/01 already on the screen, "Tayyor taqdimot kerakmi?" in very large Playfair Display, the plain
// offer "Buyurtma qiling" in an apricot pill. Blocks: "Slaydlar matni bilan tayyor", "Botga kiring, narxlarni ko‘ring".
// Ending: @TaqdimotKerakBot on a cream card, "Telegramda qidiring".
const ID = 'V20261207b';
const SERIF = "'Playfair Display', serif";
const SANS = "'Manrope', sans-serif";

// Palette from the marketing deck (cream paper, dark espresso closing slide, apricot "P"): background family warm
// espresso dark (the deck's own closing slide), accent apricot #f4a259 (the deck's light orange P, warm, analogous to the
// espresso), neutrals cream #fbf3e6 (the deck's paper) and espresso ink. No extra hue: the slides bring their own colours.
const D1 = '#120d0a';
const D2 = '#1c1511';
const D3 = '#2a1f19';
const APR = '#f4a259';
const APR_DEEP = '#d9772f';
const CREAM = '#fbf3e6';
const INK = '#1c1511';
const SHADOW = 'rgba(0,0,0,.55)';

const FRAMES = 570; // 19.0 s

// the screen: black border, matte white, the slide fills the picture area
const IMG_W = 940;
const IMG_H = Math.round((IMG_W * 901) / 1600); // 529
const BORDER = 18;
const SCR_L = 70 - BORDER;
const SCR_T = 262;
const SCR_W = IMG_W + BORDER * 2;
const SCR_H = IMG_H + BORDER * 2;
const LENS = {x: 540, y: 1790};

// at: the frame the slide is fully on screen. laser: waypoints in slide fractions (pictures only, never text).
const SLIDES = [
  {src: 'marketing/01', at: 0, laser: [[0.78, 0.34], [0.86, 0.6], [0.74, 0.62]]},
  {src: 'suv/01', at: 66, laser: [[0.72, 0.52], [0.76, 0.64]]},
  {src: 'marketing/02', at: 132, laser: [[0.09, 0.4], [0.31, 0.4], [0.54, 0.4]]},
  {src: 'suv/03', at: 204, laser: []},
  {src: 'jahon/01', at: 270, laser: [[0.74, 0.44], [0.8, 0.58]]},
  {src: 'jahon/03', at: 336, laser: [[0.33, 0.43], [0.44, 0.43], [0.56, 0.43]]},
  {src: 'marketing/03', at: 396, laser: [[0.115, 0.39], [0.555, 0.39], [0.555, 0.665], [0.115, 0.665]]},
] as const;
const PUSH = 14; // frames for one slide to push the previous one out

const OPEN_OUT = 134;
const BLOCKS = [
  {at: 148, out: 262, lines: ['Slaydlar', 'matni bilan', 'tayyor'], hi: 2},
  {at: 278, out: 382, lines: ['Botga kiring,', 'narxlarni', 'ko‘ring'], hi: 2},
];
const END = 396;
const TG = 418;

const ALL_TEXT = 'Tayyor taqdimot kerakmi? Buyurtma qiling Slaydlar matni bilan tayyor Botga kiring, narxlarni ko‘ring ' +
  '@TaqdimotKerakBot Telegramda qidiring';

const useAssets = () => {
  const [handle] = useState(() => delayRender('assets'));
  useEffect(() => {
    const images = SLIDES.map((s) => new Promise((resolve) => {
      const img = new Image(); img.onload = resolve; img.onerror = resolve; img.src = staticFile(`taqdimot/${s.src}.jpg`);
    }));
    Promise.all([
      document.fonts.load(`800 10px 'Playfair Display'`, ALL_TEXT),
      document.fonts.load(`italic 800 10px 'Playfair Display'`, ALL_TEXT),
      document.fonts.load(`800 10px 'Manrope'`, ALL_TEXT),
      ...images,
    ]).then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

const sp = (f: number, at: number, config = {damping: 17, stiffness: 140, mass: 0.8}) =>
  spring({frame: f - at, fps: 30, config});
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// ---------- the room: espresso dark, warm spill of light around the screen, beam from the lens, dust in the beam ----------

const DUST = new Array(46).fill(0).map((_, i) => ({
  x: random(`ex${i}`), y: random(`ey${i}`), r: 1.4 + random(`er${i}`) * 2.6, s: 0.15 + random(`es${i}`) * 0.35,
  ph: random(`ep${i}`) * 6.28,
}));

// beam polygon: lens to the four picture corners; the visible cone is lens -> bottom corners widening up to the top ones
const BEAM = `polygon(${LENS.x - 18}px ${LENS.y}px, ${LENS.x + 18}px ${LENS.y}px, ${SCR_L + SCR_W - 10}px ${SCR_T + 10}px, ` +
  `${SCR_L + 10}px ${SCR_T + 10}px)`;

const Room: React.FC<{f: number; flicker?: number}> = ({f, flicker = 0}) => {
  const breathe = 1 + 0.04 * Math.sin(f / 23) - flicker * 0.35;
  return (
    <AbsoluteFill style={{background: `linear-gradient(180deg, ${D3} 0%, ${D2} 42%, ${D1} 100%)`, overflow: 'hidden'}}>
      {/* faint wall panels */}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} style={{position: 'absolute', left: i * 200 - 60, top: 0, width: 2, height: 1920,
          background: 'rgba(251,243,230,.035)'}} />
      ))}
      {/* light spilling on the wall around the screen */}
      <div style={{position: 'absolute', left: -160, top: 40, width: 1400, height: 1000, borderRadius: '50%', opacity: breathe,
        background: 'radial-gradient(ellipse at 50% 50%, rgba(244,162,89,.30) 0%, rgba(244,162,89,.10) 38%, rgba(244,162,89,0) 66%)'}} />
      {/* the beam */}
      <div style={{position: 'absolute', inset: 0, clipPath: BEAM, opacity: 0.9 * breathe,
        background: `linear-gradient(0deg, rgba(255,236,206,.20) 0%, rgba(255,236,206,.09) 30%, rgba(255,236,206,.045) 70%, rgba(255,236,206,.08) 100%)`}} />
      <div style={{position: 'absolute', inset: 0, clipPath: BEAM}}>
        {DUST.map((d, i) => {
          const y = SCR_T + ((d.y * 1500 - f * d.s * 1.2) % 1500 + 1500) % 1500;
          return (
            <div key={i} style={{position: 'absolute', left: 60 + d.x * 960 + Math.sin(f / 40 + d.ph) * 14, top: y,
              width: d.r * 2, height: d.r * 2, borderRadius: '50%', background: CREAM,
              opacity: 0.18 + 0.16 * Math.sin(f / 18 + d.ph)}} />
          );
        })}
      </div>
      {/* lens glow behind the listeners */}
      <div style={{position: 'absolute', left: LENS.x - 170, top: LENS.y - 170, width: 340, height: 340, borderRadius: '50%',
        opacity: breathe, background: 'radial-gradient(circle, rgba(255,236,206,.55) 0%, rgba(244,162,89,.22) 30%, rgba(244,162,89,0) 70%)'}} />
    </AbsoluteFill>
  );
};

// a row of listeners in silhouette, rim-lit by the beam; decoration only, inside the bottom band
const HEADS = [
  {x: -40, s: 1.05}, {x: 150, s: 0.92}, {x: 330, s: 1.0}, {x: 700, s: 0.96}, {x: 880, s: 1.06}, {x: 1060, s: 0.9},
];
const Listeners: React.FC<{f: number}> = ({f}) => (
  <AbsoluteFill>
    {HEADS.map((h, i) => {
      const bob = Math.sin(f / 50 + i * 1.7) * 3;
      return (
        <div key={i} style={{position: 'absolute', left: h.x - 120 * h.s, top: 1690 + bob, width: 240 * h.s, height: 330 * h.s}}>
          <div style={{position: 'absolute', left: 60 * h.s, top: 0, width: 120 * h.s, height: 140 * h.s, borderRadius: '50%',
            background: '#0b0806', boxShadow: `0 -3px 0 rgba(244,162,89,.30)`}} />
          <div style={{position: 'absolute', left: 0, top: 120 * h.s, width: 240 * h.s, height: 260 * h.s,
            borderRadius: `${110 * h.s}px ${110 * h.s}px 0 0`, background: '#0b0806', boxShadow: `0 -3px 0 rgba(244,162,89,.22)`}} />
        </div>
      );
    })}
    <div style={{position: 'absolute', left: 0, top: 1880, width: 1080, height: 40, background: '#0b0806'}} />
  </AbsoluteFill>
);

// ---------- the screen ----------

const Laser: React.FC<{f: number; s: {at: number; laser: readonly (readonly number[])[]}; until: number}> = ({f, s, until}) => {
  const start = s.at + 10;
  if (f < start || f > until - 4) return null;
  const pts = s.laser as readonly (readonly number[])[];
  if (!pts.length) return null;
  const seg = 26; // frames per hop
  const k = Math.min((f - start) / seg, pts.length - 1);
  const i = Math.floor(k);
  const u = ease(Math.min(1, (k - i) * 1.4));
  const a = pts[i];
  const b = pts[Math.min(i + 1, pts.length - 1)];
  const x = (a[0] + (b[0] - a[0]) * u) * IMG_W + Math.sin(f / 3.1) * 1.6;
  const y = (a[1] + (b[1] - a[1]) * u) * IMG_H + Math.cos(f / 2.7) * 1.6;
  const vis = interpolate(f, [start, start + 4, until - 10, until - 4], [0, 1, 1, 0], clamp);
  return (
    <div style={{position: 'absolute', left: x - 11, top: y - 11, width: 22, height: 22, borderRadius: '50%', opacity: vis,
      background: `radial-gradient(circle, #fff3e2 0%, ${APR} 45%, rgba(244,162,89,0) 100%)`,
      boxShadow: `0 0 18px 6px rgba(244,162,89,.55)`}} />
  );
};

const Screen: React.FC<{f: number; still?: boolean}> = ({f, still}) => {
  // at the end the screen rises a little and settles, making room for the bot card below
  const e = still ? 0 : sp(f, END, {damping: 20, stiffness: 100, mass: 1});
  return (
    <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 900, transform: `translateY(${-e * 8}px)`}}>
      {/* rod and case */}
      <div style={{position: 'absolute', left: SCR_L - 26, top: SCR_T - 34, width: SCR_W + 52, height: 30, borderRadius: 15,
        background: 'linear-gradient(180deg, #4a3c33 0%, #2c231d 60%, #1b1511 100%)', boxShadow: `0 8px 18px ${SHADOW}`}} />
      {/* screen cloth */}
      <div style={{position: 'absolute', left: SCR_L, top: SCR_T, width: SCR_W, height: SCR_H, background: '#0e0b09',
        boxShadow: `0 0 90px rgba(244,162,89,.28), 0 30px 60px ${SHADOW}`, borderRadius: 4}}>
        <div style={{position: 'absolute', left: BORDER, top: BORDER, width: IMG_W, height: IMG_H, overflow: 'hidden',
          background: '#f4efe6'}}>
          {SLIDES.map((s, i) => {
            const next = SLIDES[i + 1];
            if (still) return i === 0 ? <Img key={s.src} src={staticFile(`taqdimot/${s.src}.jpg`)}
              style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}} /> : null;
            if (i > 0 && f < s.at - PUSH) return null;
            if (next && f > next.at) return null;
            const inT = i === 0 ? 1 : ease(interpolate(f, [s.at - PUSH, s.at], [0, 1], clamp));
            const outT = next ? ease(interpolate(f, [next.at - PUSH, next.at], [0, 1], clamp)) : 0;
            const x = (1 - inT) * IMG_W - outT * IMG_W;
            return (
              <div key={s.src} style={{position: 'absolute', inset: 0, transform: `translateX(${x}px)`}}>
                <Img src={staticFile(`taqdimot/${s.src}.jpg`)} style={{width: '100%', height: '100%', display: 'block'}} />
                <Laser f={f} s={s} until={next ? next.at - PUSH : FRAMES + 20} />
              </div>
            );
          })}
          {/* a faint projector sheen */}
          <div style={{position: 'absolute', inset: 0, pointerEvents: 'none',
            background: 'radial-gradient(ellipse at 50% 85%, rgba(255,236,206,.10) 0%, rgba(255,236,206,0) 60%)'}} />
        </div>
      </div>
      {/* pull handle */}
      <div style={{position: 'absolute', left: 540 - 2, top: SCR_T + SCR_H, width: 4, height: 22, background: '#3a2e26'}} />
      <div style={{position: 'absolute', left: 540 - 15, top: SCR_T + SCR_H + 20, width: 30, height: 14, borderRadius: 7,
        background: '#3a2e26'}} />
    </div>
  );
};

// ---------- type ----------

const head: React.CSSProperties = {fontFamily: SERIF, fontWeight: 800, color: CREAM, letterSpacing: -1.5, lineHeight: 1.02};
const accent: React.CSSProperties = {fontStyle: 'italic', color: APR};

const Pill: React.FC<{text: string; size: number}> = ({text, size}) => (
  <div style={{display: 'inline-block', background: APR, borderRadius: 999, padding: `${size * 0.34}px ${size * 0.7}px ${size * 0.38}px`,
    boxShadow: `0 16px 30px ${SHADOW}`}}>
    <div style={{fontFamily: SANS, fontWeight: 800, fontSize: size, color: INK, letterSpacing: -0.5, lineHeight: 1.1,
      whiteSpace: 'nowrap'}}>{text}</div>
  </div>
);

const Hook: React.FC = () => (
  <>
    <div style={{...head, fontSize: 134}}>Tayyor<br />taqdimot<br /><span style={accent}>kerakmi?</span></div>
    <div style={{marginTop: 44}}><Pill text="Buyurtma qiling" size={60} /></div>
  </>
);

const Opening: React.FC<{f: number}> = ({f}) => {
  if (f > OPEN_OUT + 12) return null;
  const out = interpolate(f, [OPEN_OUT, OPEN_OUT + 10], [0, 1], clamp);
  return (
    <div style={{position: 'absolute', left: 70, top: 900, width: 800, opacity: 1 - out, filter: `blur(${out * 10}px)`}}>
      <Hook />
    </div>
  );
};

// lines light up like the beam finding them: fade in from a soft blur, settle from 4% larger; leave the same way
const Block: React.FC<{f: number; at: number; out: number; lines: string[]; hi: number}> = ({f, at, out, lines, hi}) => {
  if (f < at - 2 || f > out + 14) return null;
  const leave = interpolate(f, [out, out + 10], [0, 1], clamp);
  return (
    <div style={{position: 'absolute', left: 70, top: 920, width: 820, opacity: 1 - leave, filter: `blur(${leave * 10}px)`}}>
      {lines.map((l, i) => {
        const a = interpolate(f, [at + i * 5, at + i * 5 + 9], [0, 1], clamp);
        return (
          <div key={l} style={{...head, fontSize: 124, whiteSpace: 'nowrap', ...(i === hi ? accent : {}), opacity: a,
            filter: `blur(${(1 - a) * 12}px)`, transform: `scale(${1.04 - a * 0.04})`, transformOrigin: '0% 50%'}}>{l}</div>
        );
      })}
    </div>
  );
};

const BotCard: React.FC<{size?: number}> = ({size = 70}) => (
  <div style={{display: 'inline-block', background: CREAM, borderRadius: 28, padding: '30px 42px 34px',
    boxShadow: `0 0 60px rgba(244,162,89,.25), 0 20px 40px ${SHADOW}`}}>
    <div style={{fontFamily: SANS, fontWeight: 800, fontSize: size, color: INK, letterSpacing: -1.5, whiteSpace: 'nowrap'}}>
      <span style={{color: APR_DEEP}}>@</span>TaqdimotKerakBot
    </div>
  </div>
);

const Ending: React.FC<{f: number}> = ({f}) => {
  if (f < END) return null;
  const a = sp(f, END + 2);
  const b = interpolate(f, [TG, TG + 10], [0, 1], clamp);
  return (
    <>
      <div style={{position: 'absolute', left: 70, top: 900, opacity: Math.min(1, a * 2), transform: `scale(${0.88 + a * 0.12})`,
        transformOrigin: '0% 50%'}}>
        <BotCard />
      </div>
      <div style={{position: 'absolute', left: 70, top: 1100, opacity: b, filter: `blur(${(1 - b) * 12}px)`}}>
        <div style={{...head, fontSize: 128}}>Telegramda<br /><span style={accent}>qidiring</span></div>
      </div>
    </>
  );
};

const Video: React.FC = () => {
  useAssets();
  const f = useCurrentFrame();
  // the beam breathes down for a moment while a slide is pushed
  const flicker = Math.max(0, ...SLIDES.slice(1).map((s) => interpolate(f, [s.at - PUSH, s.at - PUSH / 2, s.at + 4], [0, 1, 0], clamp)));
  return (
    <AbsoluteFill style={{background: D2}}>
      <Room f={f} flicker={flicker} />
      <Screen f={f} />
      <Listeners f={f} />
      <Opening f={f} />
      {BLOCKS.map((b) => <Block key={b.at} f={f} {...b} />)}
      <Ending f={f} />
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 10, FRAMES - 30, FRAMES], [0, 0.28, 0.28, 0], clamp)} />
      {SLIDES.slice(1).map((s) => (
        <Sequence key={s.src} from={s.at - PUSH}><Audio src={staticFile('audio/beam.wav')} volume={0.14} /></Sequence>
      ))}
      <Sequence from={END}><Audio src={staticFile('audio/silk.wav')} volume={0.12} /></Sequence>
    </AbsoluteFill>
  );
};

// ---------- cover: the lit screen with a real slide, the offer in plain words ----------

const Cover: React.FC = () => {
  useAssets();
  return (
    <AbsoluteFill style={{background: D2}}>
      <Room f={40} />
      <Screen f={0} still />
      <Listeners f={40} />
      <div style={{position: 'absolute', left: 70, top: 900, width: 860}}>
        <Hook />
      </div>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
