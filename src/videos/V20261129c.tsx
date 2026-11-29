import '@fontsource/bodoni-moda/900.css';
import {Lottie} from '@remotion/lottie';
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, Audio, Easing, Freeze, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, random,
  staticFile, useCurrentFrame,
} from 'remotion';
import {BODY, GiftData, W, clamp, useGifts} from '../kit';
import type {CustomVideo} from './registry';

// "OY KALENDARI" — Moon Pendant #95850 (a ruby disc with a crescent and a star in a gold rim). A flat ivory almanac
// page: the pendant hangs in front of a big sapphire moon dial, ringed by twelve small moon phases. On frame one the
// offer reads "Telegram NFT sovg‘a ijarasi / Kuniga 750 so‘m"; at 0.2 s the pendant twirls like a tossed coin and
// lands face-up with a gold glint. Each block of text turns over like a calendar page. At "3 kundan 30 kungacha" the
// phases light up one after another round the dial (a month is one moon cycle). Then the price, the bot and the link.
const ID = 'V20261129c';
const GIFT = 'moonpendant-95850'; // Ruby Core 3%, Sapphire backdrop 1.2%, Phoenix symbol 0.5%; 750 so‘m a day
const HEAD = "'Bodoni Moda', serif";

// Palette. Gift: ruby red disc, gold rim and chain. Background family: warm ivory paper (a light neutral tint of the
// gold). Accent: the gift's own Sapphire backdrop, deepened (complementary to the gold, split from the ruby).
// Neutral: night-navy ink. Extra hue: the gift's gold, only in glints, stars and lit phases.
const PAPER_1 = '#fbf6ea';
const PAPER_2 = '#f3e9d3';
const PAPER_3 = '#e7d8b8';
const SAPPHIRE = '#1f4fae';
const SAPPHIRE_L = '#3f6fc8';
const SAPPHIRE_D = '#173d8c';
const INK = '#131a35';
const GOLD = '#e0a93b';
const CREAM = '#fffaf0';

// Timeline (30 fps).
const OPEN_OUT = 126;
const A_IN = 144;
const A_OUT = 268;
const B_IN = 286;
const B_OUT = 408;
const P_IN = 426;
const C_IN = 462;
const FRAMES = 570; // 19.0 s

// The gift's own cycle (video frames): 0–24 and 140–179 it faces the viewer; 36–132 it turns about its vertical axis
// (thin edge and plain gold back mid-turn). Twirls play that turn at four times speed, so the narrow poses only flash by;
// between twirls it rocks slowly over its front-facing poses 150–179.
const TWIRLS = [6, 290];
const SPIN = 24; // frames per twirl (36 → 132 at 4× speed, 0.8 s)
const pose = (f: number) => {
  if (f < TWIRLS[0]) return f;
  const last = [...TWIRLS].reverse().find((t) => f >= t)!;
  const k = f - last;
  if (k < SPIN) return 36 + k * 4;
  const r = k - SPIN; // continue from 132 to 179
  if (r < 47) return 132 + r;
  const m = (r - 47) % 58;
  return m < 29 ? 179 - m : 150 + (m - 29);
};

// Gift box: the disc is ~49% of the box, the bail ~0.30 × box above the centre.
const GS = 1240;
const GX = 470;
const GY = 1190;
const DIAL = 430; // radius of the sapphire moon dial
const ORBIT = 520; // radius of the ring of phases

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([`900 10px "Bodoni Moda"`, `800 10px Manrope`]
      .map((font) => document.fonts.load(font, 'Kuniga 750 so‘m o‘g‘ — ↑ 0,5% Moon Pendant Profilingizda @ArendagaGiftBot')))
      .then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

const Q: React.FC = () => <span style={{margin: '0 -0.04em 0 -0.02em'}}>‘</span>;

