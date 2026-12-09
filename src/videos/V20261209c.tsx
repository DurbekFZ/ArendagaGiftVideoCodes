import '@fontsource/bodoni-moda/900.css';
import '@fontsource/bodoni-moda/700.css';
import {Lottie} from '@remotion/lottie';
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {
  AbsoluteFill, Audio, Easing, Freeze, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, random, spring,
  staticFile, useCurrentFrame,
} from 'remotion';
import {BODY, GiftData, clamp, useGifts} from '../kit';
import type {CustomVideo} from './registry';

// "ROOK YURISHI" — Whip Cupcake #40503, whose Rook symbol (0.5%) is a chess piece. A quiet chess club at night: a big
// board in perspective under a lamp, deep forest-green felt around it. From frame one the cupcake stands one square
// back, a gold square marks its move and a flat ivory pawn waits on it; at 0.4 s the cupcake slides forward like a
// rook, takes the pawn (which spins off the board), lands with a soft wooden thock and plays its own animation. Every
// block of text moves like a rook too: in along a straight line, hard stop, out the same way. Silent, calm pads.
const ID = 'V20261209c';
const GIFT = 'whipcupcake-40503'; // Wasteland 2.5%, Dark Green backdrop 1.2%, Rook symbol 0.5%; 750 so‘m a day
const HEAD = "'Bodoni Moda', serif";

// Palette. Gift: steel-blue cup, orange-cream frosting, a small red car, on its Dark Green backdrop (#516341/#2b452f).
// Background family: those greens, deepened for the felt and the dark squares; accent: brass gold (warm, opposite the
// greens, analogous to the frosting); neutrals: warm ivory and a green-black ink. No extra hue.
const FELT = ['#24402b', '#18301f', '#0e1f14'];
const DARK_SQ = '#3c5634';
const LIGHT_SQ = '#cfc4a6';
const GOLD = '#f0b545';
const IVORY = '#f7f0de';
const INK = '#0f1d13';

// Timeline (30 fps).
const FRAMES = 591; // 19.7 s
const MOVE = [12, 26]; // the rook move: start, stop
const HIT = 15; // the cupcake meets the pawn
const BLOCKS = [
  {at: 0, out: 130},
  {at: 140, out: 272},
  {at: 282, out: 414},
  {at: 424},
];
const IN = 10; // frames for a block to slide in
const OUT = 8;
const PLAYS = [MOVE[1] + 2, 296]; // the gift's own 180-frame cycle (60 fps) plays here; otherwise it holds pose 0
const BOT_IN = 456;
const LINK_IN = 488;

// The board in perspective: board point (u, v) -> screen. u is x on the near plane, v the depth away from it.
const CX = 470; // vanishing point x (the text and gift column)
const HZ = 640; // horizon
const NEAR = 2000; // screen y of v = 0
const D = 600;
const S = 320; // square size in board units
const V0 = 240; // a row edge; squares run v = V0 + n*S
const k = (v: number) => D / (D + v);
const px = (u: number, v: number) => CX + (u - CX) * k(v);
const py = (v: number) => HZ + (NEAR - HZ) * k(v);

const GV_FROM = V0 + S * 1.5; // 720: centre of the square behind
const GV_TO = V0 + S * 0.5; // 400: centre of the target square
const BOX = 1040; // gift box at the target square (scale 1)
const BASE_OFF = 0.28; // cup bottom sits this far below the box centre (fraction of the box)

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([`900 10px 'Bodoni Moda'`, `700 10px 'Bodoni Moda'`, `800 10px Manrope`]
      .map((font) => document.fonts.load(font, 'Kuniga 750 so‘m 0,5% 3–30 ↑ @ArendagaGiftBot o‘g‘ SOVG‘A')))
      .then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

/** Depth of the cupcake on the board at frame f. */
const giftV = (f: number) =>
  interpolate(f, MOVE, [GV_FROM, GV_TO], {...clamp, easing: Easing.bezier(0.55, 0, 0.2, 1)});

