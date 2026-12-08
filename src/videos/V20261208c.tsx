import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import {Lottie} from '@remotion/lottie';
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, Audio, Easing, Freeze, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, random,
  staticFile, useCurrentFrame,
} from 'remotion';
import {BODY, GiftData, clamp, useGifts} from '../kit';
import type {CustomVideo} from './registry';

// "TO‘QIMA" — Holiday Drink #3492. A cosy winter knit: the whole frame is a hand-knitted caramel jumper, light snow drifts
// over it, and from the top hangs a long teal knitted scarf with a fringe. The scarf is the card: every new message is
// knitted further down its length, and the scarf is pulled up one length at a time (a fair-isle band of snowflakes and
// diamonds passes, the scarf swings and settles). Below, the mug stands on a crocheted doily in a warm caramel glow and
// gives a little hop when the scarf settles. Silent, calm pad music in F major.
const ID = 'V20261208c';
const GIFT = 'holidaydrink-3492'; // Caramel backdrop 1.2% (model and symbol names are not used on screen); 750 so‘m a day
const HEAD = "'Fredoka', sans-serif";

// Palette. Gift: teal mug, chocolate drip, ice-cyan crystals; its own backdrop is Caramel (#d09932 / #b77431).
// Background family: that caramel as knitted wool (one hue, three lightnesses). Accent: the mug's teal (complementary to
// caramel) for the scarf. Neutrals: wool cream and chocolate ink. Patches behind the numbers reuse the light caramel.
const WOOL = {gap: '#8d5221', base: '#b7742f', hi: '#c98a3e', glow: '#eab35a'};
const TEAL = {gap: '#0c4a4b', base: '#156a6a', hi: '#1d7e7d', deep: '#0b3f40'};
const PATCH = '#f2b24c';
const CREAM = '#fff3df';
const INK = '#2a1408';

// Timeline (30 fps). Each PULL is the frame at which the scarf starts moving up by one length.
const FRAMES = 585; // 19.5 s
const PULLS = [128, 272, 404];
const PULL = 18; // frames per pull
const SEG = 1000; // one scarf length per message
const BOT_IN = 452;
const LINK_IN = 482;

// The scarf hangs from above the frame to y = SCARF_END, then a fringe.
const SX0 = 64;
const SX1 = 1016;
const SCARF_END = 806;
const TEXT_X = 112;
const TEXT_Y = 252;

// Gift box: the mug fills ~24–78% across and ~19–79% down of its box. Centred on x = 470.
const GX = 470;
const GS0 = 1100;
const GY0 = 1212;
const GS1 = 960;
const GY1 = 1148;

// The gift's own cycle is 180 frames: crystals shimmer, the mug turns a little (48–84) and comes back; 0–24 and 90–126
// face the viewer squarely. The mug is held square the whole time: it rocks gently on 90↔126 (the crystals keep shimmering).
const pose = (f: number) => {
  const k = (f + 18) % 72; // starts at 108, the cover's pose
  return k < 36 ? 90 + k : 126 - (k - 36);
};

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([`700 10px Fredoka`, `600 10px Fredoka`, `800 10px Manrope`]
      .map((font) => document.fonts.load(font, 'Kuniga 750 so‘m 1,2% 3–30 ↑ @ArendagaGiftBot o‘g‘ SOVG‘A')))
      .then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

const ease = Easing.bezier(0.55, 0, 0.3, 1);
/** How far the scarf has been pulled up, in content pixels. */
const scroll = (f: number) => PULLS.reduce((s, at) => s + SEG * interpolate(f, [at, at + PULL], [0, 1], {...clamp, easing: ease}), 0);
/** A damped swing after each pull settles, in degrees. */
const swing = (f: number) => {
  let a = Math.sin(f / 46) * 0.25;
  for (const at of PULLS) {
    const k = f - at - PULL + 4;
    if (k > 0) a += Math.sin(k / 5.2) * 1.3 * Math.exp(-k / 16);
  }
  return a;
};
const hop = (f: number) => PULLS.reduce((s, at) => {
  const k = f - at - PULL + 2;
  return k >= 0 && k < 16 ? s - Math.sin((k / 16) * Math.PI) * 30 : s;
}, 0);

