import '@fontsource/fredoka/700.css';
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, spring, staticFile,
  useCurrentFrame,
} from 'remotion';
import {clamp} from '../kit';
import type {CustomVideo} from './registry';

// "GURUH CHATI" — eighth @TaqdimotKerakBot video. Second test of the "viewer's own moment" opening (after V20261202b),
// in a new form: a class group chat. Frame one: the teacher has just written "Taqdimot tayyorlang!" and the reply is
// already there as a photo, a real slide (atom/01), with the plain offer under the chat ("Tayyor taqdimot buyurtma
// qiling"). The chat keeps scrolling as more real slides arrive as photos (atom, jahon, quyosh), hearts appear on them.
// Blocks: "Slaydlar matni bilan tayyor", "Botga kiring, narxlarni ko‘ring". Ending: @TaqdimotKerakBot on an ink card,
// "Telegramda qidiring", "Bu videoni guruhingizga yuboring". The chat is drawn generically (no messenger branding).
const ID = 'V20261203b';
const HEAD = "'Fredoka', sans-serif";
const SANS = "'Manrope', sans-serif";

// Palette: background family lilac (analogous to the atom deck's violet); accent teal (jahon's turquoise, split from the
// violet); neutrals deep violet ink and white; one extra hue, the atom deck's pink, only for the reaction hearts.
const L1 = '#ddd5f8';
const L2 = '#c7baf1';
const L3 = '#ac9ae6';
const TEAL = '#1fb5a5';
const TEAL_L = '#6ee6d6';
const INK = '#1e1546';
const WHITE = '#ffffff';
const OUTBUB = '#e9fbf7'; // outgoing bubble: teal-tinted white
const PINK = '#ff5c8d';
const GREYT = '#8a86a6';
const SHADOW = 'rgba(42,24,110,.22)';

const FRAMES = 576; // 19.2 s
const WIN_TOP = 226;
const WIN_BOTTOM = 900;
const GAP = 22;
const SLW = 760;
const SLH = Math.round((SLW * 9) / 16); // 428
const PH = SLH + 10 + 52; // photo bubble height
const TH = 166; // teacher bubble height

type Msg = {kind: 'teacher'} | {kind: 'photo'; src: string; at: number; heart?: number};
const MSGS: Msg[] = [
  {kind: 'teacher'},
  {kind: 'photo', src: 'atom/01', at: 0, heart: 96},
  {kind: 'photo', src: 'atom/03', at: 58},
  {kind: 'photo', src: 'jahon/01', at: 156},
  {kind: 'photo', src: 'jahon/04', at: 212, heart: 246},
  {kind: 'photo', src: 'quyosh/03', at: 290},
  {kind: 'photo', src: 'quyosh/01', at: 344, heart: 372},
];
const PHOTOS = MSGS.filter((m): m is Extract<Msg, {kind: 'photo'}> => m.kind === 'photo');
const height = (m: Msg) => (m.kind === 'teacher' ? TH : PH);

const OPEN_OUT = 130;
const BLOCKS = [
  {at: 142, out: 262, lines: ['Slaydlar', 'matni bilan tayyor']},
  {at: 276, out: 388, lines: ['Botga kiring,', 'narxlarni ko‘ring']},
];
const END = 400;
const TG = 432;
const SHARE = 470;

