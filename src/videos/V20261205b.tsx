import '@fontsource/space-grotesk/700.css';
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, random, spring, staticFile,
  useCurrentFrame,
} from 'remotion';
import {clamp} from '../kit';
import type {CustomVideo} from './registry';

// "DUSHANBAGA" — tenth @TaqdimotKerakBot video. One variable under test against "Qiyinmi?": frame one keeps the same
// minimal set (ONE large real slide, three very large words, the plain offer in one pill, nothing else) but the words
// carry a deadline the viewer feels: "Dushanbaga taqdimot kerakmi?" (posted on a Saturday). The deadline is the viewer's;
// nothing promises a delivery time. Look: the atom deck's own world — deep violet night with three slow orbit ellipses and
// electrons; the slides swing along an orbit to the front, one after another (atom 01-04, quyosh 02, 04).
// Blocks: "Har slaydda matn yozilgan", "Narxlar botda — buyurtma bering". Ending: @TaqdimotKerakBot on a lime card and
// "Telegramda qidiring".
const ID = 'V20261205b';
const HEAD = "'Space Grotesk', sans-serif";
const SANS = "'Manrope', sans-serif";

// Palette, taken from the atom deck: background family deep violet (the deck's own background); accent lime (the deck's
// electron lime, near-complementary to violet); neutrals lavender-white and violet ink. One extra hue: the deck's sky blue,
// used only on two background orbit lines and electrons. Pink is left out to keep the set calm.
const V1 = '#120a2b';
const V2 = '#1f1150';
const V3 = '#33197a';
const LIME = '#c8f24c';
const SKY = '#62d2f7';
const WHITE = '#f6f2ff';
const INK = '#160b38';
const SHADOW = 'rgba(5,0,20,.55)';

const FRAMES = 576; // 19.2 s

const SL_W = 940;
const SL_H = Math.round((SL_W * 901) / 1600); // 529
const SL_CX = 540;
const SL_CY = 236 + SL_H / 2; // top edge at y = 236

const SLIDES = [
  {src: 'atom/01', at: 0},
  {src: 'atom/02', at: 60},
  {src: 'atom/03', at: 150},
  {src: 'atom/04', at: 225},
  {src: 'quyosh/02', at: 300},
  {src: 'quyosh/04', at: 378},
];
const SWING = 20; // frames a slide needs to travel along the orbit

const OPEN_OUT = 132;
const BLOCKS = [
  {at: 144, out: 262, lines: ['Har slaydda', 'matn yozilgan']},
  {at: 276, out: 376, lines: ['Narxlar botda —', 'buyurtma bering']},
];
const END = 388;
const TG = 410;