/** Felt, lamp light, the board in perspective with a fog towards the horizon, slow dust in the lamp light. */
const Scene: React.FC<{f: number}> = ({f}) => {
  const squares: React.ReactNode[] = [];
  for (let r = -1; r < 10; r++) {
    const v1 = V0 + r * S;
    const v2 = v1 + S;
    for (let c = -6; c < 7; c++) {
      const u1 = CX - S / 2 + c * S;
      const u2 = u1 + S;
      const pts = [[px(u1, v1), py(v1)], [px(u2, v1), py(v1)], [px(u2, v2), py(v2)], [px(u1, v2), py(v2)]]
        .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
      squares.push(<polygon key={`${r}:${c}`} points={pts} fill={(r + c) % 2 === 0 ? LIGHT_SQ : DARK_SQ} />);
    }
  }
  // the target square: gold, pulsing until the move, a flash when the cupcake lands, then a calm glow
  const pulse = f < MOVE[1] ? 0.55 + 0.25 * Math.sin(f / 2.2) : interpolate(f, [MOVE[1], MOVE[1] + 4, MOVE[1] + 30], [1, 1, 0.35], clamp);
  const tv1 = V0;
  const tv2 = V0 + S;
  const tu1 = CX - S / 2;
  const tu2 = CX + S / 2;
  const target = [[px(tu1, tv1), py(tv1)], [px(tu2, tv1), py(tv1)], [px(tu2, tv2), py(tv2)], [px(tu1, tv2), py(tv2)]]
    .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  // ripple across the board when the cupcake lands
  const rt = f - MOVE[1];
  const ripple = rt >= 0 && rt < 30 ? rt / 30 : -1;
  const motes = Array.from({length: 22}).map((_, i) => {
    const x0 = 120 + random(`mx${i}`) * 760;
    const y0 = 760 + random(`my${i}`) * 700;
    const sp = 0.25 + random(`ms${i}`) * 0.4;
    return {x: x0 + Math.sin(f / 40 + i) * 18, y: y0 - ((f * sp) % 260), r: 2 + random(`mr${i}`) * 3, o: 0.15 + random(`mo${i}`) * 0.25};
  });
  return (
    <AbsoluteFill style={{background: `linear-gradient(180deg, ${FELT[2]} 0%, ${FELT[1]} 30%, ${FELT[0]} 60%, ${FELT[1]} 100%)`}}>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <defs>
          <linearGradient id="fog" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={FELT[1]} stopOpacity={1} />
            <stop offset="0.35" stopColor={FELT[1]} stopOpacity={0.85} />
            <stop offset="1" stopColor={FELT[1]} stopOpacity={0} />
          </linearGradient>
          <radialGradient id="lamp" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor={IVORY} stopOpacity={0.22} />
            <stop offset="0.6" stopColor={IVORY} stopOpacity={0.06} />
            <stop offset="1" stopColor={IVORY} stopOpacity={0} />
          </radialGradient>
          <radialGradient id="vig" cx="0.45" cy="0.62" r="0.75">
            <stop offset="0.55" stopColor="#000" stopOpacity={0} />
            <stop offset="1" stopColor="#000" stopOpacity={0.55} />
          </radialGradient>
        </defs>
        {squares}
        <polygon points={target} fill={GOLD} opacity={0.35 * pulse} />
        <polygon points={target} fill="none" stroke={GOLD} strokeWidth={6} opacity={0.6 + 0.4 * pulse} strokeLinejoin="round" />
        {ripple >= 0 && (
          <ellipse cx={CX} cy={py(GV_TO)} rx={200 + ripple * 520} ry={(200 + ripple * 520) * 0.28} fill="none" stroke={GOLD}
            strokeWidth={6 * (1 - ripple) + 1} opacity={0.8 * (1 - ripple)} />
        )}
        {/* fog: the far board melts into the felt */}
        <rect x={0} y={HZ} width={1080} height={py(V0 + S * 4.2) - HZ} fill="url(#fog)" />
        <rect x={0} y={0} width={1080} height={HZ + 2} fill={FELT[1]} opacity={0} />
        {/* the lamp's pool of light on the board */}
        <ellipse cx={CX} cy={1300} rx={620} ry={520} fill="url(#lamp)" />
        {motes.map((m, i) => <circle key={i} cx={m.x} cy={m.y} r={m.r} fill={IVORY} opacity={m.o} />)}
        <rect x={0} y={0} width={1080} height={1920} fill="url(#vig)" />
      </svg>
    </AbsoluteFill>
  );
};

