import '@fontsource/lilita-one/400.css';
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, spring, staticFile,
  useCurrentFrame,
} from 'remotion';
import {clamp} from '../kit';
import type {CustomVideo} from './registry';

// "SLAYD DEVORI" — thirteenth @TaqdimotKerakBot video. No opening micro-test: a clear, good-looking video for a student or
// teacher who needs a presentation. The world is a design canvas seen through a rounded window: sixteen real sample
// slides lie on a dot grid as a wall (twelve from the pvid deck, plus biznes 03/05 and islom 01/09). Frame one is one
// slide large (pvid/01) with "Tayyor taqdimot" and the offer "Buyurtma qiling"; at 1.1 s the camera pulls back and the
// whole wall appears (the reason to stay), a blue selection frame jumps to a slide and the camera flies into it, then
// pans from slide to slide like someone browsing a finished deck. At the end the camera pulls back to the whole wall
// above the bot card. Blocks: "Har slaydi matni bilan yozilgan", "Botga kiring, narxlarni ko‘ring".
// Ending: @TaqdimotKerakBot on a deep-teal card, "Telegramda qidiring".
const ID = 'V20261208b';
const HEAD = "'Lilita One', sans-serif";
const SANS = "'Manrope', sans-serif";

// Palette from the pvid deck: background family pale mist-teal (the deck's own slide paper, #eef4f3), neutral deep teal
// ink #0d353b (the deck's cover) and white; accent PVID blue #2f6fe0 (the deck's "P" segment, analogous to the teal).
// No extra hue: the slides bring their own colours.
const MIST1 = '#f1f6f5';
const MIST2 = '#e2edea';
const MIST3 = '#d2e3df';
const INK = '#0d353b';
const BLUE = '#2f6fe0';
const BLUE_LIGHT = '#9fc0ff';
const WHITE = '#ffffff';

const FRAMES = 570; // 19.0 s

// ---------- the wall ----------
const TW = 1600;
const TH = 900;
const GAP = 60;
const COLS = 4;
const WALL = [
  'pvid/01', 'pvid/04', 'pvid/05', 'pvid/06',
  'pvid/07', 'pvid/08', 'pvid/09', 'pvid/10',
  'pvid/11', 'pvid/12', 'pvid/13', 'pvid/14',
  'biznes/03', 'biznes/05', 'islom/01', 'islom/09',
];
const WALL_W = COLS * TW + (COLS - 1) * GAP;
const WALL_H = 4 * TH + 3 * GAP;
const tileX = (c: number) => c * (TW + GAP);
const tileY = (r: number) => r * (TH + GAP);

// the window onto the canvas
const VP = {x: 30, y: 226, w: 1020, h: 624};
const VCX = VP.w / 2;
const VCY = VP.h / 2;
const FOCUS_S = 900 / TW; // a focused slide is 900 px wide
const OVER_S = Math.min((VP.w - 70) / WALL_W, (VP.h - 70) / WALL_H);

type Cam = {x: number; y: number; s: number};
const focus = (r: number, c: number, k = 1): Cam => ({x: tileX(c) + TW / 2, y: tileY(r) + TH / 2, s: FOCUS_S * k});
const OVER: Cam = {x: WALL_W / 2, y: WALL_H / 2, s: OVER_S};

// camera keyframes: [frame, camera]; between them x/y interpolate linearly and the scale geometrically, eased
const KEYS: [number, Cam][] = [
  [0, focus(0, 0, 1)],
  [33, focus(0, 0, 1.03)],
  [63, OVER],
  [98, OVER],
  [126, focus(0, 3)], // pvid/06
  [162, focus(0, 3)],
  [180, focus(1, 3)], // pvid/10
  [222, focus(1, 3)],
  [240, focus(2, 3)], // pvid/14
  [282, focus(2, 3)],
  [302, focus(3, 2)], // islom/01
  [344, focus(3, 2)],
  [362, focus(3, 1)], // biznes/05
  [398, focus(3, 1)],
  [434, {...OVER, s: OVER_S * 0.98}],
  [FRAMES, {...OVER, s: OVER_S * 1.03}],
];
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const camAt = (f: number): Cam => {
  for (let i = 0; i < KEYS.length - 1; i++) {
    const [fa, a] = KEYS[i];
    const [fb, b] = KEYS[i + 1];
    if (f <= fb) {
      const lin = fb - fa > 120;
      const raw = Math.max(0, Math.min(1, (f - fa) / (fb - fa)));
      const t = lin ? raw : ease(raw);
      // for a zoom, move the point of interest along with the scale so the motion feels like one camera move
      const ls = Math.log(a.s) + (Math.log(b.s) - Math.log(a.s)) * t;
      const zoom = Math.abs(Math.log(b.s) - Math.log(a.s)) > 0.3;
      const tp = zoom ? (b.s < a.s ? Math.pow(t, 1.8) : Math.pow(t, 0.55)) : t;
      return {x: a.x + (b.x - a.x) * tp, y: a.y + (b.y - a.y) * tp, s: Math.exp(ls)};
    }
  }
  return KEYS[KEYS.length - 1][1];
};

