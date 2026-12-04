import '@fontsource/alfa-slab-one/400.css';
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, spring, staticFile,
  useCurrentFrame,
} from 'remotion';
import {clamp} from '../kit';
import type {CustomVideo} from './registry';

// "QIYINMI?" — ninth @TaqdimotKerakBot video. One variable under test: frame one states the viewer's own problem in three
// very large words ("Slayd tayyorlash qiyinmi?") under ONE large real slide, with the plain offer in a single pill, and
// nothing else on screen (no chat, no calendar, no second slide). A coral marker underlines "qiyinmi?" at 0.4 s and the
// first slide swap lands at 2.0 s. Real slides (pvid, healthy) are dealt one after another into the same frame.
// Blocks: "Matni yozilgan, tayyor slaydlar", "Botga kiring, narxlarni ko‘ring". Ending: @TaqdimotKerakBot on a deep green
// card and "Telegramda qidiring".
const ID = 'V20261204b';
const HEAD = "'Alfa Slab One', serif";
const SANS = "'Manrope', sans-serif";

// Palette: background family mint (analogous to the healthy deck's green and pvid's teal); accent coral (the healthy
// deck's own icon coral, complementary to the green); neutrals deep green ink and white. No extra hue.
const M1 = '#edf8f1';
const M2 = '#d8efe2';
const M3 = '#bfe3cf';
const CORAL = '#ef5a3f';
const INK = '#0e3527';
const WHITE = '#ffffff';
const SHADOW = 'rgba(14,53,39,.22)';

const FRAMES = 576; // 19.2 s

const SL_X = 70;
const SL_Y = 236;
const SL_W = 940;
const SL_H = Math.round((SL_W * 901) / 1600); // 529

const SLIDES = [
  {src: 'pvid/01', at: 0},
  {src: 'healthy/03', at: 60},
  {src: 'pvid/06', at: 150},
  {src: 'healthy/08', at: 225},
  {src: 'pvid/12', at: 300},
  {src: 'healthy/10', at: 378},
];

const OPEN_OUT = 132;
const BLOCKS = [
  {at: 144, out: 262, lines: ['Matni yozilgan,', 'tayyor slaydlar']},
  {at: 276, out: 376, lines: ['Botga kiring,', 'narxlarni ko‘ring']},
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
      document.fonts.load(`400 10px 'Alfa Slab One'`, 'Slayd tayyorlash qiyinmi? Matni yozilgan, tayyor slaydlar Botga kiring, narxlarni ko‘ring Telegramda qidiring'),
      document.fonts.load(`800 10px 'Manrope'`, 'Tayyor taqdimot buyurtma qiling @TaqdimotKerakBot'),
      ...images,
    ]).then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

