import '@fontsource/rubik/800.css';
import '@fontsource/rubik/900.css';
import {Lottie} from '@remotion/lottie';
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, Audio, Easing, Freeze, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, random,
  spring, staticFile, useCurrentFrame,
} from 'remotion';
import {BODY, GiftData, W, clamp, useGifts} from '../kit';
import type {CustomVideo} from './registry';

// "QO‘NG‘IROQ" — Jingle Bells #64028 (two copper bells under a red bow; in its own animation they swing hard from
// side to side all the time). A plum winter evening: a warm orchid glow behind the bells, slow snow, the gift's own
// gingerbread symbol drifting faintly at the edges. Frame one reads "Telegram NFT sovg‘a ijarasi / Kuniga 1 000 so‘m"
// over huge swinging bells; from 0.3 s every swing throws out soft apricot "sound rings" (the ringing is seen, never
// heard: the music is a calm pad). Every block of text hangs on a cord from the top of the frame and swings in like a
// pendulum, settling still before it is read; it leaves by swinging away. Silent, 19 s.
const ID = 'V20261130a';
const GIFT = 'jinglebells-64028'; // Blue Sapphire model 0.3%, Purple backdrop 2.1%, Gingerbread symbol 2%; 1 000 so‘m a day
const HEAD = "'Rubik', sans-serif";

// Palette. Gift: copper bells, red bow, apricot highlights. Background family: plum (the gift's own Purple backdrop,
// deepened), split-complementary to the copper. Accent: apricot from the bells' highlights. Neutral: snow cream and
// deep plum ink. No extra hue (red stays in the gift). Glow and rings reuse the family's lighter orchid and the accent.
const PLUM_0 = '#2a0c30';
const PLUM_1 = '#4a1a52';
const PLUM_2 = '#6e2f74';
const ORCHID = '#b56cb2';
const APRICOT = '#ffb27a';
const CREAM = '#fff4e8';
const INK = '#26082c';

// Timeline (30 fps).
const OPEN_OUT = 128;
const A_IN = 146;
const A_OUT = 272;
const B_IN = 290;
const B_OUT = 412;
const P_IN = 430;
const C_IN = 466;
const FRAMES = 570; // 19.0 s

// The gift's cycle is 180 frames: it faces the viewer squarely at 0 and 150–179 and swings in between.
// From HOLD it rocks gently between 156 and 179 so the ending rests on square poses.
const HOLD = 516; // 516 % 180 = 156
const pose = (f: number) => {
  if (f < HOLD) return f % 180;
  const k = (f - HOLD) % 46;
  return k < 23 ? 156 + k : 179 - (k - 23);
};
// Swing extremes (video frames) where sound rings are thrown out; the cycle repeats every 180.
const RING_AT = [10, 44, 78, 112].flatMap((a) => [a, a + 180, a + 360]).filter((a) => a < HOLD).sort((a, b) => a - b);

// Gift box: the bells and their bow fill ~22–78% across and ~22–78% down.
const GS = 1320;
const GX = 470;
const GY = 1195;

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([`900 10px Rubik`, `800 10px Rubik`, `800 10px Manrope`]
      .map((font) => document.fonts.load(font, 'Kuniga 1 000 so‘m o‘g‘ — ↑ 0,3% Jingle Bells Profilingizda @ArendagaGiftBot')))
      .then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

const Q: React.FC = () => <span style={{margin: '0 -0.04em 0 -0.02em'}}>‘</span>;

/** A block hanging on a cord from the top of the frame swings in like a pendulum and settles; it swings away to leave. */
const hang = (f: number, from: number, to?: number) => {
  const s = spring({frame: f - from, fps: 30, config: {damping: 9, stiffness: 70, mass: 0.9}});
  const swing = (1 - s) * -13;
  const o = to === undefined ? 0 : interpolate(f, [to, to + 12], [0, 1], {...clamp, easing: Easing.in(Easing.cubic)});
  return {
    opacity: interpolate(f, [from, from + 6], [0, 1], clamp) * (1 - o),
    rot: swing + o * 11,
  };
};
const shown = (f: number, from: number, to?: number) => f >= from && (to === undefined || f < to + 12);

/** A cord from the frame top at x = 104 to the block, with the block pinned under it; the whole thing swings about the top. */
const Hanging: React.FC<{f: number; from: number; to?: number; top: number; still?: boolean; children: React.ReactNode}> =
  ({f, from, to, top, still, children}) => {
    const h = still ? {opacity: 1, rot: 0} : hang(f, from, to);
    return (
      <div style={{position: 'absolute', left: 0, top: 0, width: W, height: 1000, opacity: h.opacity,
        transform: `rotate(${h.rot}deg)`, transformOrigin: '104px -40px'}}>
        <div style={{position: 'absolute', left: 102, top: -40, width: 4, height: top + 40 - 6, background: CREAM, opacity: 0.55,
          borderRadius: 2}} />
        <div style={{position: 'absolute', left: 92, top: top - 18, width: 28, height: 28, borderRadius: '50%', background: APRICOT,
          boxShadow: `0 0 0 6px ${PLUM_1}`}} />
        <div style={{position: 'absolute', left: 70, top: top + 26, width: 900}}>{children}</div>
      </div>
    );
  };

