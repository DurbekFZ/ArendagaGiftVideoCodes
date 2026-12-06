import '@fontsource/paytone-one/400.css';
import {Lottie} from '@remotion/lottie';
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {
  AbsoluteFill, Audio, Easing, Freeze, Img, Sequence, cancelRender, continueRender, delayRender, interpolate,
  staticFile, useCurrentFrame,
} from 'remotion';
import {BODY, GiftData, clamp, useGifts} from '../kit';
import type {CustomVideo} from './registry';

// "DOSKA" — Ice Cream #192500 (Trio Scoop) on a slate chalkboard in the gift's own Dark Green. A three-step lesson:
// frame one already reads "Telegram NFT sovg‘a ijarasi / Kuniga 750 so‘m" in chalk under the large ice cream, which a
// pink chalk circle rings at once; three chalk step circles at the top left promise what comes next. Then a felt eraser
// wipes the board between steps (1 · Giftni tanlang / Beanie 0,5% — 2 · 3–30 kunga oling / Profilingizda turadi —
// 3 · @ArendagaGiftBot, Kuniga 750 so‘m, ↑ Havola profilda), leaving the soft smear a real eraser leaves.
// Gift top right (x 480–960, y 230–860), text in the lower-left column (x 70–~820, y 930–1500). Silent, calm pad music.
const ID = 'V20261206a';
const GIFT = 'icecream-192500'; // Trio Scoop model 3%, Dark Green backdrop 1.5%, Beanie symbol 0.5%; 750 so‘m a day
const HEAD = "'Paytone One', sans-serif";

// Palette. Gift: candy pink, lemon and chocolate scoops on a wooden stick, Dark Green backdrop (#516341 → #2b452f).
// Background family: that dark green as slate; accent: the pink scoop as pink chalk (green's complement); neutrals:
// chalk white and the chocolate scoop as the wooden frame. Lemon appears only as one chalk stick on the ledge.
const SLATE_C = '#46593a';
const SLATE_E = '#25351f';
const CHALK = '#f4f1e4';
const PINK = '#ff93cf';
const WOOD = '#7a4a2c';
const WOOD_D = '#4f2d19';
const LEMON = '#ffe07a';

// Timeline (30 fps).
const FRAMES = 597; // 19.9 s
const ERASE = [126, 256, 386]; // the eraser crosses the text column (16 frames)
const SWEEP = 16;
const IN = [0, 140, 270, 400]; // blocks arrive (7-frame chalk-dust fade)
const LINK_IN = 440;

// Gift: the bar fills ~30–76% of its box across and ~20–80% down. Whole and facing the viewer only on Lottie frames
// 150–179 and 0–6 (checked on 16 poses); the bites in between are never shown.
const GS = 1050;
const GX = 690;
const GY = 545;

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([`400 10px "Paytone One"`, `800 10px Manrope`]
      .map((font) => document.fonts.load(font, 'Kuniga 750 so‘m 3–30 kunga oling Giftni tanlang 0,5% ↑ @ArendagaGiftBot SOVG‘A')))
      .then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

/** Chalk grain: rough edges and tiny gaps, fixed seed so nothing shimmers. */
const ChalkDefs: React.FC = () => (
  <svg width={0} height={0} style={{position: 'absolute'}}>
    <defs>
      <filter id="chalk" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={4} result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale={3.5} xChannelSelector="R" yChannelSelector="G" result="d" />
        <feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves={1} seed={9} result="g" />
        <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.0 1.85" result="mask" />
        <feComposite in="d" in2="mask" operator="in" />
      </filter>
      <filter id="board">
        <feTurbulence type="fractalNoise" baseFrequency="0.012 0.03" numOctaves={3} seed={12} />
        <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.9 -0.35" />
      </filter>
    </defs>
  </svg>
);

