import '@fontsource/unbounded/700.css';
import '@fontsource/unbounded/800.css';
import {Lottie} from '@remotion/lottie';
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {
  AbsoluteFill, Audio, Easing, Freeze, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, random, spring,
  staticFile, useCurrentFrame,
} from 'remotion';
import {BODY, GiftData, clamp, useGifts} from '../kit';
import type {CustomVideo} from './registry';

// "PARASHYUT" — Whip Cupcake #40503. An airdrop on a calm sage-green afternoon: from frame one the big cupcake hangs
// under a striped tangerine parachute above layered green hills, with the price in large type above it. At 1.5 s it
// touches down, and on landing its own animation plays: the vault door swings open, everything bursts off, the cream
// rises again and the bunker rebuilds itself. Every following card of text floats in on its own small parachute, which
// lets go once the card has settled. Silent, calm pad music in B-flat major.
const ID = 'V20261207a';
const GIFT = 'whipcupcake-40503'; // Wasteland 2.5%, Dark Green backdrop 1.2%, Rook symbol 0.5%; 750 so‘m a day
const HEAD = "'Unbounded', sans-serif";

// Palette. Gift: steel-blue cup, orange-cream frosting, a red car. Background family: the Dark Green backdrop taken
// light and airy for the sky (sage) and in its own tones for the hills; accent: tangerine from the frosting (warm
// complement of the greens); neutrals: warm cream and a deep olive ink. No extra hue (the red stays in the gift).
const SKY = ['#eef3e3', '#dbe6c8', '#c4d5a8'];
const HILLS = ['#a8bf88', '#7f9862', '#516341', '#2f4a31'];
const TANGERINE = '#e9692a';
const CREAM = '#fff7e8';
const INK = '#22301a';
const OLIVE = '#3d5530';

// Timeline (30 fps).
const FRAMES = 596; // 19.9 s
const LAND = 44; // the cupcake touches down
const CARDS = [
  {at: 136, out: 274},
  {at: 282, out: 420},
  {at: 428},
];
const DROP = 18; // frames for a card to float down and settle
const FADE = 6;
const PLAYS = [LAND + 2, 298, 446]; // the gift's own 180-frame cycle (60 fps) plays here; otherwise it holds pose 0
const BOT_IN = 462;
const LINK_IN = 494;

// Gift: lower half, centred on x = 470 (left of Instagram's buttons); cup bottom lands at y ≈ 1500.
const GX = 470;
const BOX = 1020;
const GY = 1228; // box centre once landed
const FALL = 50; // px still to fall at frame 0

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([`800 10px Unbounded`, `700 10px Unbounded`, `800 10px Manrope`]
      .map((font) => document.fonts.load(font, 'Kuniga 750 so‘m 0,5% 3–30 ↑ @ArendagaGiftBot o‘g‘ SOVG‘A')))
      .then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

/** How far the cupcake still is above the ground: eases in, lands at LAND with a small bounce. */
const fallOffset = (f: number) => {
  if (f < LAND) return -FALL * (1 - Easing.in(Easing.quad)(f / LAND));
  const t = f - LAND;
  return -14 * Math.sin(Math.min(1, t / 12) * Math.PI) * Math.exp(-t / 30);
};