const useAssets = () => {
  const [handle] = useState(() => delayRender('assets'));
  useEffect(() => {
    const images = SLIDES.map((s) => new Promise((resolve) => {
      const img = new Image(); img.onload = resolve; img.onerror = resolve; img.src = staticFile(`taqdimot/${s.src}.jpg`);
    }));
    Promise.all([
      document.fonts.load(`700 10px 'Space Grotesk'`, 'Dushanbaga taqdimot kerakmi? Har slaydda matn yozilgan Narxlar botda — buyurtma bering Telegramda qidiring'),
      document.fonts.load(`800 10px 'Manrope'`, 'Tayyor taqdimot buyurtma qiling @TaqdimotKerakBot'),
      ...images,
    ]).then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

const sp = (f: number, at: number, config = {damping: 15, stiffness: 150, mass: 0.75}) =>
  spring({frame: f - at, fps: 30, config});
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// ---------- background: violet night, three orbit ellipses with electrons, faint dust ----------

const ORBITS = [
  {rot: -24, color: LIME, phase: 0.2, speed: 0.011},
  {rot: 24, color: SKY, phase: 2.4, speed: -0.009},
  {rot: 90, color: 'rgba(246,242,255,1)', phase: 4.1, speed: 0.007, rx: 330},
];

const Orbits: React.FC<{f: number; cx?: number; cy?: number; rx?: number; ry?: number; turn?: number; dim?: number}> =
({f, cx = 540, cy = 520, rx = 640, ry = 190, turn = 0, dim = 1}) => {
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
      {ORBITS.map((o, i) => {
        const a = o.phase + f * o.speed;
        const orx = (o as {rx?: number}).rx && cx === 540 ? (o as {rx?: number}).rx! : rx;
        const ex = Math.cos(a) * orx;
        const ey = Math.sin(a) * ry;
        const r = (o.rot * Math.PI) / 180;
        const x = cx + ex * Math.cos(r) - ey * Math.sin(r);
        const y = cy + ex * Math.sin(r) + ey * Math.cos(r);
        const stroke = i === 2 ? 'rgba(246,242,255,.10)' : o.color;
        return (
          <g key={i} opacity={dim} transform={`rotate(${turn} ${cx} ${cy})`}>
            <ellipse cx={cx} cy={cy} rx={orx} ry={ry} fill="none" stroke={stroke} strokeOpacity={i === 2 ? 1 : 0.28}
              strokeWidth={3} transform={`rotate(${o.rot} ${cx} ${cy})`} />
            <circle cx={x} cy={y} r={34} fill={o.color} opacity={0.18} />
            <circle cx={x} cy={y} r={15} fill={o.color} opacity={i === 2 ? 0.5 : 0.9} />
          </g>
        );
      })}
    </svg>
  );
};

const DUST = new Array(46).fill(0).map((_, i) => ({
  x: random(`dx${i}`) * 1080, y: random(`dy${i}`) * 1920, r: 1.5 + random(`dr${i}`) * 2.5, s: 0.15 + random(`ds${i}`) * 0.35,
  tw: random(`dt${i}`) * 6,
}));

const Background: React.FC<{f: number}> = ({f}) => (
  <AbsoluteFill style={{background: `linear-gradient(170deg, ${V1} 0%, ${V2} 48%, ${V3} 100%)`, overflow: 'hidden'}}>
    <div style={{position: 'absolute', left: -200, top: 40, width: 1480, height: 1000, borderRadius: '50%',
      background: 'radial-gradient(ellipse, rgba(120,70,230,.45) 0%, rgba(120,70,230,0) 62%)'}} />
    <div style={{position: 'absolute', left: 380 + Math.sin(f / 90) * 40, top: 1250, width: 1000, height: 900, borderRadius: '50%',
      background: 'radial-gradient(circle, rgba(200,242,76,.10) 0%, rgba(200,242,76,0) 60%)'}} />
    <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
      {DUST.map((d, i) => {
        const y = ((d.y - f * d.s) % 1920 + 1920) % 1920;
        const o = 0.25 + 0.25 * Math.sin(f / 20 + d.tw);
        return <circle key={i} cx={d.x} cy={y} r={d.r} fill={WHITE} opacity={o} />;
      })}
    </svg>
    <Orbits f={f} cx={980} cy={1770} rx={520} ry={150} turn={-14} dim={0.55} />
    <Orbits f={f} />
  </AbsoluteFill>
);

// ---------- the hero slide: slides swing along an orbit to the front ----------

const SlideCard: React.FC<{src: string; x: number; y: number; s: number; o: number; z: number}> = ({src, x, y, s, o, z}) => (
  <div style={{position: 'absolute', left: x - SL_W / 2, top: y - SL_H / 2, width: SL_W, height: SL_H, borderRadius: 26,
    background: WHITE, boxShadow: `0 30px 60px ${SHADOW}, 0 0 0 2px rgba(200,242,76,.35)`, opacity: o, zIndex: z,
    transform: `scale(${s})`}}>
    <Img src={staticFile(`taqdimot/${src}.jpg`)} style={{position: 'absolute', left: 9, top: 9, width: SL_W - 18, height: SL_H - 18,
      borderRadius: 18, objectFit: 'cover', display: 'block'}} />
  </div>
);

// position on the orbit: angle 0 = front (full size), +-1 = back to the right / left (small, higher, faded)
const orbitPos = (a: number) => ({
  x: SL_CX + Math.sin(a * Math.PI / 2) * 470,
  y: SL_CY - (1 - Math.cos(a * Math.PI / 2)) * 120,
  s: lerp(1, 0.46, 1 - Math.cos(a * Math.PI / 2)),
  o: 1 - Math.pow(Math.abs(a), 3),
});

const Carousel: React.FC<{f: number}> = ({f}) => {
  let cur = 0;
  SLIDES.forEach((s, i) => { if (f >= s.at) cur = i; });
  const s = SLIDES[cur];
  const k = s.at === 0 ? 1 : ease(interpolate(f, [s.at, s.at + SWING], [0, 1], clamp));
  const items: React.ReactNode[] = [];
  if (cur > 0 && k < 1) {
    const p = orbitPos(k); // outgoing: front -> back right
    items.push(<SlideCard key={`p${cur}`} src={SLIDES[cur - 1].src} x={p.x} y={p.y} s={p.s} o={p.o} z={k < 0.5 ? 2 : 1} />);
  }
  const c = orbitPos(-(1 - k)); // incoming: back left -> front
  items.push(<SlideCard key={`c${cur}`} src={s.src} x={c.x} y={c.y} s={c.s} o={c.o} z={k < 0.5 ? 1 : 2} />);
  return <>{items}</>;
};

// ---------- type ----------

const head: React.CSSProperties = {fontFamily: HEAD, fontWeight: 700, color: WHITE, letterSpacing: -3, lineHeight: 1.0};
const sans: React.CSSProperties = {fontFamily: SANS, fontWeight: 800, letterSpacing: -1, lineHeight: 1.12};

const OfferPill: React.FC<{size: number}> = ({size}) => (
  <div style={{display: 'inline-block', background: LIME, borderRadius: 28, padding: `${size * 0.26}px ${size * 0.5}px ${size * 0.32}px`,
    boxShadow: `0 16px 34px ${SHADOW}`}}>
    <div style={{...sans, fontSize: size, color: INK}}>Tayyor taqdimot</div>
    <div style={{...sans, fontSize: size, color: INK, opacity: 0.78}}>buyurtma qiling</div>
  </div>
);

const TEXT_TOP = 850;

const Deadline: React.FC<{size: number}> = ({size}) => (
  <>
    <div style={{...head, fontSize: size, color: LIME}}>Dushanbaga</div>
    <div style={{...head, fontSize: size}}>taqdimot</div>
    <div style={{...head, fontSize: size}}>kerakmi?</div>
  </>
);

const Opening: React.FC<{f: number}> = ({f}) => {
  const out = interpolate(f, [OPEN_OUT, OPEN_OUT + 10], [0, 1], clamp);
  return (
    <div style={{position: 'absolute', left: 70, top: TEXT_TOP, width: 800, opacity: 1 - out, transform: `translateY(${out * 50}px)`}}>
      <Deadline size={132} />
      <div style={{marginTop: 34}}><OfferPill size={54} /></div>
    </div>
  );
};

const Block: React.FC<{f: number; at: number; out: number; lines: string[]}> = ({f, at, out, lines}) => {
  if (f < at - 2 || f > out + 14) return null;
  const leave = interpolate(f, [out, out + 10], [0, 1], clamp);
  return (
    <div style={{position: 'absolute', left: 70, top: TEXT_TOP + 60, width: 800, opacity: 1 - leave, transform: `translateY(${leave * 50}px)`}}>
      {lines.map((l, i) => {
        const a = sp(f, at + i * 6);
        return (
          <div key={i} style={{opacity: Math.min(1, a * 1.6), transform: `translateX(${(1 - a) * -90}px)`, marginTop: i ? 12 : 0,
            ...head, fontSize: 102, whiteSpace: 'nowrap', color: i === 1 ? LIME : WHITE}}>{l}</div>
        );
      })}
    </div>
  );
};

const Ending: React.FC<{f: number}> = ({f}) => {
  if (f < END) return null;
  const a = sp(f, END + 2);
  const b = sp(f, TG);
  return (
    <>
      <div style={{position: 'absolute', left: 70, top: TEXT_TOP + 30, width: 800, height: 150, borderRadius: 34, background: LIME,
        boxShadow: `0 20px 44px ${SHADOW}`, display: 'flex', alignItems: 'center', justifyContent: 'center',
        opacity: Math.min(1, a * 2), transform: `scale(${lerp(0.85, 1, a)})`}}>
        <div style={{...sans, color: INK, fontSize: 70, letterSpacing: -1.5}}>@TaqdimotKerakBot</div>
      </div>
      <div style={{position: 'absolute', left: 70, top: TEXT_TOP + 236, width: 800, opacity: Math.min(1, b * 1.6),
        transform: `translateY(${(1 - b) * 60}px)`}}>
        <div style={{...head, fontSize: 116}}>Telegramda</div>
        <div style={{...head, fontSize: 116, color: LIME}}>qidiring</div>
      </div>
    </>
  );
};

const Video: React.FC = () => {
  useAssets();
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: V2}}>
      <Background f={f} />
      <Carousel f={f} />
      {f < OPEN_OUT + 12 && <Opening f={f} />}
      {BLOCKS.map((b) => <Block key={b.at} f={f} {...b} />)}
      <Ending f={f} />
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 10, FRAMES - 30, FRAMES], [0, 0.28, 0.28, 0], clamp)} />
      {[60, 150, 225, 300, 378].map((at) => (
        <Sequence key={at} from={at}><Audio src={staticFile('audio/lift.wav')} volume={0.07} /></Sequence>
      ))}
      <Sequence from={END}><Audio src={staticFile('audio/silk.wav')} volume={0.14} /></Sequence>
    </AbsoluteFill>
  );
};

// ---------- cover: the opening frame, with the handle ----------

const Cover: React.FC = () => {
  useAssets();
  return (
    <AbsoluteFill style={{background: V2}}>
      <Background f={20} />
      <SlideCard src="atom/01" x={SL_CX} y={SL_CY} s={1} o={1} z={1} />
      <div style={{position: 'absolute', left: 70, top: TEXT_TOP - 20, width: 900}}>
        <Deadline size={132} />
        <div style={{marginTop: 30}}><OfferPill size={58} /></div>
        <div style={{...sans, fontSize: 54, color: WHITE, marginTop: 26}}><span style={{color: LIME}}>@</span>TaqdimotKerakBot</div>
      </div>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