/** The slate: dark green with a lighter centre, faint cloudy traces of old chalk, a wooden frame and a ledge. */
const Board: React.FC = () => (
  <AbsoluteFill style={{background: `radial-gradient(ellipse 90% 70% at 55% 42%, ${SLATE_C} 0%, #3a4c31 55%, ${SLATE_E} 100%)`}}>
    <svg width={1080} height={1920} style={{position: 'absolute', opacity: 0.07}}>
      <rect width={1080} height={1920} filter="url(#board)" />
    </svg>
    {/* old smears */}
    {[[260, 700, 520, 90, -6], [620, 1240, 640, 120, 4], [380, 1520, 560, 80, -3]].map(([x, y, w, h, r], i) => (
      <div key={i} style={{position: 'absolute', left: x - w / 2, top: y - h / 2, width: w, height: h, borderRadius: '50%',
        background: CHALK, opacity: 0.045, filter: 'blur(26px)', transform: `rotate(${r}deg)`}} />
    ))}
    {/* wooden frame */}
    <div style={{position: 'absolute', inset: 0, border: `26px solid ${WOOD}`,
      boxShadow: `inset 0 0 0 4px ${WOOD_D}, inset 0 0 60px rgba(0,0,0,.45)`}} />
    {/* ledge with chalk sticks */}
    <div style={{position: 'absolute', left: 0, right: 0, top: 1700, height: 64, background: `linear-gradient(${'#94603c'}, ${WOOD} 45%, ${WOOD_D})`,
      boxShadow: '0 -6px 18px rgba(0,0,0,.35)'}} />
    {[[180, CHALK, -4], [300, PINK, 6], [700, LEMON, -2]].map(([x, c, r], i) => (
      <div key={i} style={{position: 'absolute', left: x as number, top: 1678, width: 120, height: 24, borderRadius: 12,
        background: c as string, transform: `rotate(${r}deg)`, boxShadow: '0 4px 6px rgba(0,0,0,.35)'}} />
    ))}
  </AbsoluteFill>
);