/** One knitted stitch (a V of two leaning loops), centred at its cell. */
const Stitch: React.FC<{x: number; y: number; c: string; w?: number; h?: number}> = ({x, y, c, w = 28, h = 24}) => (
  <g transform={`translate(${x} ${y})`}>
    <ellipse cx={-w * 0.23} cy={0} rx={w * 0.24} ry={h * 0.5} fill={c} transform={`rotate(-26 ${-w * 0.23} 0)`} />
    <ellipse cx={w * 0.23} cy={0} rx={w * 0.24} ry={h * 0.5} fill={c} transform={`rotate(26 ${w * 0.23} 0)`} />
  </g>
);

/** Stockinette knit as an SVG pattern: gap colour, stitch colour and a highlight on each loop. */
const KnitPattern: React.FC<{id: string; gap: string; base: string; hi: string; w?: number; h?: number}> =
  ({id, gap, base, hi, w = 28, h = 24}) => (
    <pattern id={id} width={w} height={h} patternUnits="userSpaceOnUse">
      <rect width={w} height={h} fill={gap} />
      <Stitch x={w / 2} y={h / 2} c={base} w={w} h={h} />
      <g opacity={0.55}>
        <ellipse cx={w / 2 - w * 0.27} cy={h * 0.36} rx={w * 0.08} ry={h * 0.2} fill={hi} transform={`rotate(-26 ${w / 2 - w * 0.27} ${h * 0.36})`} />
        <ellipse cx={w / 2 + w * 0.19} cy={h * 0.36} rx={w * 0.08} ry={h * 0.2} fill={hi} transform={`rotate(26 ${w / 2 + w * 0.19} ${h * 0.36})`} />
      </g>
    </pattern>
  );

// Fair-isle motifs on a 28 × 24 grid: a band of 9 rows with a border row, snowflake stars and little diamonds.
const STAR = ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'];
const DIAMOND = ['..#..', '.#.#.', '#...#', '.#.#.', '..#..'];
const bandCells = (cols: number) => {
  const cells: {c: number; r: number; k: 'a' | 'b'}[] = [];
  for (let c = 0; c < cols; c++) {
    cells.push({c, r: 0, k: 'b'});
    cells.push({c, r: 8, k: 'b'});
    if (c % 2 === 0) { cells.push({c, r: 1, k: 'a'}); cells.push({c, r: 7, k: 'a'}); }
    const m = c % 12;
    const motif = Math.floor(c / 6) % 2 === 0 ? STAR : DIAMOND;
    if (m % 6 < 5) for (let r = 0; r < 5; r++) if (motif[r][m % 6] === '#') cells.push({c, r: r + 2, k: 'a'});
  }
  return cells;
};

/** A fair-isle band: `top` is its upper edge; `x0` its left edge; colours for the motif and the border rows. */
const Band: React.FC<{x0: number; top: number; cols: number; a: string; b: string}> = ({x0, top, cols, a, b}) => (
  <g>
    {bandCells(cols).map((cell, i) => (
      <Stitch key={i} x={x0 + cell.c * 28 + 14} y={top + cell.r * 24 + 12} c={cell.k === 'a' ? a : b} />
    ))}
  </g>
);

const FLAKES = Array.from({length: 26}).map((_, i) => ({
  x: random(`kx${i}`) * 1080, y0: random(`ky${i}`) * 1920, s: 0.6 + random(`ks${i}`) * 0.9, sp: 0.6 + random(`kp${i}`) * 0.9,
  r: random(`kr${i}`) * 60, o: 0.5 + random(`ko${i}`) * 0.4,
}));