/** A block turns over like a calendar page: it flips down from its top edge (12 frames), and flips up to leave. */
const page = (f: number, from: number, to?: number): React.CSSProperties => {
  const t = interpolate(f, [from, from + 12], [0, 1], {...clamp, easing: Easing.out(Easing.back(1.2))});
  const o = to === undefined ? 0 : interpolate(f, [to, to + 9], [0, 1], {...clamp, easing: Easing.in(Easing.cubic)});
  return {opacity: interpolate(f, [from, from + 4], [0, 1], clamp) * (1 - interpolate(o, [0.4, 1], [0, 1], clamp)),
    transform: `perspective(1400px) rotateX(${(1 - t) * -80 + o * 80}deg)`, transformOrigin: '50% 0%'};
};
const shown = (f: number, from: number, to?: number) => f >= from && (to === undefined || f < to + 10);

/** Ivory paper with a soft light behind the dial, faint almanac orbit lines and slow drifting gold stars. */
const Paper: React.FC<{f: number}> = ({f}) => (
  <AbsoluteFill style={{background: `radial-gradient(ellipse 85% 60% at ${GX / W * 100}% ${GY / 19.2}%, ${PAPER_1} 0%, ${PAPER_2} 55%, ${PAPER_3} 100%)`}}>
    <svg width={W} height={1920} style={{position: 'absolute', inset: 0}}>
      {[640, 760, 900].map((r, i) => (
        <circle key={r} cx={GX} cy={GY} r={r} fill="none" stroke={SAPPHIRE} strokeOpacity={0.1 - i * 0.02} strokeWidth={3}
          strokeDasharray={i === 1 ? '6 18' : undefined} transform={`rotate(${f * (i % 2 ? -0.08 : 0.05)} ${GX} ${GY})`} />
      ))}
    </svg>
    {Array.from({length: 9}, (_, i) => {
      const px = i < 6 ? 880 + random(`px${i}`) * 180 : 60 + random(`px${i}`) * 700;
      const py = i < 6 ? 260 + random(`py${i}`) * 1300 : 1600 + random(`py${i}`) * 280;
      const s = 18 + random(`s${i}`) * 18;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(f / (14 + i * 3) + i));
      return (
        <svg key={i} width={s} height={s} viewBox="0 0 20 20"
          style={{position: 'absolute', left: px, top: py + Math.sin(f / 40 + i) * 10, opacity: tw * 0.8}}>
          <path d="M10 0 Q11 9 20 10 Q11 11 10 20 Q9 11 0 10 Q9 9 10 0Z" fill={GOLD} />
        </svg>
      );
    })}
  </AbsoluteFill>
);

/** The sapphire moon dial behind the pendant with the ring of twelve phases; phases light up from `litAt`. */
const Dial: React.FC<{f: number; litAt?: number; glint?: number[]}> = ({f, litAt, glint = []}) => {
  const rot = f * 0.06;
  const n = 12;
  return (
    <svg width={W} height={1920} style={{position: 'absolute', inset: 0}}>
      <circle cx={GX} cy={GY} r={DIAL + 26} fill="none" stroke={SAPPHIRE} strokeWidth={6} strokeOpacity={0.35} />
      <circle cx={GX} cy={GY} r={DIAL} fill={SAPPHIRE} />
      <circle cx={GX} cy={GY} r={DIAL * 0.82} fill={SAPPHIRE_L} opacity={0.35} />
      {[[-0.42, -0.35, 0.16], [0.38, -0.5, 0.1], [0.5, 0.3, 0.13], [-0.3, 0.55, 0.09], [-0.62, 0.12, 0.07]].map(([a, b, c], i) => (
        <circle key={i} cx={GX + a * DIAL} cy={GY + b * DIAL} r={c * DIAL} fill={SAPPHIRE_D} opacity={0.35} />
      ))}
      {glint.map((at) => {
        const k = f - at;
        if (k < 0 || k > 26) return null;
        return <circle key={at} cx={GX} cy={GY} r={DIAL * 0.6 + k * 14} fill="none" stroke={GOLD} strokeWidth={14 * (1 - k / 26)}
          opacity={1 - k / 26} />;
      })}
      {Array.from({length: n}, (_, i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2 + (rot * Math.PI) / 180;
        const lit = litAt === undefined ? 0 : interpolate(f, [litAt + i * 4, litAt + i * 4 + 8], [0, 1], clamp);
        const y = GY + Math.sin(a) * ORBIT;
        // Icons near the top of the ring fade out so they never touch the text column above (below y ≈ 830).
        const vis = interpolate(y, [830, 880], [0, 1], clamp);
        if (vis <= 0) return null;
        return <g key={i} opacity={vis}><PhaseIcon x={GX + Math.cos(a) * ORBIT} y={y} r={30} k={i / n} lit={lit} /></g>;
      })}
    </svg>
  );
};