/** A flat ivory pawn silhouette, base centred at (0,0), 300 units tall. */
const PawnShape: React.FC = () => (
  <g>
    <ellipse cx={0} cy={-6} rx={110} ry={22} fill={INK} opacity={0.35} />
    <path d={`M -105 0 L 105 0 Q 108 -30 80 -42 L 58 -52 Q 50 -110 34 -150 L 56 -160 Q 62 -176 44 -184
      Q 78 -214 76 -246 Q 72 -300 0 -304 Q -72 -300 -76 -246 Q -78 -214 -44 -184 Q -62 -176 -56 -160 L -34 -150
      Q -50 -110 -58 -52 L -80 -42 Q -108 -30 -105 0 Z`} fill={IVORY} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
    <path d="M -46 -270 Q -30 -292 0 -294" stroke="#ffffff" strokeWidth={10} strokeLinecap="round" fill="none" opacity={0.7} />
  </g>
);

/** The pawn on the target square; at HIT it is knocked off the board, spinning, to the lower left. */
const Pawn: React.FC<{f: number}> = ({f}) => {
  const t = interpolate(f, [HIT, HIT + 16], [0, 1], {...clamp, easing: Easing.out(Easing.quad)});
  if (t >= 1) return null;
  const s = k(GV_TO) * 1.25;
  const x = CX + 30 - t * 720;
  const y = py(GV_TO) - t * 220 + t * t * 760;
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
      <g transform={`translate(${x} ${y}) rotate(${-t * 220}) scale(${s * (1 + t * 0.35)})`}><PawnShape /></g>
    </svg>
  );
};

/** Gift pose: holds pose 0 (square, whole) and plays its own cycle (180 frames at 60 fps = 90 video frames) at PLAYS. */
const giftFrame = (f: number) => {
  for (const p of PLAYS) {
    if (f >= p && f < p + 90) return (f - p) * 2;
  }
  return 0;
};

const Cupcake: React.FC<{data: GiftData; f: number; still?: boolean}> = ({data, f, still}) => {
  const anim = useRef<{goToAndStop: (v: number, isFrame: boolean) => void} | null>(null);
  const target = still ? 0 : giftFrame(f);
  useLayoutEffect(() => {
    if (!anim.current) return;
    anim.current.goToAndStop(target === 0 ? 1 : target - 1, true);
    anim.current.goToAndStop(target, true);
  });
  const v = giftV(still ? 0 : f);
  const sc = k(v) / k(GV_TO);
  const base = py(v);
  // a little lean while sliding, a small settle after the stop
  const moving = interpolate(f, [MOVE[0], (MOVE[0] + MOVE[1]) / 2, MOVE[1]], [0, 1, 0], clamp);
  const after = f - MOVE[1];
  const squash = !still && after >= 0 && after < 14 ? Math.sin((after / 14) * Math.PI) * 0.035 * Math.exp(-after / 8) : 0;
  const box = BOX * sc;
  return (
    <>
      <div style={{position: 'absolute', left: CX - 280 * sc, top: base - 34 * sc, width: 560 * sc, height: 68 * sc, borderRadius: '50%',
        background: 'radial-gradient(ellipse, rgba(10,20,12,.55) 0%, rgba(10,20,12,0) 70%)'}} />
      <div style={{position: 'absolute', left: CX - box / 2, top: base - BASE_OFF * box - box / 2, width: box, height: box,
        transform: `rotate(${(still ? 0 : moving) * -2.5}deg) scale(${1 + squash}, ${1 - squash})`, transformOrigin: `50% ${50 + BASE_OFF * 100}%`,
        filter: 'drop-shadow(0 16px 20px rgba(5,12,7,.45))'}}>
        <Freeze frame={target}>
          <Lottie animationData={data.gift} renderer="canvas" style={{width: box, height: box}}
            onAnimationLoaded={(a) => {
              anim.current = a;
              a.goToAndStop(target === 0 ? 1 : target - 1, true);
              a.goToAndStop(target, true);
            }} />
        </Freeze>
      </div>
    </>
  );
};