const sp = (f: number, at: number, config = {damping: 15, stiffness: 150, mass: 0.75}) =>
  spring({frame: f - at, fps: 30, config});
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ---------- background: mint field with slow concentric rings (the decks' circle motif) ----------

const Rings: React.FC<{f: number; cx: number; cy: number; radii: number[]; dir: number}> = ({f, cx, cy, radii, dir}) => (
  <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
    {radii.map((r, i) => {
      const breathe = Math.sin(f / 46 + i * 0.9) * 6;
      return i % 2 === 0
        ? <circle key={r} cx={cx} cy={cy} r={r + breathe} fill="none" stroke="rgba(255,255,255,.7)" strokeWidth={4} />
        : <circle key={r} cx={cx} cy={cy} r={r + breathe} fill="none" stroke="rgba(14,53,39,.09)" strokeWidth={4}
            strokeDasharray="4 22" strokeLinecap="round" transform={`rotate(${dir * f * 0.25} ${cx} ${cy})`} />;
    })}
  </svg>
);

const Background: React.FC<{f: number}> = ({f}) => (
  <AbsoluteFill style={{background: `linear-gradient(165deg, ${M1} 0%, ${M2} 50%, ${M3} 100%)`, overflow: 'hidden'}}>
    <div style={{position: 'absolute', left: -260 + Math.sin(f / 70) * 40, top: 60 + Math.cos(f / 80) * 30, width: 1100, height: 1100,
      borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,255,255,.75) 0%, rgba(255,255,255,0) 66%)'}} />
    <Rings f={f} cx={1010} cy={1730} radii={[150, 250, 350, 450, 550]} dir={1} />
    <Rings f={f} cx={40} cy={150} radii={[120, 220, 320]} dir={-1} />
  </AbsoluteFill>
);

// ---------- the hero slide: dealt into the same frame, the previous one sinks back ----------

const SlideCard: React.FC<{src: string; style?: React.CSSProperties}> = ({src, style}) => (
  <div style={{position: 'absolute', left: SL_X, top: SL_Y, width: SL_W, height: SL_H, borderRadius: 26, background: WHITE,
    boxShadow: `0 26px 50px ${SHADOW}`, ...style}}>
    <Img src={staticFile(`taqdimot/${src}.jpg`)} style={{position: 'absolute', left: 10, top: 10, width: SL_W - 20, height: SL_H - 20,
      borderRadius: 18, objectFit: 'cover', display: 'block'}} />
  </div>
);

const Deal: React.FC<{f: number}> = ({f}) => {
  let cur = 0;
  SLIDES.forEach((s, i) => { if (f >= s.at) cur = i; });
  const items: React.ReactNode[] = [];
  if (cur > 0) {
    // previous slide sinks back and fades while the new one arrives
    const prev = SLIDES[cur - 1];
    const k = interpolate(f, [SLIDES[cur].at, SLIDES[cur].at + 12], [0, 1], clamp);
    if (k < 1) {
      items.push(<SlideCard key={`p${cur}`} src={prev.src} style={{opacity: 1 - k,
        transform: `translateY(${-30 * k}px) scale(${lerp(1, 0.9, k)})`}} />);
    }
  }
  const s = SLIDES[cur];
  const a = s.at === 0 ? 1 : sp(f, s.at, {damping: 16, stiffness: 140, mass: 0.8});
  items.push(<SlideCard key={`c${cur}`} src={s.src} style={{opacity: Math.min(1, a * 2.5),
    transform: `translateY(${(1 - a) * 160}px) rotate(${(1 - a) * (cur % 2 ? 3 : -3)}deg)`}} />);
  return <>{items}</>;
};

// ---------- type ----------

const head: React.CSSProperties = {fontFamily: HEAD, fontWeight: 400, color: INK, letterSpacing: -0.5, lineHeight: 1.04};
const sans: React.CSSProperties = {fontFamily: SANS, fontWeight: 800, letterSpacing: -1, lineHeight: 1.12};

// a hand-drawn marker stroke, drawn left to right
const Marker: React.FC<{f: number; at: number; width: number}> = ({f, at, width}) => {
  const p = interpolate(f, [at, at + 12], [0, 1], {...clamp, easing: (t) => 1 - (1 - t) * (1 - t)});
  const d = `M6 20 C ${width * 0.25} 8, ${width * 0.55} 26, ${width - 6} 12`;
  return (
    <svg width={width} height={34} viewBox={`0 0 ${width} 34`} style={{display: 'block', marginTop: 2}}>
      <path d={d} fill="none" stroke={CORAL} strokeWidth={14} strokeLinecap="round" pathLength={1}
        strokeDasharray="1 1" strokeDashoffset={1 - p} />
    </svg>
  );
};

const OfferPill: React.FC<{size: number}> = ({size}) => (
  <div style={{display: 'inline-block', background: INK, borderRadius: 26, padding: `${size * 0.26}px ${size * 0.5}px ${size * 0.32}px`,
    boxShadow: `0 14px 28px ${SHADOW}`}}>
    <div style={{...sans, fontSize: size, color: WHITE}}>Tayyor taqdimot</div>
    <div style={{...sans, fontSize: size, color: '#ffb3a3'}}>buyurtma qiling</div>
  </div>
);

const TEXT_TOP = 860;

const Problem: React.FC<{f: number; size: number; still?: boolean}> = ({f, size, still}) => (
  <>
    <div style={{...head, fontSize: size}}>Slayd<br />tayyorlash</div>
    <div style={{display: 'inline-block'}}>
      <div style={{...head, fontSize: size, color: CORAL}}>qiyinmi?</div>
      <Marker f={still ? 99 : f} at={12} width={Math.round(size * 8 * 0.56)} />
    </div>
  </>
);

const Opening: React.FC<{f: number}> = ({f}) => {
  const out = interpolate(f, [OPEN_OUT, OPEN_OUT + 10], [0, 1], clamp);
  return (
    <div style={{position: 'absolute', left: 70, top: TEXT_TOP, width: 800, opacity: 1 - out, transform: `translateY(${out * 50}px)`}}>
      <Problem f={f} size={132} />
      <div style={{marginTop: 26}}><OfferPill size={54} /></div>
    </div>
  );
};

const Block: React.FC<{f: number; at: number; out: number; lines: string[]}> = ({f, at, out, lines}) => {
  if (f < at - 2 || f > out + 14) return null;
  const leave = interpolate(f, [out, out + 10], [0, 1], clamp);
  return (
    <div style={{position: 'absolute', left: 70, top: TEXT_TOP + 40, width: 800, opacity: 1 - leave, transform: `translateY(${leave * 50}px)`}}>
      {lines.map((l, i) => {
        const a = sp(f, at + i * 6);
        return (
          <div key={i} style={{opacity: Math.min(1, a * 1.6), transform: `translateY(${(1 - a) * 70}px)`, marginTop: i ? 14 : 0}}>
            <div style={{display: 'inline-block'}}>
              <div style={{...head, fontSize: 88, whiteSpace: 'nowrap', color: i === 0 ? INK : CORAL}}>{l}</div>
              {i === 1 && <Marker f={f} at={at + 16} width={Math.round(l.length * 88 * 0.56)} />}
            </div>
          </div>
        );
      })}
    </div>
  );
};

const Handle: React.FC<{size: number}> = ({size}) => (
  <div style={{...sans, color: WHITE, fontSize: size, letterSpacing: -1.5}}><span style={{color: CORAL}}>@</span>TaqdimotKerakBot</div>
);

const Ending: React.FC<{f: number}> = ({f}) => {
  if (f < END) return null;
  const a = sp(f, END + 2);
  const b = sp(f, TG);
  return (
    <>
      <div style={{position: 'absolute', left: 70, top: TEXT_TOP + 20, width: 800, height: 150, borderRadius: 34, background: INK,
        boxShadow: `0 20px 40px ${SHADOW}`, display: 'flex', alignItems: 'center', justifyContent: 'center',
        opacity: Math.min(1, a * 2), transform: `scale(${lerp(0.85, 1, a)})`}}>
        <Handle size={78} />
      </div>
      <div style={{position: 'absolute', left: 70, top: TEXT_TOP + 222, width: 800, opacity: Math.min(1, b * 1.6),
        transform: `translateY(${(1 - b) * 60}px)`}}>
        <div style={{...head, fontSize: 112}}>Telegramda</div>
        <div style={{display: 'inline-block'}}>
          <div style={{...head, fontSize: 112, color: CORAL}}>qidiring</div>
          <Marker f={f} at={TG + 14} width={Math.round(8 * 112 * 0.56)} />
        </div>
      </div>
    </>
  );
};

const Video: React.FC = () => {
  useAssets();
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: M2}}>
      <Background f={f} />
      <Deal f={f} />
      {f < OPEN_OUT + 12 && <Opening f={f} />}
      {BLOCKS.map((b) => <Block key={b.at} f={f} {...b} />)}
      <Ending f={f} />
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 10, FRAMES - 30, FRAMES], [0, 0.28, 0.28, 0], clamp)} />
      <Sequence from={12}><Audio src={staticFile('audio/scribble.wav')} volume={0.1} /></Sequence>
      {[60, 150, 300].map((at) => (
        <Sequence key={at} from={at}><Audio src={staticFile('audio/draft.wav')} volume={0.12} /></Sequence>
      ))}
      <Sequence from={END}><Audio src={staticFile('audio/hover.wav')} volume={0.12} /></Sequence>
    </AbsoluteFill>
  );
};

// ---------- cover: the same frame as the opening, with the handle ----------

const Cover: React.FC = () => {
  useAssets();
  return (
    <AbsoluteFill style={{background: M2}}>
      <Background f={20} />
      <SlideCard src="pvid/01" />
      <div style={{position: 'absolute', left: 70, top: TEXT_TOP - 20, width: 900}}>
        <Problem f={99} size={140} still />
        <div style={{marginTop: 24}}><OfferPill size={58} /></div>
        <div style={{...sans, fontSize: 52, color: INK, marginTop: 26}}><span style={{color: CORAL}}>@</span>TaqdimotKerakBot</div>
      </div>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