/** Plum evening: radial glow behind the bells, faint drifting gingerbread symbols at the edges, soft bokeh. */
const Sky: React.FC<{f: number; data: GiftData}> = ({f, data}) => {
  const breathe = 1 + Math.sin(f / 40) * 0.03;
  const edgeMask = 'radial-gradient(ellipse 70% 55% at 44% 40%, transparent 55%, #000 85%)';
  return (
    <AbsoluteFill style={{background: `linear-gradient(180deg, ${PLUM_1} 0%, ${PLUM_2} 55%, ${PLUM_1} 100%)`}}>
      <div style={{position: 'absolute', left: GX - 760, top: GY - 760, width: 1520, height: 1520, borderRadius: '50%',
        transform: `scale(${breathe})`,
        background: `radial-gradient(circle, ${ORCHID} 0%, ${PLUM_2} 45%, transparent 70%)`, opacity: 0.95}} />
      <div style={{position: 'absolute', left: -380, top: -200, width: 1840, height: 1840, opacity: 0.16,
        transform: `rotate(${f * 0.03}deg)`, WebkitMaskImage: edgeMask, maskImage: edgeMask}}>
        <Freeze frame={0}><Lottie animationData={data.pattern} style={{width: 1840, height: 1840}} /></Freeze>
      </div>
      {[0, 1, 2, 3, 4].map((i) => {
        const x = [930, 980, 40, 880, 120][i];
        const y = [300, 1720, 1650, 980, 1880][i] + Math.sin(f / 50 + i) * 14;
        const r = [90, 140, 110, 60, 80][i];
        return <div key={i} style={{position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: '50%',
          background: i % 2 ? APRICOT : ORCHID, opacity: 0.16, filter: 'blur(6px)'}} />;
      })}
      <AbsoluteFill style={{background: `linear-gradient(180deg, ${PLUM_0}aa 0%, transparent 16%, transparent 82%, ${PLUM_0}cc 100%)`}} />
    </AbsoluteFill>
  );
};

/** Slow snow, kept out of the text column (x < 930, y 220–860) so it never crosses a word. */
const Snow: React.FC<{f: number}> = ({f}) => (
  <>
    {Array.from({length: 46}, (_, i) => {
      const sp = 1.1 + random(`v${i}`) * 1.4;
      const x0 = random(`x${i}`) * W;
      const y = ((random(`y${i}`) * 2100 + f * sp) % 2100) - 100;
      const x = x0 + Math.sin(f / 30 + i) * 18;
      if (y > 200 && y < 880 && x < 940) return null;
      const s = 6 + random(`s${i}`) * 10;
      return <div key={i} style={{position: 'absolute', left: x, top: y, width: s, height: s, borderRadius: '50%',
        background: CREAM, opacity: 0.35 + random(`o${i}`) * 0.4}} />;
    })}
  </>
);

/** Soft apricot arcs thrown out from the bells at each swing: the ringing made visible (never above y ≈ 880). */
const Rings: React.FC<{f: number}> = ({f}) => (
  <svg width={W} height={1920} style={{position: 'absolute', inset: 0}}>
    {RING_AT.map((at, i) => {
      const k = f - at;
      if (k < 0 || k > 34) return null;
      const p = k / 34;
      const r = 300 + p * 260;
      const side = i % 2 ? 1 : -1;
      const cx = GX + side * 40;
      const cy = GY + 60;
      const a0 = side > 0 ? -35 : 145;
      const a1 = side > 0 ? 35 : 215;
      const arc = (rr: number) => {
        const p0 = [cx + rr * Math.cos((a0 * Math.PI) / 180), cy + rr * Math.sin((a0 * Math.PI) / 180)];
        const p1 = [cx + rr * Math.cos((a1 * Math.PI) / 180), cy + rr * Math.sin((a1 * Math.PI) / 180)];
        return `M${p0[0].toFixed(1)},${p0[1].toFixed(1)} A${rr},${rr} 0 0 1 ${p1[0].toFixed(1)},${p1[1].toFixed(1)}`;
      };
      const o = (1 - p) * (at < 30 ? 1 : 0.7);
      return (
        <g key={at} fill="none" strokeLinecap="round">
          <path d={arc(r)} stroke={APRICOT} strokeWidth={14 * (1 - p * 0.5)} opacity={o} />
          <path d={arc(r + 56)} stroke={CREAM} strokeWidth={8 * (1 - p * 0.5)} opacity={o * 0.6} />
        </g>
      );
    })}
  </svg>
);

/** The bells, posed by their own animation; a small hop when the price arrives. */
const Bells: React.FC<{data: GiftData; f: number; still?: number}> = ({data, f, still}) => {
  const hop = f >= P_IN && f < P_IN + 22 ? -Math.sin(((f - P_IN) / 22) * Math.PI) * 28 : 0;
  const bob = Math.sin(f / 24) * 6;
  return (
    <div style={{position: 'absolute', left: GX - GS / 2, top: GY - GS / 2 + bob + hop, width: GS, height: GS,
      filter: `drop-shadow(0 30px 30px ${PLUM_0}aa)`}}>
      <Freeze frame={still ?? pose(f)}>
        <Lottie animationData={data.gift} style={{width: GS, height: GS}} />
      </Freeze>
    </div>
  );
};