/** Speed lines behind the cupcake while it slides forward. */
const Streaks: React.FC<{f: number}> = ({f}) => {
  const o = interpolate(f, [MOVE[0] + 2, MOVE[0] + 6, MOVE[1] - 2, MOVE[1] + 4], [0, 0.6, 0.6, 0], clamp);
  if (o <= 0) return null;
  const v = giftV(f);
  const y = py(v);
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
      {[-1, 1].map((s) => [0, 1, 2].map((i) => {
        const x = CX + s * (300 + i * 46) * k(v) / k(GV_TO);
        return <line key={`${s}${i}`} x1={x} y1={y - 380 + i * 90} x2={x} y2={y - 520 + i * 90 - 60} stroke={IVORY}
          strokeWidth={6} strokeLinecap="round" opacity={o * (1 - i * 0.25)} />;
      }))}
    </svg>
  );
};

const head = (size: number, color: string, weight = 900): React.CSSProperties =>
  ({fontFamily: HEAD, fontWeight: weight, fontSize: size, color, lineHeight: 1, letterSpacing: -size * 0.01, whiteSpace: 'nowrap'});
const body = (size: number, color: string): React.CSSProperties =>
  ({fontFamily: BODY, fontWeight: 800, fontSize: size, color, lineHeight: 1.1, whiteSpace: 'nowrap'});

const Tag: React.FC<{text: string}> = ({text}) => (
  <div style={{display: 'inline-flex', alignItems: 'center', gap: 16, ...body(38, INK), background: GOLD, padding: '10px 26px 12px 18px',
    borderRadius: 10, letterSpacing: 1.5}}>
    <div style={{width: 22, height: 22, background: INK, borderRadius: 3}} />
    {text}
  </div>
);

/** A small flat gold rook, the symbol the gift carries. */
const RookIcon: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size} viewBox="0 0 100 100">
    <path d="M 22 92 L 78 92 L 78 82 L 70 76 L 66 44 L 74 38 L 74 14 L 63 14 L 63 22 L 56 22 L 56 14 L 44 14 L 44 22 L 37 22
      L 37 14 L 26 14 L 26 38 L 34 44 L 30 76 L 22 82 Z" fill={GOLD} />
  </svg>
);

/** A block of text that moves like a rook: in from the left along a straight line, hard stop; out to the right. */
const Block: React.FC<{f: number; at: number; out?: number; top?: number; children: React.ReactNode}> = ({f, at, out, top = 250, children}) => {
  const t = f - at;
  if (t < 0 && at > 0) return null;
  const inP = at === 0 ? 1 : interpolate(t, [0, IN], [0, 1], {...clamp, easing: Easing.out(Easing.exp)});
  const outP = out === undefined ? 0 : interpolate(f, [out - OUT, out], [0, 1], {...clamp, easing: Easing.in(Easing.cubic)});
  if (outP >= 1) return null;
  const x = 72 - (1 - inP) * 140 + outP * 160;
  return <div style={{position: 'absolute', left: x, top, opacity: Math.min(inP * 1.6, 1) * (1 - outP)}}>{children}</div>;
};

const Price: React.FC<{big?: number}> = ({big = 230}) => (
  <>
    <div style={{...head(92, IVORY, 700), marginTop: 30}}>Kuniga</div>
    <div style={{display: 'flex', alignItems: 'baseline', gap: 26, marginTop: 0}}>
      <div style={head(big, GOLD)}>750</div>
      <div style={head(big * 0.56, IVORY)}>so‘m</div>
    </div>
  </>
);

const Opening: React.FC = () => (
  <div>
    <Tag text="TELEGRAM NFT SOVG‘A IJARASI" />
    <Price />
  </div>
);