/** A path that draws itself on (decoration only; text never draws on). */
const Stroke: React.FC<{d: string; f: number; at: number; len?: number; dur?: number; color: string; w: number}> =
  ({d, f, at, len = 3000, dur = 16, color, w}) => {
    const p = interpolate(f, [at, at + dur], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
    if (p <= 0) return null;
    return <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round"
      strokeDasharray={len} strokeDashoffset={len * (1 - p)} />;
  };

/** The pink chalk ring around the ice cream (drawn at once) and a few chalk sparkles. */
const Doodles: React.FC<{f: number}> = ({f}) => {
  const ring = 'M 690 210 C 900 205, 1010 380, 1000 560 C 990 760, 840 880, 650 870 C 450 860, 370 690, 385 520 C 400 330, 540 225, 720 228';
  const spark = (x: number, y: number, s: number) => `M ${x} ${y - s} L ${x} ${y + s} M ${x - s} ${y} L ${x + s} ${y}`;
  const tw = (k: number) => 0.75 + 0.25 * Math.sin(f / 9 + k * 2);
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', filter: 'url(#chalk)'}}>
      <Stroke d={ring} f={f} at={-4} dur={18} color={PINK} w={13} len={2300} />
      <g opacity={tw(0)}><Stroke d={spark(965, 290, 26)} f={f} at={14} dur={8} color={CHALK} w={8} len={120} /></g>
      <g opacity={tw(1)}><Stroke d={spark(420, 340, 20)} f={f} at={18} dur={8} color={PINK} w={7} len={100} /></g>
      <g opacity={tw(2)}><Stroke d={spark(1010, 760, 18)} f={f} at={22} dur={8} color={CHALK} w={7} len={90} /></g>
    </svg>
  );
};

/** Three chalk circles at the top left; the current step is filled pink. */
const Steps: React.FC<{f: number}> = ({f}) => {
  const cur = f >= IN[3] ? 3 : f >= IN[2] ? 2 : f >= IN[1] ? 1 : 0;
  return (
    <div style={{position: 'absolute', left: 70, top: 250, display: 'flex', gap: 22, filter: 'url(#chalk)'}}>
      {[1, 2, 3].map((n) => {
        const on = n === cur;
        const done = n < cur;
        const t = interpolate(f, [IN[n], IN[n] + 8], [0, 1], clamp);
        return (
          <div key={n} style={{width: 92, height: 92, borderRadius: '50%', border: `7px solid ${on || done ? PINK : CHALK}`,
            background: on ? PINK : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center',
            transform: `scale(${on ? 1 + 0.18 * Math.sin(t * Math.PI) : 1})`, opacity: on || done || cur === 0 ? 1 : 0.55}}>
            <div style={{fontFamily: HEAD, fontSize: 52, color: on ? SLATE_E : done ? PINK : CHALK, lineHeight: 1, marginTop: -4}}>{n}</div>
          </div>
        );
      })}
    </div>
  );
};

/** The gift, seeked to a whole pose only: it rocks slowly between Lottie frames 150 and 186 (mod 180). Seeked twice so
 * lottie-web never keeps a stale state. */
const IceCream: React.FC<{data: GiftData; f: number; still?: boolean}> = ({data, f, still}) => {
  const anim = useRef<{goToAndStop: (v: number, isFrame: boolean) => void} | null>(null);
  const k = (f % 120) / 120;
  const target = still ? 0 : Math.round(150 + 36 * (k < 0.5 ? k * 2 : 2 - k * 2)) % 180;
  useLayoutEffect(() => {
    if (!anim.current) return;
    anim.current.goToAndStop(target === 0 ? 1 : target - 1, true);
    anim.current.goToAndStop(target, true);
  });
  // a little hop each time the eraser passes, and a slow float
  const hop = ERASE.reduce((a, e) => {
    const t = f - e - 4;
    return t < 0 || t > 18 ? a : a + Math.sin((t / 18) * Math.PI) * 26;
  }, 0);
  const y = GY + (still ? 0 : Math.sin(f / 26) * 10 - hop);
  return (
    <div style={{position: 'absolute', left: GX - GS / 2, top: y - GS / 2, width: GS, height: GS,
      filter: 'drop-shadow(0 30px 34px rgba(10,18,8,.5))'}}>
      <Freeze frame={target}>
        <Lottie animationData={data.gift} renderer="canvas" style={{width: GS, height: GS}}
          onAnimationLoaded={(a) => {
            anim.current = a;
            a.goToAndStop(target === 0 ? 1 : target - 1, true);
            a.goToAndStop(target, true);
          }} />
      </Freeze>
    </div>
  );
};

/** The eraser: crosses the text column in a zigzag and leaves a soft smear behind. */
const zig = (p: number) => ({x: interpolate(p, [0, 1], [-260, 1180]), y: 1200 + 210 * Math.sin(p * Math.PI * 3)});
const Eraser: React.FC<{f: number}> = ({f}) => (
  <>
    {ERASE.map((e, i) => {
      const p = interpolate(f, [e, e + SWEEP], [0, 1], clamp);
      if (p <= 0) return null;
      const pts = Array.from({length: Math.ceil(p * 40) + 1}, (_, j) => zig(Math.min(p, j / 40)));
      const smear = interpolate(f, [e + SWEEP, e + SWEEP + 60], [0.085, 0.04], clamp);
      // the newest smear sits on top; older ones fade as later wipes go over them
      const later = ERASE.slice(i + 1).some((l) => f >= l + SWEEP);
      const {x, y} = zig(p);
      return (
        <React.Fragment key={e}>
          <svg width={1080} height={1920} style={{position: 'absolute', opacity: later ? 0.5 : 1, filter: 'blur(14px)'}}>
            <polyline points={pts.map((q) => `${q.x},${q.y}`).join(' ')} fill="none" stroke={CHALK} strokeWidth={150}
              strokeLinecap="round" strokeLinejoin="round" opacity={smear} />
          </svg>
          {p < 1 && (
            <div style={{position: 'absolute', left: x - 150, top: y - 62, width: 300, height: 124,
              transform: `rotate(${-10 + 14 * Math.cos(p * Math.PI * 3)}deg)`, filter: 'drop-shadow(0 18px 18px rgba(0,0,0,.45))'}}>
              <div style={{position: 'absolute', inset: '0 0 34px 0', borderRadius: '22px 22px 8px 8px',
                background: 'linear-gradient(#b47c50, #8a5634)'}} />
              <div style={{position: 'absolute', left: 6, right: 6, bottom: 0, height: 40, borderRadius: '6px 6px 14px 14px',
                background: 'linear-gradient(#6d6a64, #4a4743)'}} />
              <div style={{position: 'absolute', left: 18, right: 18, bottom: 6, height: 10, borderRadius: 5, background: CHALK, opacity: 0.35}} />
            </div>
          )}
        </React.Fragment>
      );
    })}
  </>
);

const head = (size: number, color: string): React.CSSProperties =>
  ({fontFamily: HEAD, fontSize: size, color, lineHeight: 1, whiteSpace: 'nowrap', letterSpacing: -size * 0.01});
const body = (size: number, color: string): React.CSSProperties =>
  ({fontFamily: BODY, fontWeight: 800, fontSize: size, color, lineHeight: 1.1, whiteSpace: 'nowrap'});

/** A label boxed in a chalk outline. */
const Tag: React.FC<{text: string; color?: string}> = ({text, color = CHALK}) => (
  <div style={{display: 'inline-block', ...body(44, color), border: `5px solid ${color}`, borderRadius: 16, padding: '10px 22px 12px',
    letterSpacing: 1.5}}>{text}</div>
);

/** One block of text in the column. Arrives whole like a puff of chalk dust (7 frames); vanishes as the eraser passes. */
const Block: React.FC<{f: number; at: number; out?: number; top?: number; children: React.ReactNode}> =
  ({f, at, out, top = 930, children}) => {
    const tin = at === 0 ? 1 : interpolate(f, [at, at + 7], [0, 1], {...clamp, easing: Easing.out(Easing.quad)});
    const tout = out === undefined ? 1 : interpolate(f, [out + 2, out + 10], [1, 0], clamp);
    if (tin <= 0 || tout <= 0) return null;
    return (
      <div style={{position: 'absolute', left: 70, top, opacity: tin * tout, filter: `url(#chalk) blur(${(1 - tin) * 6}px)`,
        transform: `scale(${1.03 - 0.03 * tin})`, transformOrigin: 'left top'}}>{children}</div>
    );
  };

const Open: React.FC = () => (
  <div>
    <Tag text="TELEGRAM NFT SOVG‘A IJARASI" />
    <div style={{...head(100, CHALK), marginTop: 34}}>Kuniga</div>
    <div style={{display: 'flex', alignItems: 'baseline', gap: 22, marginTop: 6}}>
      <div style={head(250, PINK)}>750</div>
      <div style={head(116, CHALK)}>so‘m</div>
    </div>
  </div>
);

const One: React.FC = () => (
  <div>
    <Tag text="1-QADAM" color={PINK} />
    <div style={{...head(124, CHALK), marginTop: 34}}>Giftni</div>
    <div style={{...head(124, CHALK), marginTop: 6}}>tanlang</div>
    <div style={{...body(64, CHALK), marginTop: 40}}>Beanie belgisi — <span style={{color: PINK}}>0,5%</span></div>
  </div>
);

const Two: React.FC = () => (
  <div>
    <Tag text="2-QADAM" color={PINK} />
    <div style={{display: 'flex', alignItems: 'baseline', gap: 22, marginTop: 34}}>
      <div style={head(190, PINK)}>3–30</div>
      <div style={head(110, CHALK)}>kunga</div>
    </div>
    <div style={{...head(110, CHALK), marginTop: 4}}>oling</div>
    <div style={{...body(64, CHALK), marginTop: 36}}>Profilingizda turadi</div>
  </div>
);

const Three: React.FC = () => (
  <div>
    <Tag text="3-QADAM" color={PINK} />
    <div style={{...head(92, CHALK), marginTop: 30}}>Kuniga</div>
    <div style={{display: 'flex', alignItems: 'baseline', gap: 20, marginTop: 4}}>
      <div style={head(180, PINK)}>750</div>
      <div style={head(96, CHALK)}>so‘m</div>
    </div>
    <div style={{alignItems: 'center', gap: 18, marginTop: 26, padding: '10px 34px 10px 10px', borderRadius: 999,
      background: CHALK, display: 'flex', width: 'fit-content'}}>
      <Img src={staticFile('logo.png')} style={{width: 80, height: 80, borderRadius: '50%'}} />
      <div style={body(56, SLATE_E)}>@ArendagaGiftBot</div>
    </div>
  </div>
);

const Link: React.FC = () => <div style={body(60, CHALK)}>↑ Havola profilda</div>;

const Video: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  const f = useCurrentFrame();
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: SLATE_E, overflow: 'hidden'}}>
      <ChalkDefs />
      <Board />
      <Doodles f={f} />
      <IceCream data={data} f={f} />
      <Steps f={f} />
      <Eraser f={f} />
      <Block f={f} at={IN[0]} out={ERASE[0]}><Open /></Block>
      <Block f={f} at={IN[1]} out={ERASE[1]}><One /></Block>
      <Block f={f} at={IN[2]} out={ERASE[2]}><Two /></Block>
      <Block f={f} at={IN[3]}><Three /></Block>
      <Block f={f} at={LINK_IN} top={1452}><Link /></Block>
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 12, FRAMES - 30, FRAMES], [0, 0.28, 0.28, 0], clamp)} />
      <Audio src={staticFile('audio/chalkline.wav')} volume={0.22} />
      {ERASE.map((e) => (
        <Sequence key={e} from={e - 1}><Audio src={staticFile('audio/eraser.wav')} volume={0.26} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};

const Cover: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: SLATE_E, overflow: 'hidden'}}>
      <ChalkDefs />
      <Board />
      <Doodles f={60} />
      <IceCream data={data} f={0} still />
      <Steps f={0} />
      <Block f={0} at={0}><Open /></Block>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