const Pill: React.FC<{text: string; bg?: string; color?: string; size?: number}> = ({text, bg = APRICOT, color = INK, size = 36}) => (
  <div style={{display: 'inline-block', padding: '12px 28px', borderRadius: 999, background: bg,
    fontFamily: BODY, fontWeight: 800, fontSize: size, letterSpacing: 1.5, color, lineHeight: 1.15}}>{text}</div>
);

const Price: React.FC = () => (
  <div>
    <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 66, color: CREAM, lineHeight: 1}}>Kuniga</div>
    <div style={{marginTop: 4, fontFamily: HEAD, fontWeight: 900, fontSize: 168, color: CREAM, lineHeight: 1.04,
      whiteSpace: 'nowrap', letterSpacing: -3, textShadow: `0 8px 0 ${INK}`}}>
      1 000 <span style={{color: APRICOT}}>so<Q />m</span>
    </div>
  </div>
);

const Video: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  const f = useCurrentFrame();
  if (!gifts) return null;
  const [data] = gifts;

  return (
    <AbsoluteFill style={{background: PLUM_1, overflow: 'hidden'}}>
      <Sky f={f} data={data} />
      <Snow f={f} />
      <Rings f={f} />
      <Bells data={data} f={f} />

      {shown(f, 0, OPEN_OUT) && (
        <Hanging f={f} from={-40} to={OPEN_OUT} top={250} still={f < 1}>
          <Pill text="TELEGRAM NFT SOVG‘A IJARASI" />
          <div style={{marginTop: 26}}><Price /></div>
        </Hanging>
      )}

      {shown(f, A_IN, A_OUT) && (
        <Hanging f={f} from={A_IN} to={A_OUT} top={250}>
          <div style={{fontFamily: HEAD, fontWeight: 900, fontSize: 128, color: CREAM, lineHeight: 1, letterSpacing: -2,
            textShadow: `0 7px 0 ${INK}`}}>Jingle Bells</div>
          <div style={{marginTop: 30, fontFamily: BODY, fontWeight: 800, fontSize: 58, color: CREAM, lineHeight: 1.1}}>
            Blue Sapphire modeli —
          </div>
          <div style={{marginTop: 8, fontFamily: HEAD, fontWeight: 900, fontSize: 150, color: APRICOT, lineHeight: 1.02,
            letterSpacing: -3, textShadow: `0 7px 0 ${INK}`}}>atigi 0,3%</div>
        </Hanging>
      )}

      {shown(f, B_IN, B_OUT) && (
        <Hanging f={f} from={B_IN} to={B_OUT} top={250}>
          <div style={{fontFamily: HEAD, fontWeight: 900, fontSize: 118, color: CREAM, lineHeight: 1.04, letterSpacing: -2,
            textShadow: `0 7px 0 ${INK}`}}>
            Profilingizda<br />turadi
          </div>
          <div style={{marginTop: 34}}><Pill text="3 kundan 30 kungacha" size={56} /></div>
        </Hanging>
      )}

      {shown(f, P_IN) && (
        <Hanging f={f} from={P_IN} top={236}><Price /></Hanging>
      )}
      {shown(f, C_IN) && (
        <div style={{position: 'absolute', left: 70, top: 560, opacity: interpolate(f, [C_IN, C_IN + 8], [0, 1], clamp),
          transform: `translateY(${(1 - spring({frame: f - C_IN, fps: 30, config: {damping: 13}})) * 40}px)`}}>
          <div style={{display: 'inline-flex', alignItems: 'center', gap: 18, padding: '12px 34px 12px 12px', borderRadius: 999,
            background: CREAM, boxShadow: `0 8px 0 ${INK}`}}>
            <Img src={staticFile('logo.png')} style={{width: 68, height: 68, borderRadius: '50%', background: INK}} />
            <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 52, color: INK, lineHeight: 1}}>@ArendagaGiftBot</div>
          </div>
          <div style={{marginTop: 22, fontFamily: BODY, fontWeight: 800, fontSize: 46, color: CREAM}}>↑ Havola profilda</div>
        </div>
      )}

      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 12, FRAMES - 30, FRAMES], [0, 0.3, 0.3, 0], clamp)} />
      <Sequence from={6}><Audio src={staticFile('audio/sway.wav')} volume={0.3} /></Sequence>
      <Sequence from={A_IN}><Audio src={staticFile('audio/sway.wav')} volume={0.13} /></Sequence>
    </AbsoluteFill>
  );
};

const Cover: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: PLUM_1, overflow: 'hidden'}}>
      <Sky f={0} data={data} />
      <Snow f={60} />
      <Rings f={RING_AT[0] + 8} />
      <Bells data={data} f={0} still={0} />
      <Hanging f={0} from={0} top={250} still>
        <Pill text="TELEGRAM NFT SOVG‘A IJARASI" />
        <div style={{marginTop: 26}}><Price /></div>
      </Hanging>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