const Rare: React.FC = () => (
  <div>
    <Tag text="WHIP CUPCAKE" />
    <div style={{display: 'flex', alignItems: 'center', gap: 18, marginTop: 30}}>
      <RookIcon size={110} />
      <div style={head(100, IVORY, 700)}>Rook belgisi</div>
    </div>
    <div style={{display: 'flex', alignItems: 'baseline', gap: 24, marginTop: 10}}>
      <div style={head(76, IVORY, 700)}>atigi</div>
      <div style={head(200, GOLD)}>0,5%</div>
    </div>
  </div>
);

const Term: React.FC = () => (
  <div>
    <Tag text="IJARA MUDDATI" />
    <div style={{display: 'flex', alignItems: 'baseline', gap: 28, marginTop: 30}}>
      <div style={head(210, GOLD)}>3–30</div>
      <div style={head(120, IVORY)}>kun</div>
    </div>
    <div style={{...body(62, IVORY), marginTop: 22}}>Profilingizda turadi</div>
  </div>
);

const Final: React.FC = () => (
  <div style={{marginTop: -30}}>
    <Price big={210} />
  </div>
);

const BotLine: React.FC<{f: number}> = ({f}) => {
  if (f < BOT_IN) return null;
  const b = interpolate(f - BOT_IN, [0, IN], [0, 1], {...clamp, easing: Easing.out(Easing.exp)});
  const l = interpolate(f, [LINK_IN, LINK_IN + IN], [0, 1], {...clamp, easing: Easing.out(Easing.exp)});
  return (
    <div style={{position: 'absolute', left: 72, top: 610}}>
      <div style={{display: 'inline-flex', alignItems: 'center', gap: 18, padding: '10px 36px 10px 10px', borderRadius: 999,
        background: IVORY, opacity: Math.min(1, b * 1.6), transform: `translateX(${(1 - b) * -140}px)`}}>
        <Img src={staticFile('logo.png')} style={{width: 84, height: 84, borderRadius: '50%'}} />
        <div style={body(58, INK)}>@ArendagaGiftBot</div>
      </div>
      <div style={{...body(52, GOLD), marginTop: 22, marginLeft: 8, opacity: Math.min(1, l * 1.6),
        transform: `translateX(${(1 - l) * -140}px)`}}>↑ Havola profilda</div>
    </div>
  );
};

const Frame: React.FC<{data: GiftData; f: number; still?: boolean}> = ({data, f, still}) => (
  <>
    <Scene f={f} />
    <Streaks f={still ? 0 : f} />
    <Cupcake data={data} f={f} still={still} />
    <Pawn f={still ? 0 : f} />
  </>
);

const Video: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  const f = useCurrentFrame();
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: FELT[1], overflow: 'hidden'}}>
      <Frame data={data} f={f} />
      <Block f={f} at={BLOCKS[0].at} out={BLOCKS[0].out}><Opening /></Block>
      <Block f={f} at={BLOCKS[1].at} out={BLOCKS[1].out}><Rare /></Block>
      <Block f={f} at={BLOCKS[2].at} out={BLOCKS[2].out}><Term /></Block>
      <Block f={f} at={BLOCKS[3].at}><Final /></Block>
      <BotLine f={f} />
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 10, FRAMES - 30, FRAMES], [0, 0.28, 0.28, 0], clamp)} />
      <Sequence from={MOVE[1] - 12}><Audio src={staticFile('audio/rookslide.wav')} volume={0.4} /></Sequence>
      {BLOCKS.slice(1).map((b) => (
        <Sequence key={b.at} from={b.at}><Audio src={staticFile('audio/silk.wav')} volume={0.09} /></Sequence>
      ))}
      <Sequence from={BOT_IN}><Audio src={staticFile('audio/silk.wav')} volume={0.09} /></Sequence>
    </AbsoluteFill>
  );
};

const Cover: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: FELT[1], overflow: 'hidden'}}>
      <Frame data={data} f={0} still />
      <Block f={0} at={0}><Opening /></Block>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