/** Sky, slow paper clouds (they rise past while the cupcake falls, then drift aside), layered hills with grass. */
const Scene: React.FC<{f: number}> = ({f}) => {
  const rise = interpolate(f, [0, LAND], [0, 1], clamp);
  const lift = 180 * Easing.out(Easing.quad)(rise); // clouds pass upward during the fall
  const drift = Math.max(0, f - LAND) * 0.25;
  const clouds = [
    {x: 820, y: 860, s: 1.15, d: 1},
    {x: 120, y: 1040, s: 0.8, d: 0.6},
    {x: 930, y: 1300, s: 0.7, d: 0.8},
    {x: -40, y: 640, s: 0.9, d: 0.5},
    {x: 980, y: 520, s: 0.6, d: 0.7},
  ];
  const tufts = Array.from({length: 26}).map((_, i) => ({x: 30 + i * 41 + random(`tx${i}`) * 20, h: 22 + random(`th${i}`) * 20}));
  const shake = f >= LAND ? Math.sin((f - LAND) / 2) * 6 * Math.exp(-(f - LAND) / 10) : 0;
  return (
    <AbsoluteFill style={{background: `linear-gradient(180deg, ${SKY[0]} 0%, ${SKY[1]} 45%, ${SKY[2]} 75%)`}}>
      {/* soft sun glow, top right, behind everything */}
      <div style={{position: 'absolute', left: 640, top: 60, width: 560, height: 560, borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(255,247,232,.9) 0%, rgba(255,247,232,.35) 40%, rgba(255,247,232,0) 70%)'}} />
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        {clouds.map((c, i) => {
          const x = c.x + drift * c.d * (i % 2 ? -1 : 1);
          const y = c.y - lift * c.d;
          return (
            <g key={i} transform={`translate(${x} ${y}) scale(${c.s})`} opacity={0.85}>
              <ellipse cx={0} cy={0} rx={150} ry={46} fill={CREAM} />
              <circle cx={-50} cy={-26} r={52} fill={CREAM} />
              <circle cx={30} cy={-40} r={64} fill={CREAM} />
              <circle cx={95} cy={-14} r={40} fill={CREAM} />
            </g>
          );
        })}
        {/* air streaks rising past during the fall */}
        {f < LAND + 8 && Array.from({length: 7}).map((_, i) => {
          const x = 140 + i * 105 + random(`sx${i}`) * 40;
          const y = 1500 - ((f * (22 + i * 3) + random(`sy${i}`) * 900) % 900);
          const o = interpolate(f, [0, LAND - 6, LAND + 8], [0.55, 0.45, 0], clamp);
          return <line key={i} x1={x} y1={y} x2={x} y2={y + 90} stroke={CREAM} strokeWidth={5} strokeLinecap="round" opacity={o} />;
        })}
        <path d="M -20 1430 C 180 1360 360 1380 560 1420 C 760 1460 900 1380 1100 1400 L 1100 1920 L -20 1920 Z" fill={HILLS[0]} />
        <path d="M -20 1500 C 200 1450 420 1470 600 1500 C 800 1530 950 1470 1100 1480 L 1100 1920 L -20 1920 Z" fill={HILLS[1]} />
        <path d="M -20 1560 C 240 1500 520 1492 720 1520 C 880 1545 1000 1530 1100 1540 L 1100 1920 L -20 1920 Z" fill={HILLS[2]} />
        <path d="M -20 1700 C 260 1650 560 1680 780 1690 C 920 1696 1020 1670 1100 1680 L 1100 1920 L -20 1920 Z" fill={HILLS[3]} />
        {tufts.map((t, i) => {
          const y = 1530 + Math.sin(i * 1.7) * 14;
          const k = shake * (i % 2 ? 1 : -1);
          return (
            <path key={i} d={`M ${t.x - 9} ${y} Q ${t.x - 6 + k} ${y - t.h * 0.7} ${t.x - 12 + k} ${y - t.h} M ${t.x} ${y} Q ${t.x + k} ${y - t.h}
              ${t.x + 2 + k} ${y - t.h * 1.25} M ${t.x + 9} ${y} Q ${t.x + 8 + k} ${y - t.h * 0.7} ${t.x + 14 + k} ${y - t.h * 0.95}`}
              stroke={HILLS[2]} strokeWidth={5} fill="none" strokeLinecap="round" />
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

/** A striped parachute canopy, centred at (0,0) on its rim, `w` wide. Gores alternate tangerine and cream. */
const Canopy: React.FC<{w: number; gores?: number}> = ({w, gores = 7}) => {
  const h = w * 0.32;
  const r = w / 2;
  const gw = w / gores;
  const id = `cl${w}`;
  return (
    <g>
      <defs>
        <clipPath id={id}>
          <path d={`M ${-r} 0 C ${-r} ${-h * 1.35} ${r} ${-h * 1.35} ${r} 0 Z`} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        {Array.from({length: gores}).map((_, i) => (
          <rect key={i} x={-r + i * gw} y={-h * 1.2} width={gw + 1} height={h * 1.3} fill={i % 2 ? CREAM : TANGERINE} />
        ))}
        <ellipse cx={-r * 0.35} cy={-h * 0.75} rx={r * 0.35} ry={h * 0.18} fill="#ffffff" opacity={0.18} />
      </g>
      {/* scalloped rim */}
      {Array.from({length: gores}).map((_, i) => (
        <path key={i} d={`M ${-r + i * gw} 0 Q ${-r + (i + 0.5) * gw} ${h * 0.16} ${-r + (i + 1) * gw} 0`}
          fill={i % 2 ? CREAM : TANGERINE} stroke={i % 2 ? CREAM : TANGERINE} strokeWidth={1} />
      ))}
      <path d={`M ${-r} 0 C ${-r} ${-h * 1.35} ${r} ${-h * 1.35} ${r} 0`} fill="none" stroke={INK} strokeOpacity={0.18} strokeWidth={3} />
    </g>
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
  const dy = fallOffset(still ? 0 : f);
  const sway = f < LAND ? Math.sin(f / 9) * 2.2 * (1 - f / LAND) + 0.6 : 0; // degrees, pivot at the canopy
  const shadowS = interpolate(dy, [-FALL, 0], [0.55, 1], clamp);
  return (
    <>
      {/* contact shadow on the hill */}
      <div style={{position: 'absolute', left: GX - 250 * shadowS, top: 1512, width: 500 * shadowS, height: 54, borderRadius: '50%',
        background: 'radial-gradient(ellipse, rgba(34,48,26,.38) 0%, rgba(34,48,26,0) 70%)'}} />
      <div style={{position: 'absolute', left: GX - BOX / 2, top: GY - BOX / 2 + dy, width: BOX, height: BOX,
        transform: `rotate(${sway}deg)`, transformOrigin: '50% -20%', filter: 'drop-shadow(0 18px 22px rgba(34,48,26,.35))'}}>
        <Freeze frame={target}>
          <Lottie animationData={data.gift} renderer="canvas" style={{width: BOX, height: BOX}}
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

/** The big parachute above the cupcake. After touchdown it sinks behind the cupcake to the right, folds and fades. */
const BigChute: React.FC<{f: number}> = ({f}) => {
  if (f > LAND + 28) return null;
  const dy = fallOffset(f);
  const inflate = interpolate(f, [0, 10], [0.94, 1], {...clamp, easing: Easing.out(Easing.quad)});
  const c = interpolate(f, [LAND, LAND + 26], [0, 1], {...clamp, easing: Easing.inOut(Easing.quad)});
  const sway = f < LAND ? Math.sin(f / 9) * 2.2 * (1 - f / LAND) + 0.6 : 0;
  const rimY = GY - BOX * 0.29 + dy - 105; // canopy rim, ~105 px above the frosting tip
  const cx = GX + c * 240;
  const cy = rimY + c * 330;
  const w = 470;
  // shroud lines end on the cupcake's shoulders (its box at this moment)
  const top = GY - BOX / 2 + dy;
  const ends = [[GX - BOX * 0.22, top + BOX * 0.35], [GX - BOX * 0.075, top + BOX * 0.27], [GX + BOX * 0.075, top + BOX * 0.27],
    [GX + BOX * 0.22, top + BOX * 0.35]];
  const rim = [-w / 2 + 14, -w / 6, w / 6, w / 2 - 14];
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: 1 - c}}>
      <g transform={`rotate(${sway} ${GX} ${rimY - 60})`}>
        {c < 0.15 && ends.map(([x, y], i) => (
          <line key={i} x1={GX + rim[i]} y1={rimY + 6} x2={x} y2={y} stroke={INK} strokeOpacity={0.55 * (1 - c / 0.15)} strokeWidth={3} />
        ))}
        <g transform={`translate(${cx} ${cy}) rotate(${c * 25}) scale(${inflate * (1 - c * 0.2)} ${inflate * (1 - c * 0.6)})`}>
          <Canopy w={w} />
        </g>
      </g>
    </svg>
  );
};

/** Dust puffs at touchdown. */
const Dust: React.FC<{f: number}> = ({f}) => {
  const t = f - LAND;
  if (t < 0 || t > 30) return null;
  const p = t / 30;
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
      {[-1, 1].map((s) => [0, 1, 2].map((k) => (
        <circle key={`${s}${k}`} cx={GX + s * (190 + p * (110 + k * 60))} cy={1526 - p * (20 + k * 16)} r={26 + k * 10 + p * 40}
          fill={CREAM} opacity={0.5 * (1 - p) ** 1.5} />
      )))}
    </svg>
  );
};

const head = (size: number, color: string, weight = 800): React.CSSProperties =>
  ({fontFamily: HEAD, fontWeight: weight, fontSize: size, color, lineHeight: 1, letterSpacing: -size * 0.02, whiteSpace: 'nowrap'});
const body = (size: number, color: string): React.CSSProperties =>
  ({fontFamily: BODY, fontWeight: 800, fontSize: size, color, lineHeight: 1.1, whiteSpace: 'nowrap'});

const Tag: React.FC<{text: string}> = ({text}) => (
  <div style={{display: 'inline-block', ...body(38, CREAM), background: OLIVE, padding: '10px 24px 12px', borderRadius: 999, letterSpacing: 1.5}}>{text}</div>
);

/** Opening text: on the sky from frame 0, left column; fades out whole. */
const Opening: React.FC<{f: number}> = ({f}) => {
  const o = interpolate(f, [CARDS[0].at - FADE, CARDS[0].at], [1, 0], clamp);
  if (o <= 0) return null;
  return (
    <div style={{position: 'absolute', left: 72, top: 236, opacity: o}}>
      <Tag text="TELEGRAM NFT SOVG‘A IJARASI" />
      <div style={{...head(84, INK, 700), marginTop: 30}}>Kuniga</div>
      <div style={{display: 'flex', alignItems: 'baseline', gap: 24, marginTop: 4}}>
        <div style={head(196, TANGERINE)}>750</div>
        <div style={head(116, INK)}>so‘m</div>
      </div>
    </div>
  );
};

/** A cream card that floats down on its own small parachute, settles at top = 262, and then the parachute lets go and
 * sails off to the upper right. The card itself is always whole and opaque; it fades out whole at `out`. */
const Card: React.FC<{f: number; at: number; out?: number; children: React.ReactNode}> = ({f, at, out, children}) => {
  const t = f - at;
  if (t < 0) return null;
  const o = out === undefined ? 1 : interpolate(f, [out - FADE, out], [1, 0], clamp);
  if (o <= 0) return null;
  const s = spring({frame: t, fps: 30, config: {damping: 15, stiffness: 120, mass: 0.8}, durationInFrames: DROP});
  const y = 262 - (1 - s) * 260;
  const rot = (1 - s) * 4 * Math.sin(t / 3);
  const fade = interpolate(t, [0, 3], [0, 1], clamp);
  const go = interpolate(t, [DROP + 4, DROP + 34], [0, 1], {...clamp, easing: Easing.in(Easing.quad)});
  return (
    <div style={{position: 'absolute', left: 72, top: y, opacity: o * fade, transform: `rotate(${rot}deg)`, transformOrigin: '50% -120px'}}>
      <svg width={700} height={300} style={{position: 'absolute', left: 0, top: -230, overflow: 'visible', opacity: 1 - go}}>
        {go < 0.2 && [[40, 230], [660, 230]].map(([x, yy], i) => (
          <line key={i} x1={210 + i * 280} y1={70} x2={x} y2={yy} stroke={INK} strokeOpacity={0.5 * (1 - go / 0.2)} strokeWidth={3} />
        ))}
        <g transform={`translate(${350 + go * 520} ${70 - go * 360}) rotate(${go * 25})`}><Canopy w={300} gores={5} /></g>
      </svg>
      <div style={{position: 'relative', background: CREAM, borderRadius: 34, padding: '34px 44px 40px',
        boxShadow: '0 22px 40px rgba(34,48,26,.22)', border: `4px solid ${OLIVE}`}}>
        {children}
      </div>
    </div>
  );
};

const Rare: React.FC = () => (
  <div>
    <Tag text="WHIP CUPCAKE" />
    <div style={{...head(84, INK, 700), marginTop: 30}}>Rook belgisi</div>
    <div style={{display: 'flex', alignItems: 'baseline', gap: 24, marginTop: 14}}>
      <div style={head(70, INK, 700)}>atigi</div>
      <div style={head(170, TANGERINE)}>0,5%</div>
    </div>
  </div>
);

const Term: React.FC = () => (
  <div>
    <Tag text="IJARA MUDDATI" />
    <div style={{display: 'flex', alignItems: 'baseline', gap: 26, marginTop: 30}}>
      <div style={head(160, TANGERINE)}>3–30</div>
      <div style={head(96, INK)}>kun</div>
    </div>
    <div style={{...body(60, INK), marginTop: 18}}>Profilingizda turadi</div>
  </div>
);

const Final: React.FC = () => (
  <div>
    <div style={head(84, INK, 700)}>Kuniga</div>
    <div style={{display: 'flex', alignItems: 'baseline', gap: 24, marginTop: 8}}>
      <div style={head(190, TANGERINE)}>750</div>
      <div style={head(110, INK)}>so‘m</div>
    </div>
  </div>
);

const BotLine: React.FC<{f: number}> = ({f}) => {
  if (f < BOT_IN) return null;
  const b = spring({frame: f - BOT_IN, fps: 30, config: {damping: 14, stiffness: 160}});
  const l = interpolate(f, [LINK_IN, LINK_IN + 8], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  return (
    <div style={{position: 'absolute', left: 72, top: 690}}>
      <div style={{display: 'inline-flex', alignItems: 'center', gap: 18, padding: '10px 36px 10px 10px', borderRadius: 999,
        background: OLIVE, opacity: Math.min(1, b * 1.4), transform: `translateY(${(1 - b) * 30}px)`}}>
        <Img src={staticFile('logo.png')} style={{width: 84, height: 84, borderRadius: '50%'}} />
        <div style={body(58, CREAM)}>@ArendagaGiftBot</div>
      </div>
      <div style={{...body(50, INK), marginTop: 22, marginLeft: 8, opacity: l, transform: `translateY(${(1 - l) * 16}px)`}}>↑ Havola profilda</div>
    </div>
  );
};

const Frame: React.FC<{data: GiftData; f: number; still?: boolean}> = ({data, f, still}) => (
  <>
    <Scene f={f} />
    <BigChute f={f} />
    <Cupcake data={data} f={f} still={still} />
    <Dust f={f} />
  </>
);

const Video: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  const f = useCurrentFrame();
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: SKY[1], overflow: 'hidden'}}>
      <Frame data={data} f={f} />
      <Opening f={f} />
      <Card f={f} at={CARDS[0].at} out={CARDS[0].out}><Rare /></Card>
      <Card f={f} at={CARDS[1].at} out={CARDS[1].out}><Term /></Card>
      <Card f={f} at={CARDS[2].at}><Final /></Card>
      <BotLine f={f} />
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 12, FRAMES - 30, FRAMES], [0, 0.28, 0.28, 0], clamp)} />
      <Audio src={staticFile('audio/canopy.wav')} volume={0.22} />
      <Sequence from={LAND - 2}><Audio src={staticFile('audio/feltdrop.wav')} volume={0.3} /></Sequence>
      {CARDS.map((c) => (
        <Sequence key={c.at} from={c.at}><Audio src={staticFile('audio/canopy.wav')} volume={0.14} /></Sequence>
      ))}
      <Sequence from={BOT_IN}><Audio src={staticFile('audio/silk.wav')} volume={0.1} /></Sequence>
    </AbsoluteFill>
  );
};

const Cover: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: SKY[1], overflow: 'hidden'}}>
      <Frame data={data} f={0} still />
      <Opening f={0} />
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