/** A clean phase icon drawn as a lit shape: two arcs (outer limb + terminator ellipse). */
const PhaseIcon: React.FC<{x: number; y: number; r: number; k: number; lit: number}> = ({x, y, r, k, lit}) => {
  // Illuminated fraction drawn as a path: right limb lit while waxing (k<0.5), left while waning.
  const waxing = k <= 0.5;
  const c = Math.cos(k * Math.PI * 2); // 1 new, -1 full
  const rx = Math.abs(c) * r;
  const lit_col = lit > 0 ? GOLD : CREAM;
  const s = 1 + lit * 0.22;
  // Outer limb half on the lit side, then terminator back.
  const limbSweep = waxing ? 1 : 0;
  const termSweep = waxing ? (c > 0 ? 0 : 1) : (c > 0 ? 1 : 0);
  const d = k === 0 ? '' : `M0,${-r} A${r},${r} 0 0 ${limbSweep} 0,${r} A${rx},${r} 0 0 ${termSweep} 0,${-r} Z`;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <circle r={r} fill={SAPPHIRE_D} />
      {d && <path d={d} fill={lit_col} />}
      <circle r={r} fill="none" stroke={lit > 0 ? GOLD : SAPPHIRE} strokeWidth={4} opacity={0.9} />
    </g>
  );
};

/** The pendant, posed by its own animation; it dips as it lands after each twirl and lifts at the price. */
const Pendant: React.FC<{data: GiftData; f: number; still?: number}> = ({data, f, still}) => {
  const land = TWIRLS.reduce((s, t) => {
    const k = f - (t + SPIN);
    return k >= -SPIN && k < 18 ? s + (k < 0 ? -Math.sin((-k / SPIN) * Math.PI) * 26 : Math.sin((k / 18) * Math.PI) * 10) : s;
  }, 0);
  const hop = f >= P_IN && f < P_IN + 24 ? -Math.sin(((f - P_IN) / 24) * Math.PI) * 24 : 0;
  const bob = Math.sin(f / 28) * 6;
  return (
    <div style={{position: 'absolute', left: GX - GS / 2, top: GY - GS / 2 + land + hop + bob, width: GS, height: GS,
      filter: 'drop-shadow(0 28px 30px rgba(19,26,53,.38))'}}>
      <Freeze frame={still ?? pose(f)}>
        <Lottie animationData={data.gift} style={{width: GS, height: GS}} />
      </Freeze>
    </div>
  );
};

const Pill: React.FC<{text: string; bg?: string; color?: string; size?: number}> = ({text, bg = INK, color = CREAM, size = 36}) => (
  <div style={{display: 'inline-block', padding: '12px 28px', borderRadius: 999, background: bg,
    fontFamily: BODY, fontWeight: 800, fontSize: size, letterSpacing: 1.5, color, lineHeight: 1.15}}>{text}</div>
);

/** A thin gold rule with a small crescent in the middle, drawn outwards. */
const Rule: React.FC<{f: number; at: number; width: number}> = ({f, at, width}) => {
  const p = interpolate(f, [at, at + 14], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  return (
    <svg width={width} height={30} style={{display: 'block', marginTop: 14}}>
      <line x1={0} y1={15} x2={width * p} y2={15} stroke={GOLD} strokeWidth={6} strokeLinecap="round" />
      <circle cx={width * p} cy={15} r={9} fill={GOLD} opacity={p} />
    </svg>
  );
};

const Price: React.FC<{f: number; at: number}> = ({f, at}) => (
  <div>
    <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 64, color: INK, lineHeight: 1}}>Kuniga</div>
    <div style={{marginTop: 4, fontFamily: HEAD, fontWeight: 900, fontSize: 178, color: INK, lineHeight: 1.02, whiteSpace: 'nowrap'}}>
      750 <span style={{color: SAPPHIRE}}>so<Q />m</span>
    </div>
    <Rule f={f} at={at} width={700} />
  </div>
);

