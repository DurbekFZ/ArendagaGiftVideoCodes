import '@fontsource/unbounded/700.css';
import '@fontsource/manrope/800.css';
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, spring, staticFile,
  useCurrentFrame,
} from 'remotion';
import {clamp} from '../kit';
import type {CustomVideo} from './registry';

// "BOSHIDAN OXIRIGACHA" — fifteenth @TaqdimotKerakBot video. A calm walk-through of ONE whole sample presentation, the
// four-slide geography deck "Suvning tabiatda aylanishi" (suv 01 -> 02 -> 03 -> 04), from its title slide to its closing
// slide. The current slide sits large and readable at the top; under it a strip of the deck's four thumbnails shows the
// whole presentation and where we are in it. On each change the next thumbnail lifts out of the strip and grows into the
// big slot while the current slide shrinks back into its own place. Each slide holds about four seconds.
// Text: "Tayyor taqdimot" + "Buyurtma qiling" -> "Matni bilan, muqovadan xulosagacha" -> "Narxlarni botda ko‘ring"
// -> @TaqdimotKerakBot, "Telegramda qidiring". Silent (no voice), calm music.
const ID = 'V20261210b';
const HEAD = "'Unbounded', sans-serif";
const SANS = "'Manrope', sans-serif";

// Palette from the suv deck: background family clear cerulean water blue (the deck's cover, lighter and brighter than the
// recent night navy), accent warm amber #ffb03a (the deck's step-1 circle, complementary to the blue), neutral white and
// deep sea ink #0b2f52. No extra hue: the pale aqua of the ripples is a tint of the blue family.
const BLUE1 = '#2384c8';
const BLUE2 = '#1868a8';
const BLUE3 = '#0f4c84';
const INK = '#0b2f52';
const AMBER = '#ffb03a';
const WHITE = '#ffffff';

const FRAMES = 585; // 19.5 s

const SLIDES = ['suv/01', 'suv/02', 'suv/03', 'suv/04'];
// slide k becomes the main slide during [CHANGE[k-1], CHANGE[k-1] + MOVE]
const CHANGE = [124, 254, 380];
const MOVE = 16;

// main slot
const MW = 1000;
const MH = 562;
const MX = 40;
const MY = 236;
// thumbnail strip
const TW = 186;
const TH = 105;
const TGAP = 18;
const TX = 70;
const TY = 836;
const thumbX = (k: number) => TX + k * (TW + TGAP);

const OPEN_OUT = 116;
const BLOCKS = [
  {at: 146, out: 248, lines: ['Matni bilan,', 'muqovadan', 'xulosagacha'], hi: 0, size: 92},
  {at: 280, out: 374, lines: ['Narxlarni', 'botda', 'ko‘ring'], hi: 2, size: 112},
];
const END = 404;
const TG = 428;

const ALL_TEXT = 'Tayyor taqdimot Buyurtma qiling Matni bilan, muqovadan xulosagacha Narxlarni botda ko‘ring ' +
  '@TaqdimotKerakBot Telegramda qidiring 1234';