/** The caramel knitted jumper, a warm glow behind the mug, a fair-isle band low down and light snow. */
const Jumper: React.FC<{f: number}> = ({f}) => (
  <AbsoluteFill>
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
      <defs>
        <KnitPattern id="wool" gap={WOOL.gap} base={WOOL.base} hi={WOOL.hi} />
        <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={WOOL.glow} stopOpacity={0.85} />
          <stop offset="0.55" stopColor={WOOL.glow} stopOpacity={0.3} />
          <stop offset="1" stopColor={WOOL.glow} stopOpacity={0} />
        </radialGradient>
        <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity={0.18} />
          <stop offset="0.45" stopColor="#000" stopOpacity={0} />
          <stop offset="0.8" stopColor="#000" stopOpacity={0} />
          <stop offset="1" stopColor="#000" stopOpacity={0.3} />
        </linearGradient>
      </defs>
      <rect width={1080} height={1920} fill="url(#wool)" />
      <Band x0={0} top={1626} cols={39} a={CREAM} b={TEAL.base} />
      <ellipse cx={GX} cy={1150} rx={600 + Math.sin(f / 28) * 14} ry={600 + Math.sin(f / 28) * 14} fill="url(#glow)" />
      <rect width={1080} height={1920} fill="url(#shade)" />
      {FLAKES.map((k, i) => {
        const y = ((k.y0 + f * k.sp) % 2000) - 40;
        const x = k.x + Math.sin(f / 34 + i) * 18;
        return (
          <g key={i} transform={`translate(${x} ${y}) rotate(${k.r + f * 0.5}) scale(${k.s})`} opacity={k.o}>
            {[0, 60, 120].map((a) => <rect key={a} x={-2.5} y={-13} width={5} height={26} rx={2.5} fill={CREAM} transform={`rotate(${a})`} />)}
          </g>
        );
      })}
    </svg>
  </AbsoluteFill>
);

/** A crocheted doily under the mug: cream rings of holes with a scalloped edge, seen in perspective. */
const Doily: React.FC<{cx: number; cy: number; s: number}> = ({cx, cy, s}) => {
  const scallops = 30;
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, filter: 'drop-shadow(0 10px 8px rgba(42,20,8,.35))'}}>
      <g transform={`translate(${cx} ${cy}) scale(${s} ${s * 0.26})`}>
        {Array.from({length: scallops}).map((_, i) => {
          const a = (i / scallops) * Math.PI * 2;
          return <circle key={i} cx={Math.cos(a) * 330} cy={Math.sin(a) * 330} r={42} fill={CREAM} />;
        })}
        <circle r={340} fill={CREAM} />
        {[290, 220, 150].map((r, j) => Array.from({length: Math.round(r / 11)}).map((_, i) => {
          const a = (i / Math.round(r / 11)) * Math.PI * 2 + j * 0.2;
          return <circle key={`${j}-${i}`} cx={Math.cos(a) * r} cy={Math.sin(a) * r} r={13 - j * 2} fill={WOOL.hi} opacity={0.55} />;
        }))}
      </g>
    </svg>
  );
};

const Mug: React.FC<{data: GiftData; f: number; still?: number}> = ({data, f, still}) => {
  const k = interpolate(f, [PULLS[2], PULLS[2] + PULL], [0, 1], {...clamp, easing: ease});
  const gs = GS0 + (GS1 - GS0) * k;
  const gy = GY0 + (GY1 - GY0) * k + (still === undefined ? hop(f) : 0);
  const restY = GY0 + (GY1 - GY0) * k;
  return (
    <>
      <Doily cx={GX} cy={restY + gs * 0.272} s={gs / 1100} />
      <div style={{position: 'absolute', left: GX - gs / 2, top: gy - gs / 2, width: gs, height: gs,
        filter: 'drop-shadow(0 24px 26px rgba(42,20,8,.42))'}}>
        {still === undefined ? (
          <Freeze frame={pose(f)}>
            <Lottie animationData={data.gift} style={{width: gs, height: gs}} />
          </Freeze>
        ) : (
          // A one-frame cover composition cannot freeze beyond its length, so the cover starts the animation at `still`.
          <Lottie animationData={{...data.gift, ip: still}} style={{width: gs, height: gs}} />
        )}
      </div>
    </>
  );
};

const head = (size: number, color: string, weight = 700): React.CSSProperties =>
  ({fontFamily: HEAD, fontWeight: weight, fontSize: size, color, lineHeight: 1, letterSpacing: -size * 0.01, whiteSpace: 'nowrap'});
const body = (size: number, color: string): React.CSSProperties =>
  ({fontFamily: BODY, fontWeight: 800, fontSize: size, color, lineHeight: 1.1, whiteSpace: 'nowrap'});