const useAssets = () => {
  const [handle] = useState(() => delayRender('assets'));
  useEffect(() => {
    const images = PHOTOS.map((p) => new Promise((resolve) => {
      const img = new Image(); img.onload = resolve; img.onerror = resolve; img.src = staticFile(`taqdimot/${p.src}.jpg`);
    }));
    Promise.all([
      document.fonts.load(`700 10px 'Fredoka'`, 'Tayyor taqdimot Slaydlar Botga kiring, Telegramda qidiring @TaqdimotKerakBot'),
      document.fonts.load(`800 10px 'Manrope'`, 'Domla Taqdimot tayyorlang! buyurtma qiling matni bilan tayyor narxlarni ko‘ring Bu videoni guruhingizga yuboring D'),
      document.fonts.load(`600 10px 'Manrope'`, '21:46 21:47 21:48'),
      ...images,
    ]).then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

const sp = (f: number, at: number, config = {damping: 15, stiffness: 150, mass: 0.75}) =>
  spring({frame: f - at, fps: 30, config});
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ---------- wallpaper: lilac gradient with a drifting doodle pattern of school things ----------

const Doodle: React.FC<{kind: number; color: string}> = ({kind, color}) => {
  const s = {fill: 'none', stroke: color, strokeWidth: 5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};
  switch (kind % 6) {
    case 0: // pencil
      return <g {...s}><path d="M14 62 L52 24 L62 34 L24 72 L10 76 Z" /><path d="M46 30 L56 40" /></g>;
    case 1: // atom
      return <g {...s}><ellipse cx="40" cy="40" rx="34" ry="13" /><ellipse cx="40" cy="40" rx="34" ry="13" transform="rotate(60 40 40)" />
        <ellipse cx="40" cy="40" rx="34" ry="13" transform="rotate(-60 40 40)" /><circle cx="40" cy="40" r="4" fill={color} /></g>;
    case 2: // open book
      return <g {...s}><path d="M40 22 C30 14 16 14 6 18 L6 64 C16 60 30 60 40 68 C50 60 64 60 74 64 L74 18 C64 14 50 14 40 22 Z" />
        <path d="M40 22 L40 68" /></g>;
    case 3: // ruler
      return <g {...s}><rect x="6" y="28" width="68" height="24" rx="4" /><path d="M18 28 v10 M30 28 v14 M42 28 v10 M54 28 v14 M66 28 v10" /></g>;
    case 4: // globe
      return <g {...s}><circle cx="40" cy="40" r="30" /><ellipse cx="40" cy="40" rx="13" ry="30" /><path d="M10 40 H70 M16 24 H64 M16 56 H64" /></g>;
    default: // star
      return <g {...s}><path d="M40 8 L49 30 L72 31 L54 46 L60 70 L40 57 L20 70 L26 46 L8 31 L31 30 Z" /></g>;
  }
};

const Wallpaper: React.FC<{f: number}> = ({f}) => {
  const cell = 180;
  const drift = (f * 0.45) % cell;
  const cols = 8;
  const rows = 14;
  return (
    <AbsoluteFill style={{background: `linear-gradient(160deg, ${L1} 0%, ${L2} 55%, ${L3} 100%)`, overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: -300 + Math.sin(f / 80) * 60, top: 980 + Math.cos(f / 70) * 50, width: 1000, height: 1000,
        borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,255,255,.5) 0%, rgba(255,255,255,0) 68%)'}} />
      <div style={{position: 'absolute', left: 560 + Math.cos(f / 90) * 40, top: -260 + Math.sin(f / 75) * 40, width: 900, height: 900,
        borderRadius: '50%', background: 'radial-gradient(circle, rgba(31,181,165,.16) 0%, rgba(31,181,165,0) 68%)'}} />
      <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920,
        WebkitMaskImage: 'linear-gradient(to bottom, black 0px, black 900px, rgba(0,0,0,.18) 990px, rgba(0,0,0,.18) 1500px, black 1600px)'}}>
      <div style={{position: 'absolute', left: -60, top: -cell - drift, width: cols * cell, height: rows * cell}}>
        {Array.from({length: rows * cols}, (_, i) => {
          const r = Math.floor(i / cols);
          const c = i % cols;
          const k = (r * 5 + c * 7) % 6;
          const rot = ((r * 37 + c * 53) % 50) - 25;
          return (
            <svg key={i} width="80" height="80" viewBox="0 0 80 80" style={{position: 'absolute',
              left: c * cell + (r % 2) * 90, top: r * cell, transform: `rotate(${rot}deg)`, opacity: (r + c) % 2 ? 0.5 : 0.32}}>
              <Doodle kind={k} color={(r + c) % 3 === 0 ? 'rgba(90,64,190,.45)' : 'rgba(255,255,255,.9)'} />
            </svg>
          );
        })}
      </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------- chat bubbles ----------

const Ticks: React.FC<{f: number; at: number}> = ({f, at}) => {
  // a sending ring that completes, then two ticks
  const p = interpolate(f, [at - 6, at + 16], [0.45, 1], clamp);
  if (p < 1) {
    return (
      <svg width="40" height="30" viewBox="0 0 40 30">
        <circle cx="20" cy="15" r="11" fill="none" stroke="rgba(31,181,165,.25)" strokeWidth="4" />
        <circle cx="20" cy="15" r="11" fill="none" stroke={TEAL} strokeWidth="4" strokeLinecap="round"
          strokeDasharray={`${p * 69} 69`} transform="rotate(-90 20 15)" />
      </svg>
    );
  }
  const d = sp(f, at + 16);
  return (
    <svg width="40" height="30" viewBox="0 0 40 30" style={{transform: `scale(${lerp(0.6, 1, d)})`}}>
      <path d="M3 16 L10 23 L22 8" fill="none" stroke={TEAL} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M17 21 L19 23 L31 8" fill="none" stroke={TEAL} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

const Heart: React.FC<{f: number; at: number}> = ({f, at}) => {
  if (f < at) return null;
  const a = sp(f, at, {damping: 9, stiffness: 180, mass: 0.6});
  return (
    <div style={{position: 'absolute', left: -26, bottom: -22, width: 76, height: 76, borderRadius: 38, background: WHITE,
      boxShadow: `0 8px 18px ${SHADOW}`, display: 'flex', alignItems: 'center', justifyContent: 'center',
      transform: `scale(${a})`}}>
      <svg width="44" height="40" viewBox="0 0 44 40">
        <path d="M22 38 C8 28 2 20 2 12 C2 6 7 2 12 2 C16 2 20 4 22 8 C24 4 28 2 32 2 C37 2 42 6 42 12 C42 20 36 28 22 38 Z" fill={PINK} />
      </svg>
    </div>
  );
};

const TeacherBubble: React.FC = () => (
  <div style={{position: 'relative', height: TH}}>
    <div style={{position: 'absolute', left: 70, bottom: 0, width: 86, height: 86, borderRadius: 43, background: TEAL,
      display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: HEAD, fontWeight: 700, fontSize: 48, color: WHITE}}>D</div>
    <div style={{position: 'absolute', left: 176, bottom: 0, height: TH, padding: '18px 34px 0 30px', boxSizing: 'border-box',
      background: WHITE, borderRadius: '34px 34px 34px 8px', boxShadow: `0 10px 24px ${SHADOW}`}}>
      <div style={{fontFamily: SANS, fontWeight: 800, fontSize: 34, color: TEAL, lineHeight: 1.1}}>Domla</div>
      <div style={{fontFamily: SANS, fontWeight: 800, fontSize: 60, color: INK, letterSpacing: -1.2, lineHeight: 1.25, marginTop: 4}}>
        Taqdimot tayyorlang!
      </div>
      <div style={{position: 'absolute', right: 30, top: 22, fontFamily: SANS, fontWeight: 600, fontSize: 26, color: GREYT}}>21:46</div>
    </div>
  </div>
);

const PhotoBubble: React.FC<{f: number; m: Extract<Msg, {kind: 'photo'}>}> = ({f, m}) => (
  <div style={{position: 'relative', height: PH}}>
    <div style={{position: 'absolute', right: 70, top: 0, width: SLW + 20, height: PH, background: OUTBUB,
      borderRadius: '30px 30px 8px 30px', boxShadow: `0 12px 28px ${SHADOW}`}}>
      <Img src={staticFile(`taqdimot/${m.src}.jpg`)} style={{position: 'absolute', left: 10, top: 10, width: SLW, height: SLH,
        objectFit: 'cover', borderRadius: 22, display: 'block'}} />
      <div style={{position: 'absolute', right: 22, bottom: 8, display: 'flex', alignItems: 'center', gap: 6}}>
        <div style={{fontFamily: SANS, fontWeight: 600, fontSize: 24, color: GREYT}}>{m.at < 150 ? '21:47' : '21:48'}</div>
        <Ticks f={f} at={m.at} />
      </div>
      {m.heart !== undefined && <Heart f={f} at={m.heart} />}
    </div>
  </div>
);

// The chat column: each new message slides the thread up so the newest one sits at the bottom of the window.
const Chat: React.FC<{f: number; still?: boolean}> = ({f, still}) => {
  let total = 0;
  let shown = 0;
  MSGS.forEach((m, i) => {
    const h = height(m) + (i ? GAP : 0);
    total += h;
    const at = m.kind === 'photo' ? m.at : 0;
    if (still) { if (at === 0) shown += h; return; }
    shown += at <= 0 ? h : h * sp(f, at, {damping: 17, stiffness: 120, mass: 0.8});
  });
  const top = WIN_BOTTOM - shown;
  return (
    <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: WIN_BOTTOM + 60, overflow: 'hidden',
      WebkitMaskImage: `linear-gradient(to bottom, transparent ${WIN_TOP - 120}px, black ${WIN_TOP - 6}px)`}}>
      <div style={{position: 'absolute', left: 0, top, width: 1080, height: total}}>
        {MSGS.map((m, i) => {
          const at = m.kind === 'photo' ? m.at : 0;
          if (!still && f < at) return null;
          if (still && at > 0) return null;
          const a = still || at <= 0 ? 1 : sp(f, at, {damping: 14, stiffness: 150, mass: 0.7});
          return (
            <div key={i} style={{marginTop: i ? GAP : 0, opacity: Math.min(1, a * 2),
              transform: `translateY(${(1 - a) * 60}px) scale(${lerp(0.9, 1, a)})`, transformOrigin: m.kind === 'photo' ? '92% 100%' : '10% 100%'}}>
              {m.kind === 'teacher' ? <TeacherBubble /> : <PhotoBubble f={still ? 400 : f} m={m} />}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ---------- type ----------

const head: React.CSSProperties = {fontFamily: HEAD, fontWeight: 700, color: INK, letterSpacing: -1, lineHeight: 1.0};
const sans: React.CSSProperties = {fontFamily: SANS, fontWeight: 800, letterSpacing: -1, lineHeight: 1.1};

const Pill: React.FC<{text: string; size: number}> = ({text, size}) => (
  <div style={{display: 'inline-block', background: INK, borderRadius: 24, padding: `${size * 0.2}px ${size * 0.42}px ${size * 0.26}px`,
    boxShadow: `0 14px 28px ${SHADOW}`}}>
    <div style={{...sans, fontSize: size, color: TEAL_L}}>{text}</div>
  </div>
);

const TEXT_TOP = 968;

const Opening: React.FC<{f: number}> = ({f}) => {
  const out = interpolate(f, [OPEN_OUT, OPEN_OUT + 10], [0, 1], clamp);
  return (
    <div style={{position: 'absolute', left: 70, top: TEXT_TOP, width: 820, opacity: 1 - out, transform: `translateY(${out * 50}px)`}}>
      <div style={{...head, fontSize: 132}}>Tayyor<br />taqdimot</div>
      <div style={{marginTop: 30}}><Pill text="buyurtma qiling" size={68} /></div>
    </div>
  );
};

const Block: React.FC<{f: number; at: number; out: number; lines: string[]}> = ({f, at, out, lines}) => {
  if (f < at - 2 || f > out + 14) return null;
  const leave = interpolate(f, [out, out + 10], [0, 1], clamp);
  return (
    <div style={{position: 'absolute', left: 70, top: TEXT_TOP + 20, width: 820, opacity: 1 - leave, transform: `translateY(${leave * 50}px)`}}>
      {lines.map((l, i) => {
        const a = sp(f, at + i * 5);
        return (
          <div key={i} style={{opacity: Math.min(1, a * 1.6), transform: `translateY(${(1 - a) * 70}px)`, marginTop: i ? 30 : 0}}>
            {i === 0 ? <div style={{...head, fontSize: 118}}>{l}</div> : <Pill text={l} size={66} />}
          </div>
        );
      })}
    </div>
  );
};

const Ending: React.FC<{f: number}> = ({f}) => {
  if (f < END) return null;
  const a = sp(f, END + 4);
  const b = sp(f, TG);
  const c = sp(f, SHARE);
  return (
    <>
      <div style={{position: 'absolute', left: 70, top: 962, width: 800, height: 146, borderRadius: 34, background: INK,
        boxShadow: `0 20px 40px ${SHADOW}`, display: 'flex', alignItems: 'center', justifyContent: 'center',
        opacity: Math.min(1, a * 2), transform: `scale(${lerp(0.85, 1, a)})`}}>
        <div style={{...head, color: WHITE, fontSize: 76, letterSpacing: -0.5}}><span style={{color: TEAL_L}}>@</span>TaqdimotKerakBot</div>
      </div>
      <div style={{position: 'absolute', left: 70, top: 1140, opacity: Math.min(1, b * 1.6), transform: `translateY(${(1 - b) * 60}px)`}}>
        <div style={{...head, fontSize: 104}}>Telegramda<br />qidiring</div>
      </div>
      <div style={{position: 'absolute', left: 70, top: 1376, width: 800, opacity: Math.min(1, c * 1.6),
        transform: `translateY(${(1 - c) * 60}px)`}}>
        <div style={{display: 'inline-flex', alignItems: 'center', background: WHITE, borderRadius: 28, padding: '18px 32px 20px 22px',
          boxShadow: `0 14px 28px ${SHADOW}`}}>
          <svg width="66" height="66" viewBox="0 0 74 74" style={{flexShrink: 0}}>
            <circle cx="37" cy="37" r="37" fill={TEAL} />
            <path d="M20 38 L54 24 L46 54 L37 43 Z" fill={WHITE} />
            <path d="M37 43 L54 24" stroke={TEAL} strokeWidth="3" />
          </svg>
          <div style={{...sans, fontSize: 44, color: INK, marginLeft: 22}}>Bu videoni<br />guruhingizga yuboring</div>
        </div>
      </div>
    </>
  );
};

const Video: React.FC = () => {
  useAssets();
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: L2}}>
      <Wallpaper f={f} />
      <Chat f={f} />
      {f < OPEN_OUT + 12 && <Opening f={f} />}
      {BLOCKS.map((b) => <Block key={b.at} f={f} {...b} />)}
      <Ending f={f} />
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 10, FRAMES - 30, FRAMES], [0, 0.28, 0.28, 0], clamp)} />
      {[58, 212, 344].map((at) => (
        <Sequence key={at} from={at}><Audio src={staticFile('audio/send.wav')} volume={0.16} /></Sequence>
      ))}
      <Sequence from={END}><Audio src={staticFile('audio/silk.wav')} volume={0.12} /></Sequence>
    </AbsoluteFill>
  );
};

// ---------- cover: the teacher's message, a real slide sent back with a heart, the offer in plain words ----------

const Cover: React.FC = () => {
  useAssets();
  return (
    <AbsoluteFill style={{background: L2}}>
      <Wallpaper f={30} />
      <div style={{position: 'absolute', left: 0, top: 70, width: 1080, height: 1920}}>
        <Chat f={400} still />
      </div>
      <div style={{position: 'absolute', left: 70, top: 1060, width: 940}}>
        <div style={{...head, fontSize: 140}}>Tayyor<br />taqdimot</div>
        <div style={{marginTop: 30}}><Pill text="buyurtma qiling" size={74} /></div>
        <div style={{...sans, marginTop: 34, fontSize: 54, color: INK}}>
          <span style={{color: TEAL}}>@</span>TaqdimotKerakBot
        </div>
      </div>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