const useAssets = () => {
  const [handle] = useState(() => delayRender('assets'));
  useEffect(() => {
    const images = SLIDES.map((s) => new Promise((resolve) => {
      const img = new Image(); img.onload = resolve; img.onerror = resolve; img.src = staticFile(`taqdimot/${s}.jpg`);
    }));
    Promise.all([
      document.fonts.load(`700 10px 'Unbounded'`, ALL_TEXT),
      document.fonts.load(`800 10px 'Manrope'`, ALL_TEXT),
      ...images,
    ]).then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

const sp = (f: number, at: number, config = {damping: 16, stiffness: 140, mass: 0.8}) =>
  spring({frame: f - at, fps: 30, config});
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// ---------- background: clear water with slow ripples behind the slide and soft light patches ----------

const Background: React.FC<{f: number}> = ({f}) => {
  const rings = [0, 1, 2, 3, 4];
  return (
    <AbsoluteFill style={{background: `linear-gradient(180deg, ${BLUE1} 0%, ${BLUE2} 46%, ${BLUE3} 100%)`, overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: -260, top: -120, width: 1600, height: 1300,
        background: 'radial-gradient(closest-side, rgba(150,225,255,.30), rgba(150,225,255,0))'}} />
      <div style={{position: 'absolute', left: 380 + Math.sin(f / 90) * 40, top: 1380, width: 1000, height: 800,
        background: 'radial-gradient(closest-side, rgba(255,176,58,.10), rgba(255,176,58,0))'}} />
      {rings.map((i) => {
        const p = ((f / 150 + i / rings.length) % 1);
        const r = 300 + p * 1100;
        return (
          <div key={i} style={{position: 'absolute', left: 540 - r, top: 517 - r * 0.62, width: r * 2, height: r * 1.24,
            borderRadius: '50%', border: '3px solid rgba(200,240,255,1)', opacity: 0.16 * Math.sin(p * Math.PI)}} />
        );
      })}
    </AbsoluteFill>
  );
};

// ---------- slides ----------

type Pose = {x: number; y: number; w: number};
const MAIN: Pose = {x: MX, y: MY, w: MW};
const THUMB = (k: number): Pose => ({x: thumbX(k), y: TY, w: TW});
const lerp = (a: Pose, b: Pose, t: number): Pose =>
  ({x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, w: a.w + (b.w - a.w) * t});

// index of the slide that is (or is becoming) the main one
const activeAt = (f: number) => CHANGE.filter((c) => f >= c).length;

const SlideCard: React.FC<{src: string; pose: Pose; lift: number; opacity?: number}> = ({src, pose, lift, opacity = 1}) => {
  const h = pose.w * (MH / MW);
  const k = pose.w / MW;
  return (
    <div style={{position: 'absolute', left: pose.x, top: pose.y, width: pose.w, height: h, opacity,
      borderRadius: 8 + 14 * k, overflow: 'hidden', background: '#fff',
      boxShadow: `0 0 0 ${2 + 4 * k}px rgba(255,255,255,.9), 0 ${10 + 24 * lift}px ${24 + 50 * lift}px rgba(4,28,60,.5)`}}>
      <Img src={staticFile(`taqdimot/${src}.jpg`)} style={{width: '100%', height: '100%', display: 'block'}} />
    </div>
  );
};

const Stage: React.FC<{f: number}> = ({f}) => {
  const n = activeAt(f);
  const c = n > 0 ? CHANGE[n - 1] : -1000;
  const t = n > 0 ? ease(Math.min(1, Math.max(0, (f - c) / MOVE))) : 1;
  const out = n > 0 && t < 1 ? n - 1 : -1;
  // a slow breath while a slide is held
  const breathe = 1 + 0.008 * Math.sin((f - c) / 40);
  const inPose = t < 1 ? lerp(THUMB(n), MAIN, t) : MAIN;
  const scaled: Pose = t < 1 ? inPose : {x: MX - (MW * (breathe - 1)) / 2, y: MY - (MH * (breathe - 1)) / 2, w: MW * breathe};
  return (
    <>
      {out >= 0 ? <SlideCard src={SLIDES[out]} pose={lerp(MAIN, THUMB(out), t)} lift={1 - t} opacity={1 - t * 0.6} /> : null}
      <SlideCard src={SLIDES[n]} pose={scaled} lift={Math.min(1, t * 1.2)} />
    </>
  );
};

// the strip: the whole presentation, the current slide outlined in amber, a thin progress line under it
const Strip: React.FC<{f: number}> = ({f}) => {
  const n = activeAt(f);
  const c = n > 0 ? CHANGE[n - 1] : -1000;
  const t = n > 0 ? ease(Math.min(1, Math.max(0, (f - c) / MOVE))) : 1;
  const prog = interpolate(f, [0, CHANGE[0], CHANGE[1], CHANGE[2], END], [0.25, 0.25, 0.5, 0.75, 1], clamp);
  const progEased = interpolate(f, [0, 10], [0.18, 0.25], clamp);
  const fill = f < 10 ? progEased : prog;
  return (
    <>
      {SLIDES.map((s, k) => {
        const on = k === n ? t : k === n - 1 ? 1 - t : 0;
        return (
          <div key={s} style={{position: 'absolute', left: thumbX(k), top: TY, width: TW, height: TH}}>
            <div style={{position: 'absolute', inset: 0, borderRadius: 10, overflow: 'hidden', background: '#fff',
              opacity: 0.55 + 0.45 * on, boxShadow: '0 8px 18px rgba(4,28,60,.35)'}}>
              <Img src={staticFile(`taqdimot/${s}.jpg`)} style={{width: '100%', height: '100%', display: 'block'}} />
            </div>
            <div style={{position: 'absolute', left: -7, top: -7, right: -7, bottom: -7, borderRadius: 15,
              border: `5px solid ${AMBER}`, opacity: on}} />
            <div style={{position: 'absolute', left: -16, top: -16, width: 34, height: 34, borderRadius: 99,
              background: on > 0.5 ? AMBER : WHITE, color: INK, fontFamily: SANS, fontWeight: 800, fontSize: 20,
              display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 10px rgba(4,28,60,.35)'}}>
              {k + 1}
            </div>
          </div>
        );
      })}
      <div style={{position: 'absolute', left: TX, top: TY + TH + 22, width: 4 * TW + 3 * TGAP, height: 6, borderRadius: 9,
        background: 'rgba(255,255,255,.22)'}}>
        <div style={{width: `${fill * 100}%`, height: '100%', borderRadius: 9, background: AMBER}} />
      </div>
    </>
  );
};

// ---------- type ----------

const head: React.CSSProperties = {fontFamily: HEAD, fontWeight: 700, color: WHITE, letterSpacing: -2, lineHeight: 1.08};

const Lines: React.FC<{f: number; at: number; lines: string[]; hi: number; size: number; still?: boolean}> =
  ({f, at, lines, hi, size, still}) => (
    <>
      {lines.map((l, i) => {
        const a = still ? 1 : sp(f, at + i * 4);
        return (
          <div key={l} style={{...head, fontSize: size, whiteSpace: 'nowrap', color: i === hi ? AMBER : WHITE,
            opacity: Math.min(1, a * 1.6), transform: `translateY(${(1 - a) * 46}px)`}}>{l}</div>
        );
      })}
    </>
  );

// water-like exit: the block rises a little and dissolves
const leaveStyle = (f: number, out: number): React.CSSProperties => {
  const t = interpolate(f, [out, out + 10], [0, 1], clamp);
  return {opacity: 1 - t, transform: `translateY(${-ease(t) * 40}px)`, filter: `blur(${t * 6}px)`};
};

const Pill: React.FC<{label: string}> = ({label}) => (
  <div style={{display: 'inline-block', background: AMBER, borderRadius: 999, padding: '20px 40px 24px',
    fontFamily: SANS, fontWeight: 800, fontSize: 62, color: INK, letterSpacing: -1, whiteSpace: 'nowrap',
    boxShadow: '0 14px 30px rgba(4,28,60,.35)'}}>{label}</div>
);

const Hook: React.FC = () => (
  <>
    <Lines f={0} at={0} lines={['Tayyor', 'taqdimot']} hi={-1} size={124} still />
    <div style={{marginTop: 34}}><Pill label="Buyurtma qiling" /></div>
  </>
);

const TEXT_TOP = 1000;

const Opening: React.FC<{f: number}> = ({f}) => {
  if (f > OPEN_OUT + 12) return null;
  return (
    <div style={{position: 'absolute', left: 70, top: TEXT_TOP, width: 840, ...leaveStyle(f, OPEN_OUT)}}>
      <Hook />
    </div>
  );
};

const Block: React.FC<{f: number; at: number; out: number; lines: string[]; hi: number; size: number}> =
  ({f, at, out, lines, hi, size}) => {
    if (f < at - 2 || f > out + 12) return null;
    return (
      <div style={{position: 'absolute', left: 70, top: TEXT_TOP, width: 840, ...leaveStyle(f, out)}}>
        <Lines f={f} at={at} lines={lines} hi={hi} size={size} />
      </div>
    );
  };

const Ending: React.FC<{f: number}> = ({f}) => {
  if (f < END) return null;
  const a = sp(f, END + 2);
  return (
    <>
      <div style={{position: 'absolute', left: 70, top: TEXT_TOP, opacity: Math.min(1, a * 1.8),
        transform: `translateY(${(1 - a) * 40}px)`}}>
        <div style={{display: 'inline-block', background: WHITE, borderRadius: 28, padding: '24px 38px 30px',
          boxShadow: '0 18px 40px rgba(4,28,60,.4)'}}>
          <div style={{fontFamily: SANS, fontWeight: 800, fontSize: 72, color: INK, letterSpacing: -1.4, whiteSpace: 'nowrap'}}>
            <span style={{color: '#e08a00'}}>@</span>TaqdimotKerakBot
          </div>
        </div>
      </div>
      <div style={{position: 'absolute', left: 70, top: TEXT_TOP + 190, width: 840}}>
        <Lines f={f} at={TG} lines={['Telegramda', 'qidiring']} hi={1} size={112} />
      </div>
    </>
  );
};

const Video: React.FC = () => {
  useAssets();
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: BLUE2}}>
      <Background f={f} />
      <Strip f={f} />
      <Stage f={f} />
      <Opening f={f} />
      {BLOCKS.map((b) => <Block key={b.at} f={f} {...b} />)}
      <Ending f={f} />
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 10, FRAMES - 30, FRAMES], [0, 0.26, 0.26, 0], clamp)} />
      {CHANGE.map((c) => (
        <Sequence key={c} from={c - 2}><Audio src={staticFile('audio/depthswell.wav')} volume={0.1} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};

// ---------- cover: frame one — the title slide large, the whole deck in the strip, the offer in plain words ----------

const Cover: React.FC = () => {
  useAssets();
  const f = 30;
  return (
    <AbsoluteFill style={{background: BLUE2}}>
      <Background f={f} />
      <Strip f={f} />
      <Stage f={f} />
      <div style={{position: 'absolute', left: 70, top: TEXT_TOP, width: 860}}>
        <Hook />
      </div>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