/** A sewn-on caramel patch with a dashed cream running stitch around it. */
const Patch: React.FC<{children: React.ReactNode; tilt?: number}> = ({children, tilt = -2}) => (
  <div style={{position: 'relative', display: 'inline-block', padding: '4px 30px 14px', borderRadius: 34, background: PATCH,
    transform: `rotate(${tilt}deg)`, boxShadow: `0 8px 0 ${TEAL.deep}`}}>
    <div style={{position: 'absolute', inset: 10, borderRadius: 26, border: `4px dashed ${CREAM}`, opacity: 0.85}} />
    <div style={{position: 'relative'}}>{children}</div>
  </div>
);

const Tag: React.FC<{text: string}> = ({text}) => (
  <div style={{display: 'inline-block', ...body(36, TEAL.deep), background: CREAM, padding: '10px 24px 12px', borderRadius: 14,
    letterSpacing: 1.4, boxShadow: `0 6px 0 ${TEAL.deep}`}}>{text}</div>
);

const Price: React.FC = () => (
  <div>
    <Tag text="TELEGRAM NFT SOVG‘A IJARASI" />
    <div style={{...head(118, CREAM), marginTop: 34}}>Kuniga</div>
    <div style={{display: 'flex', alignItems: 'center', gap: 30, marginTop: 14}}>
      <Patch><div style={head(236, INK)}>750</div></Patch>
      <div style={head(146, CREAM)}>so‘m</div>
    </div>
  </div>
);

const Rare: React.FC = () => (
  <div>
    <Tag text="HOLIDAY DRINK" />
    <div style={{...head(128, CREAM), marginTop: 34}}>Caramel foni</div>
    <div style={{display: 'flex', alignItems: 'center', gap: 30, marginTop: 20}}>
      <div style={head(110, CREAM)}>atigi</div>
      <Patch tilt={2}><div style={head(226, INK)}>1,2%</div></Patch>
    </div>
  </div>
);

const Term: React.FC = () => (
  <div>
    <div style={head(140, CREAM)}><span style={{color: PATCH}}>3</span> kundan</div>
    <div style={{...head(140, CREAM), marginTop: 14}}><span style={{color: PATCH}}>30</span> kungacha</div>
    <div style={{display: 'inline-block', marginTop: 44, ...head(78, INK, 600), background: CREAM, padding: '14px 34px 20px',
      borderRadius: 22, boxShadow: `0 8px 0 ${TEAL.deep}`}}>profilingizda turadi</div>
  </div>
);

const Final: React.FC<{f: number}> = ({f}) => {
  const b = interpolate(f, [BOT_IN, BOT_IN + 12], [0, 1], {...clamp, easing: Easing.out(Easing.back(1.4))});
  return (
    <div>
      <div style={head(108, CREAM)}>Kuniga</div>
      <div style={{display: 'flex', alignItems: 'center', gap: 30, marginTop: 14}}>
        <Patch><div style={head(214, INK)}>750</div></Patch>
        <div style={head(136, CREAM)}>so‘m</div>
      </div>
      <div style={{height: 112, marginTop: 40}}>
        {f >= BOT_IN && (
          <div style={{display: 'inline-flex', alignItems: 'center', gap: 18, padding: '10px 36px 10px 10px', borderRadius: 999,
            background: INK, opacity: Math.min(1, b * 1.5), transform: `translateY(${(1 - b) * 36}px)`,
            boxShadow: `0 8px 0 ${TEAL.deep}`}}>
            <Img src={staticFile('logo.png')} style={{width: 88, height: 88, borderRadius: '50%'}} />
            <div style={body(56, CREAM)}>@ArendagaGiftBot</div>
          </div>
        )}
      </div>
    </div>
  );
};

/** Fringe: bundles of three strands hanging under the scarf, swinging a little behind the scarf's own swing. */
const Fringe: React.FC<{f: number}> = ({f}) => (
  <g>
    {Array.from({length: 22}).map((_, i) => {
      const x = SX0 + 30 + i * ((SX1 - SX0 - 60) / 21);
      const sway = Math.sin(f / 14 + i * 0.5) * 3 + swing(f - 3) * 4;
      return (
        <g key={i}>
          {[-7, 0, 7].map((dx) => (
            <path key={dx} d={`M ${x + dx} ${SCARF_END - 4} Q ${x + dx + sway * 0.5} ${SCARF_END + 28} ${x + dx * 1.3 + sway} ${SCARF_END + 56}`}
              stroke={dx === 0 ? TEAL.hi : TEAL.base} strokeWidth={7} strokeLinecap="round" fill="none" />
          ))}
        </g>
      );
    })}
  </g>
);