// Text column: left-aligned at x = 70, y 236–700 (above the dial and the pendant's bail).
const Col: React.FC<{top: number; style: React.CSSProperties; children: React.ReactNode}> = ({top, style, children}) => (
  <div style={{position: 'absolute', left: 70, width: 900, top, ...style}}>{children}</div>
);

const Video: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  const f = useCurrentFrame();
  if (!gifts) return null;
  const [data] = gifts;

  return (
    <AbsoluteFill style={{background: PAPER_2, overflow: 'hidden'}}>
      <Paper f={f} />
      <Dial f={f} litAt={B_IN + 24} glint={TWIRLS.map((t) => t + SPIN - 2)} />
      <Pendant data={data} f={f} />

      {shown(f, 0, OPEN_OUT) && (
        <Col top={246} style={f < 1 ? {} : page(f, -12, OPEN_OUT)}>
          <Pill text="TELEGRAM NFT SOVG‘A IJARASI" />
          <div style={{marginTop: 26}}><Price f={f} at={-14} /></div>
        </Col>
      )}

      {shown(f, A_IN, A_OUT) && (
        <Col top={250} style={page(f, A_IN, A_OUT)}>
          <div style={{fontFamily: HEAD, fontWeight: 900, fontSize: 124, color: INK, lineHeight: 1}}>Moon Pendant</div>
          <div style={{marginTop: 30, fontFamily: BODY, fontWeight: 800, fontSize: 60, color: INK, lineHeight: 1.1}}>Phoenix belgisi —</div>
          <div style={{marginTop: 4, fontFamily: HEAD, fontWeight: 900, fontSize: 150, color: SAPPHIRE, lineHeight: 1.02}}>
            atigi 0,5%
          </div>
        </Col>
      )}

      {shown(f, B_IN, B_OUT) && (
        <Col top={250} style={page(f, B_IN, B_OUT)}>
          <div style={{fontFamily: HEAD, fontWeight: 900, fontSize: 116, color: INK, lineHeight: 1.04}}>
            Profilingizda<br />turadi
          </div>
          <div style={{marginTop: 30}}><Pill text="3 kundan 30 kungacha" bg={SAPPHIRE} size={56} /></div>
        </Col>
      )}

      {shown(f, P_IN) && (
        <Col top={236} style={page(f, P_IN)}><Price f={f} at={P_IN + 8} /></Col>
      )}
      {shown(f, C_IN) && (
        <Col top={556} style={page(f, C_IN)}>
          <div style={{display: 'inline-flex', alignItems: 'center', gap: 18, padding: '12px 34px 12px 12px', borderRadius: 999,
            background: INK, boxShadow: `0 8px 0 ${GOLD}`}}>
            <Img src={staticFile('logo.png')} style={{width: 68, height: 68, borderRadius: '50%', background: CREAM}} />
            <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 52, color: CREAM, lineHeight: 1}}>@ArendagaGiftBot</div>
          </div>
          <div style={{marginTop: 24, fontFamily: BODY, fontWeight: 800, fontSize: 46, color: INK}}>↑ Havola profilda</div>
        </Col>
      )}

      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 12, FRAMES - 30, FRAMES], [0, 0.3, 0.3, 0], clamp)} />
      <Sequence from={TWIRLS[0]}><Audio src={staticFile('audio/twirl.wav')} volume={0.4} /></Sequence>
      <Sequence from={TWIRLS[1]}><Audio src={staticFile('audio/twirl.wav')} volume={0.2} /></Sequence>
    </AbsoluteFill>
  );
};

const Cover: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: PAPER_2, overflow: 'hidden'}}>
      <Paper f={30} />
      <Dial f={0} />
      <Pendant data={data} f={0} still={0} />
      <Col top={246} style={{}}>
        <Pill text="TELEGRAM NFT SOVG‘A IJARASI" />
        <div style={{marginTop: 26}}><Price f={100} at={0} /></div>
      </Col>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