// the blue selection frame: which tile, from when to when
const SELECT: {r: number; c: number; from: number; to: number}[] = [
  {r: 0, c: 3, from: 74, to: 168},
  {r: 1, c: 3, from: 174, to: 228},
  {r: 2, c: 3, from: 234, to: 288},
  {r: 3, c: 2, from: 296, to: 350},
  {r: 3, c: 1, from: 356, to: 404},
];
const MOVES = [33, 98, 162, 222, 282, 344, 398];

const OPEN_OUT = 134;
const BLOCKS = [
  {at: 148, out: 262, lines: ['Har slaydi', 'matni bilan', 'yozilgan'], hi: 2},
  {at: 278, out: 382, lines: ['Botga kiring,', 'narxlarni', 'ko‘ring'], hi: 1},
];
const END = 398;
const TG = 420;

const ALL_TEXT = 'Tayyor taqdimot Buyurtma qiling Har slaydi matni bilan yozilgan Botga kiring, narxlarni ko‘ring ' +
  '@TaqdimotKerakBot Telegramda qidiring';

const useAssets = () => {
  const [handle] = useState(() => delayRender('assets'));
  useEffect(() => {
    const images = WALL.map((s) => new Promise((resolve) => {
      const img = new Image(); img.onload = resolve; img.onerror = resolve; img.src = staticFile(`taqdimot/${s}.jpg`);
    }));
    Promise.all([
      document.fonts.load(`400 10px 'Lilita One'`, ALL_TEXT),
      document.fonts.load(`800 10px 'Manrope'`, ALL_TEXT),
      ...images,
    ]).then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

const sp = (f: number, at: number, config = {damping: 16, stiffness: 150, mass: 0.8}) =>
  spring({frame: f - at, fps: 30, config});

// ---------- background: mist with a dot grid, a large slow PVID-like ring in the corner ----------

const Background: React.FC<{f: number}> = ({f}) => (
  <AbsoluteFill style={{background: `linear-gradient(180deg, ${MIST1} 0%, ${MIST2} 55%, ${MIST3} 100%)`, overflow: 'hidden'}}>
    <div style={{position: 'absolute', inset: 0, opacity: 0.55,
      backgroundImage: 'radial-gradient(circle, rgba(13,53,59,.16) 2.2px, rgba(13,53,59,0) 2.6px)',
      backgroundSize: '36px 36px', backgroundPosition: `${(f * 0.25) % 36}px ${(f * 0.4) % 36}px`}} />
    {/* the deck's own motif: a ring of four segments, here in teal tints and one blue segment, turning slowly */}
    <svg width={900} height={900} viewBox="-100 -100 200 200"
      style={{position: 'absolute', left: 640, top: 1180, transform: `rotate(${f * 0.12}deg)`, opacity: 0.9}}>
      {[0, 1, 2, 3].map((i) => {
        const a0 = (i * 90 + 6) * Math.PI / 180;
        const a1 = (i * 90 + 84) * Math.PI / 180;
        const R = 80;
        const d = `M ${Math.cos(a0) * R} ${Math.sin(a0) * R} A ${R} ${R} 0 0 1 ${Math.cos(a1) * R} ${Math.sin(a1) * R}`;
        return <path key={i} d={d} fill="none" strokeWidth={26} strokeLinecap="butt"
          stroke={i === 1 ? 'rgba(47,111,224,.20)' : `rgba(13,53,59,${0.06 + i * 0.015})`} />;
      })}
    </svg>
    <svg width={520} height={520} viewBox="-100 -100 200 200"
      style={{position: 'absolute', left: -230, top: 1500, transform: `rotate(${-f * 0.18}deg)`, opacity: 0.8}}>
      {[0, 1, 2, 3].map((i) => {
        const a0 = (i * 90 + 8) * Math.PI / 180;
        const a1 = (i * 90 + 82) * Math.PI / 180;
        const R = 78;
        const d = `M ${Math.cos(a0) * R} ${Math.sin(a0) * R} A ${R} ${R} 0 0 1 ${Math.cos(a1) * R} ${Math.sin(a1) * R}`;
        return <path key={i} d={d} fill="none" strokeWidth={22} strokeLinecap="butt"
          stroke={i === 3 ? 'rgba(47,111,224,.16)' : 'rgba(13,53,59,.06)'} />;
      })}
    </svg>
  </AbsoluteFill>
);

// ---------- the window onto the canvas ----------

const Wall: React.FC<{f: number; cam: Cam}> = ({f, cam}) => {
  const {s} = cam;
  const ox = VCX - cam.x * s;
  const oy = VCY - cam.y * s;
  const sel = SELECT.find((q) => f >= q.from && f <= q.to);
  return (
    <div style={{position: 'absolute', left: VP.x, top: VP.y, width: VP.w, height: VP.h, borderRadius: 34, overflow: 'hidden',
      background: '#f7faf9', boxShadow: '0 30px 70px rgba(13,53,59,.22), 0 0 0 2px rgba(13,53,59,.08)'}}>
      {/* the canvas dot grid moves with the camera */}
      <div style={{position: 'absolute', inset: 0,
        backgroundImage: 'radial-gradient(circle, rgba(13,53,59,.20) 1.8px, rgba(13,53,59,0) 2.2px)',
        backgroundSize: `${Math.max(14, 200 * s)}px ${Math.max(14, 200 * s)}px`,
        backgroundPosition: `${ox % Math.max(14, 200 * s)}px ${oy % Math.max(14, 200 * s)}px`}} />
      {WALL.map((src, i) => {
        const r = Math.floor(i / COLS);
        const c = i % COLS;
        const x = ox + tileX(c) * s;
        const y = oy + tileY(r) * s;
        const w = TW * s;
        const h = TH * s;
        if (x > VP.w + 10 || y > VP.h + 10 || x + w < -10 || y + h < -10) return null;
        return (
          <div key={src} style={{position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: Math.max(3, 14 * s * 1.6),
            overflow: 'hidden', background: WHITE, boxShadow: `0 ${Math.max(3, 18 * s)}px ${Math.max(8, 40 * s)}px rgba(13,53,59,.20)`}}>
            <Img src={staticFile(`taqdimot/${src}.jpg`)} style={{width: '100%', height: '100%', display: 'block'}} />
          </div>
        );
      })}
      {sel ? <Selection f={f} sel={sel} ox={ox} oy={oy} s={s} /> : null}
    </div>
  );
};

// a design-tool selection: a blue frame just outside the slide with square handles at its corners (never over the slide)
const Selection: React.FC<{f: number; sel: typeof SELECT[number]; ox: number; oy: number; s: number}> = ({f, sel, ox, oy, s}) => {
  const a = sp(f, sel.from, {damping: 13, stiffness: 190, mass: 0.6});
  const out = interpolate(f, [sel.to - 6, sel.to], [1, 0], clamp);
  const pad = 7 + (1 - a) * 16;
  const x = ox + tileX(sel.c) * s - pad;
  const y = oy + tileY(sel.r) * s - pad;
  const w = TW * s + pad * 2;
  const h = TH * s + pad * 2;
  const hs = 14;
  return (
    <div style={{position: 'absolute', left: x, top: y, width: w, height: h, opacity: Math.min(1, a * 1.5) * out}}>
      <div style={{position: 'absolute', inset: 0, border: `4px solid ${BLUE}`, borderRadius: 10}} />
      {[[0, 0], [1, 0], [0, 1], [1, 1]].map(([u, v]) => (
        <div key={`${u}${v}`} style={{position: 'absolute', left: u * w - hs / 2, top: v * h - hs / 2, width: hs, height: hs,
          background: WHITE, border: `4px solid ${BLUE}`, borderRadius: 3}} />
      ))}
    </div>
  );
};

// ---------- type ----------

const head: React.CSSProperties = {fontFamily: HEAD, fontWeight: 400, color: INK, letterSpacing: 0.5, lineHeight: 1.0};

const Pill: React.FC<{text: string; size: number}> = ({text, size}) => (
  <div style={{display: 'inline-block', background: INK, borderRadius: 999, padding: `${size * 0.34}px ${size * 0.72}px ${size * 0.4}px`,
    boxShadow: '0 16px 30px rgba(13,53,59,.25)'}}>
    <div style={{fontFamily: SANS, fontWeight: 800, fontSize: size, color: WHITE, letterSpacing: -0.5, lineHeight: 1.1,
      whiteSpace: 'nowrap'}}>{text}</div>
  </div>
);

const Hook: React.FC = () => (
  <>
    <div style={{...head, fontSize: 168}}>Tayyor<br /><span style={{color: BLUE}}>taqdimot</span></div>
    <div style={{marginTop: 40}}><Pill text="Buyurtma qiling" size={62} /></div>
  </>
);

const Opening: React.FC<{f: number}> = ({f}) => {
  if (f > OPEN_OUT + 12) return null;
  const out = interpolate(f, [OPEN_OUT, OPEN_OUT + 10], [0, 1], clamp);
  return (
    <div style={{position: 'absolute', left: 70, top: 935, width: 820, opacity: 1 - out, transform: `translateX(${-out * 60}px)`}}>
      <Hook />
    </div>
  );
};

// lines rise into place one after another; the block leaves to the left as a whole
const Block: React.FC<{f: number; at: number; out: number; lines: string[]; hi: number}> = ({f, at, out, lines, hi}) => {
  if (f < at - 2 || f > out + 14) return null;
  const leave = interpolate(f, [out, out + 10], [0, 1], clamp);
  return (
    <div style={{position: 'absolute', left: 70, top: 945, width: 820, opacity: 1 - leave,
      transform: `translateX(${-ease(leave) * 70}px)`}}>
      {lines.map((l, i) => {
        const a = sp(f, at + i * 5);
        return (
          <div key={l} style={{...head, fontSize: 138, whiteSpace: 'nowrap', color: i === hi ? BLUE : INK,
            opacity: Math.min(1, a * 1.6), transform: `translateY(${(1 - a) * 60}px)`}}>{l}</div>
        );
      })}
    </div>
  );
};

const BotCard: React.FC = () => (
  <div style={{display: 'inline-block', background: INK, borderRadius: 30, padding: '30px 44px 36px',
    boxShadow: '0 22px 44px rgba(13,53,59,.28)'}}>
    <div style={{fontFamily: SANS, fontWeight: 800, fontSize: 70, color: WHITE, letterSpacing: -1.5, whiteSpace: 'nowrap'}}>
      <span style={{color: BLUE_LIGHT}}>@</span>TaqdimotKerakBot
    </div>
  </div>
);

const Ending: React.FC<{f: number}> = ({f}) => {
  if (f < END) return null;
  const a = sp(f, END + 2);
  const b = sp(f, TG);
  return (
    <>
      <div style={{position: 'absolute', left: 70, top: 940, opacity: Math.min(1, a * 2), transform: `scale(${0.86 + a * 0.14})`,
        transformOrigin: '0% 50%'}}>
        <BotCard />
      </div>
      <div style={{position: 'absolute', left: 70, top: 1145, opacity: Math.min(1, b * 1.6), transform: `translateY(${(1 - b) * 60}px)`}}>
        <div style={{...head, fontSize: 140}}>Telegramda<br /><span style={{color: BLUE}}>qidiring</span></div>
      </div>
    </>
  );
};

const Video: React.FC = () => {
  useAssets();
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: MIST2}}>
      <Background f={f} />
      <Wall f={f} cam={camAt(f)} />
      <Opening f={f} />
      {BLOCKS.map((b) => <Block key={b.at} f={f} {...b} />)}
      <Ending f={f} />
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 10, FRAMES - 30, FRAMES], [0, 0.28, 0.28, 0], clamp)} />
      {MOVES.map((m) => (
        <Sequence key={m} from={m}><Audio src={staticFile('audio/slipstream.wav')} volume={0.1} /></Sequence>
      ))}
      <Sequence from={END}><Audio src={staticFile('audio/hover.wav')} volume={0.12} /></Sequence>
    </AbsoluteFill>
  );
};

// ---------- cover: one real slide large in the window, the offer in plain words ----------

const Cover: React.FC = () => {
  useAssets();
  return (
    <AbsoluteFill style={{background: MIST2}}>
      <Background f={0} />
      <Wall f={0} cam={focus(0, 0, 1)} />
      <div style={{position: 'absolute', left: 70, top: 935, width: 860}}>
        <Hook />
      </div>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