/** The scarf: teal knit, a fair-isle band between every length, the messages knitted in, pulled up one length at a time. */
const Scarf: React.FC<{f: number; children: React.ReactNode}> = ({f, children}) => {
  const off = scroll(f);
  const pulling = PULLS.some((at) => f >= at && f < at + PULL);
  const stretch = pulling ? 1.012 : 1;
  return (
    <div style={{position: 'absolute', inset: 0, transformOrigin: '540px -400px', transform: `rotate(${swing(f)}deg)`}}>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, filter: 'drop-shadow(0 18px 22px rgba(42,20,8,.45))'}}>
        <defs>
          <KnitPattern id="teal" gap={TEAL.gap} base={TEAL.base} hi={TEAL.hi} />
          <clipPath id="scarfClip"><rect x={SX0} y={-60} width={SX1 - SX0} height={SCARF_END + 60} rx={18} /></clipPath>
          <linearGradient id="fold" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#000" stopOpacity={0.22} />
            <stop offset="0.08" stopColor="#000" stopOpacity={0} />
            <stop offset="0.92" stopColor="#000" stopOpacity={0} />
            <stop offset="1" stopColor="#000" stopOpacity={0.26} />
          </linearGradient>
        </defs>
        <Fringe f={f} />
        <g clipPath="url(#scarfClip)">
          <g transform={`translate(0 ${-(off % 24)})`}>
            <rect x={SX0} y={-60} width={SX1 - SX0} height={SCARF_END + 120} fill="url(#teal)" />
          </g>
          {[0, 1, 2, 3].map((i) => (
            <Band key={i} x0={SX0 + 8} top={i * SEG + 820 - off} cols={33} a={CREAM} b={PATCH} />
          ))}
          <rect x={SX0} y={-60} width={SX1 - SX0} height={SCARF_END + 60} fill="url(#fold)" />
        </g>
      </svg>
      <div style={{position: 'absolute', left: SX0, top: 0, width: SX1 - SX0, height: SCARF_END, overflow: 'hidden', borderRadius: 18}}>
        <div style={{position: 'absolute', left: TEXT_X - SX0, top: TEXT_Y, transform: `translateY(${-off}px) scaleY(${stretch})`,
          transformOrigin: 'left top'}}>
          {children}
        </div>
      </div>
    </div>
  );
};

const Cards: React.FC<{f: number}> = ({f}) => (
  <>
    {[<Price key="p" />, <Rare key="r" />, <Term key="t" />, <Final key="f" f={f} />].map((card, i) => (
      <div key={i} style={{position: 'absolute', left: 0, top: i * SEG, filter: 'drop-shadow(0 5px 0 rgba(11,63,64,.55))'}}>{card}</div>
    ))}
  </>
);

const Link: React.FC<{f: number}> = ({f}) => {
  const l = interpolate(f, [LINK_IN, LINK_IN + 10], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  if (f < LINK_IN) return null;
  return (
    <div style={{position: 'absolute', left: 70, width: 800, top: 1462, textAlign: 'center', opacity: l,
      transform: `translateY(${(1 - l) * 20}px)`}}>
      <div style={{display: 'inline-block', ...body(50, INK), background: CREAM, padding: '10px 30px 14px', borderRadius: 999,
        boxShadow: `0 6px 0 ${WOOL.gap}`}}>↑ Havola profilda</div>
    </div>
  );
};

const Video: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  const f = useCurrentFrame();
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: WOOL.base, overflow: 'hidden'}}>
      <Jumper f={f} />
      <Mug data={data} f={f} />
      <Scarf f={f}><Cards f={f} /></Scarf>
      <Link f={f} />
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 12, FRAMES - 30, FRAMES], [0, 0.28, 0.28, 0], clamp)} />
      {PULLS.map((at) => (
        <Sequence key={at} from={at - 3}><Audio src={staticFile('audio/yarn.wav')} volume={0.3} /></Sequence>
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
    <AbsoluteFill style={{background: WOOL.base, overflow: 'hidden'}}>
      <Jumper f={0} />
      <Mug data={data} f={0} still={108} />
      <Scarf f={0}><Cards f={0} /></Scarf>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
