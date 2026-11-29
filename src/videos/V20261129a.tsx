import '@fontsource/paytone-one/400.css';
import {Lottie} from '@remotion/lottie';
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, Audio, Easing, Freeze, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, random,
  staticFile, useCurrentFrame,
} from 'remotion';
import {BODY, GiftData, W, clamp, useGifts} from '../kit';
import type {CustomVideo} from './registry';

// "TO‘LQIN" — Surge Board #19409 (a shark-faced surfboard; in its own animation a wave lifts it and a fish leaps
// across the open jaws). A flat retro surf poster: peach sunset sky, a striped sun behind the board, a layered blue sea.
// Frame one reads "Telegram NFT sovg‘a ijarasi / Kuniga 850 so‘m" over the whole board; at 0.5 s the sea swells and
// the gift's own wave rises under it, at 1.1–2.5 s the fish jumps over the jaws. Every new block of text rides in
// from the right on the next swell (Eagle belgisi — atigi 0,4%; Profilingizda turadi / 3 kundan 30 kungacha), then the
// price, the bot and the link. The board is held on its squarest poses for the ending.
const ID = 'V20261129a';
const GIFT = 'surgeboard-19409'; // model 4%, Silver Blue backdrop 1%, Eagle symbol 0.4%; 850 so‘m a day
const HEAD = "'Paytone One', sans-serif";

// Palette. Gift: cobalt-blue board, white belly, red jaws. Background family: warm peach sunset (complementary to the
// board's blue). Accent: the board's own cobalt. Neutral: deep navy ink and foam cream. No extra hue (the red stays in
// the gift). The sun is a deeper peach of the same family; the sea uses the accent's tints.
const SKY_1 = '#fff1de';
const SKY_2 = '#ffd9b5';
const SKY_3 = '#ffbf94';
const SUN = '#ff9f74';
const COBALT = '#2459d1';
const SEA_1 = '#7eaef0';
const SEA_2 = '#4a83e2';
const SEA_3 = '#2459d1';
const SEA_4 = '#173f9c';
const INK = '#0f2347';
const FOAM = '#fffaf2';

// Timeline (30 fps).
const OPEN_OUT = 126;
const A_IN = 144;
const A_OUT = 268;
const B_IN = 286;
const B_OUT = 408;
const P_IN = 426;
const C_IN = 462;
const FRAMES = 570; // 19.0 s

// The gift's own cycle is 180 video frames: ~0–30 it dips on its rail, 50 a wave rises under it, 70–110 the fish
// leaps across the jaws and away, 140–179 it rests on a long diagonal facing the viewer (0 is the squarest pose).
// The video starts at 36 so the wave comes at 0.5 s; from HOLD it rocks gently between 150 and 178.
const START = 36;
const HOLD = 474; // pose 150
const pose = (f: number) => {
  if (f < HOLD) return (f + START) % 180;
  const k = (f - HOLD) % 56;
  return k < 28 ? 150 + k : 178 - (k - 28);
};
// Sea swells that go with the gift's wave (frames).
const SWELLS = [8, 188, 368];

// Gift box: the board and its splash fill ~22–80% across and ~20–80% down.
const GS = 1300;
const GX = 475;
const GY = 1140;

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([`400 10px "Paytone One"`, `800 10px Manrope`]
      .map((font) => document.fonts.load(font, 'Kuniga 850 so‘m o‘g‘ — ↑ 0,4% Surge Board Profilingizda @ArendagaGiftBot')))
      .then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

const Q: React.FC = () => <span style={{margin: '0 -0.06em 0 -0.03em'}}>‘</span>;

/** Text surfs in from the right, tilted, and settles (≈14 frames); it leaves by sliding off to the left. */
const surfIn = (f: number, from: number, to?: number) => {
  const t = interpolate(f, [from, from + 14], [0, 1], {...clamp, easing: Easing.out(Easing.back(1.4))});
  const o = to === undefined ? 0 : interpolate(f, [to, to + 10], [0, 1], {...clamp, easing: Easing.in(Easing.cubic)});
  return {opacity: interpolate(f, [from, from + 5], [0, 1], clamp) * (1 - o),
    transform: `translateX(${(1 - t) * 180 - o * 220}px) rotate(${(1 - t) * -5}deg)`, transformOrigin: '0% 100%'};
};
const shown = (f: number, from: number, to?: number) => f >= from && (to === undefined || f < to + 10);

/** How high the sea is lifted at frame f (px). */
const swell = (f: number) => SWELLS.reduce((s, at) => {
  const k = f - at;
  if (k < 0 || k > 60) return s;
  return s + Math.sin((k / 60) * Math.PI) ** 2 * 70;
}, 0);

/** Peach sunset sky with a striped sun behind the board and two slow flat clouds. */
const Sky: React.FC<{f: number}> = ({f}) => {
  const stripes = 'linear-gradient(180deg, #000 0%, #000 54%, transparent 54%, transparent 58%, #000 58%, #000 67%, ' +
    'transparent 67%, transparent 72.5%, #000 72.5%, #000 80%, transparent 80%, transparent 87%, #000 87%)';
  const cloud = (x: number, y: number, s: number, key: string) => (
    <div key={key} style={{position: 'absolute', left: x, top: y, width: 300 * s, height: 90 * s, opacity: 0.75}}>
      <div style={{position: 'absolute', left: 0, bottom: 0, width: 300 * s, height: 46 * s, borderRadius: 999, background: FOAM}} />
      <div style={{position: 'absolute', left: 60 * s, bottom: 18 * s, width: 130 * s, height: 72 * s, borderRadius: 999, background: FOAM}} />
      <div style={{position: 'absolute', left: 150 * s, bottom: 10 * s, width: 100 * s, height: 56 * s, borderRadius: 999, background: FOAM}} />
    </div>
  );
  return (
    <AbsoluteFill style={{background: `linear-gradient(180deg, ${SKY_1} 0%, ${SKY_2} 45%, ${SKY_3} 78%)`}}>
      <div style={{position: 'absolute', left: GX + 60 - 470, top: 1080 - 470, width: 940, height: 940, borderRadius: '50%',
        background: `linear-gradient(180deg, #ffb48c 0%, ${SUN} 70%)`, maskImage: stripes, WebkitMaskImage: stripes,
        transform: `translateY(${Math.sin(f / 70) * 6}px)`}} />
      {cloud(820 - f * 0.35, 250, 0.9, 'c1')}
      {cloud(-180 + f * 0.25, 860, 0.7, 'c2')}
    </AbsoluteFill>
  );
};

/** One flat wave band: a sine-topped shape with a foam line along its crest. */
const Band: React.FC<{y: number; amp: number; len: number; phase: number; color: string; foam?: boolean}> =
  ({y, amp, len, phase, color, foam = true}) => {
    const pts: string[] = [];
    for (let x = -40; x <= W + 40; x += 20) {
      pts.push(`${x},${(y + amp * Math.sin((x / len) * Math.PI * 2 + phase)).toFixed(1)}`);
    }
    const top = pts.join(' L');
    return (
      <>
        <path d={`M${top} L${W + 40},1960 L-40,1960 Z`} fill={color} />
        {foam && <path d={`M${top}`} fill="none" stroke={FOAM} strokeWidth={9} strokeLinecap="round" opacity={0.9} />}
      </>
    );
  };

/** The sea in front of the sun: four bands drifting at different speeds; it swells with the gift's wave. */
const Sea: React.FC<{f: number; front?: boolean}> = ({f, front}) => {
  const s = swell(f);
  if (front) {
    return (
      <svg width={W} height={1920} style={{position: 'absolute', inset: 0}}>
        <Band y={1640 - s * 0.6} amp={16} len={520} phase={-f / 16} color={SEA_3} />
        <Band y={1760 - s * 0.3} amp={12} len={430} phase={f / 20 + 2} color={SEA_4} />
      </svg>
    );
  }
  return (
    <svg width={W} height={1920} style={{position: 'absolute', inset: 0}}>
      <Band y={1380 - s * 0.4} amp={10} len={380} phase={f / 30} color={SEA_1} />
      <Band y={1500 - s} amp={14} len={460} phase={-f / 22 + 1} color={SEA_2} />
    </svg>
  );
};

/** Two small navy gulls gliding across the sky, top right. */
const Gulls: React.FC<{f: number}> = ({f}) => (
  <svg width={W} height={600} style={{position: 'absolute', left: 0, top: 0}}>
    {[0, 1].map((i) => {
      const x = 900 + i * 90 - ((f * (0.6 + i * 0.2)) % 1300) + (i ? 260 : 0);
      const y = 170 + i * 50 + Math.sin(f / 18 + i) * 8;
      const w = Math.sin(f / 6 + i * 2) * 8;
      return <path key={i} d={`M${x - 26},${y - 6 + w} Q${x - 12},${y - 14} ${x},${y} Q${x + 12},${y - 14} ${x + 26},${y - 6 + w}`}
        fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" opacity={0.55} />;
    })}
  </svg>
);

/** Spray of foam drops thrown up from the swell beside the board (kept below the text). */
const Spray: React.FC<{f: number; at: number}> = ({f, at}) => {
  const k = f - at;
  if (k < 0 || k > 30) return null;
  return (
    <>
      {Array.from({length: 10}, (_, i) => {
        const a = -Math.PI / 2 + (random(`sp-${at}-${i}`) - 0.5) * 1.6;
        const sp = 8 + random(`ss-${at}-${i}`) * 8;
        const s = 10 + random(`sz-${at}-${i}`) * 14;
        const x0 = 250 + random(`sx-${at}-${i}`) * 500;
        return <div key={i} style={{position: 'absolute', left: x0 + Math.cos(a) * sp * k, top: 1470 + Math.sin(a) * sp * k + 0.8 * k * k,
          width: s, height: s, borderRadius: '50%', background: FOAM, opacity: interpolate(k, [18, 30], [0.95, 0], clamp)}} />;
      })}
    </>
  );
};

/** The board, posed by its own animation; it rides the swell and hops at the price. */
const Board: React.FC<{data: GiftData; f: number; still?: number}> = ({data, f, still}) => {
  const hop = f >= P_IN && f < P_IN + 24 ? -Math.sin(((f - P_IN) / 24) * Math.PI) * 30 : 0;
  const ride = -swell(f) * 0.35 + Math.sin(f / 26) * 7;
  return (
    <div style={{position: 'absolute', left: GX - GS / 2, top: GY - GS / 2 + ride + hop, width: GS, height: GS,
      filter: 'drop-shadow(0 26px 26px rgba(15,35,71,.32))'}}>
      <Freeze frame={still ?? pose(f)}>
        <Lottie animationData={data.gift} style={{width: GS, height: GS}} />
      </Freeze>
    </div>
  );
};

/** A hand-drawn foam squiggle that draws itself under a heading. */
const Squiggle: React.FC<{f: number; at: number; width: number; color?: string}> = ({f, at, width, color = COBALT}) => {
  const p = interpolate(f, [at, at + 16], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const pts: string[] = [];
  for (let x = 0; x <= width; x += 10) pts.push(`${x + 8},${(16 + 9 * Math.sin((x / 70) * Math.PI * 2)).toFixed(1)}`);
  const len = width * 1.25;
  return (
    <svg width={width + 16} height={34} style={{display: 'block'}}>
      <path d={`M${pts.join(' L')}`} fill="none" stroke={color} strokeWidth={9} strokeLinecap="round"
        strokeDasharray={len} strokeDashoffset={len * (1 - p)} />
    </svg>
  );
};

const Pill: React.FC<{text: string; bg?: string; color?: string; size?: number}> = ({text, bg = INK, color = FOAM, size = 36}) => (
  <div style={{display: 'inline-block', padding: '12px 28px', borderRadius: 999, background: bg,
    fontFamily: BODY, fontWeight: 800, fontSize: size, letterSpacing: 1.5, color, lineHeight: 1.15}}>{text}</div>
);

const Price: React.FC<{f: number; at: number}> = ({f, at}) => (
  <div>
    <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 66, color: INK, lineHeight: 1}}>Kuniga</div>
    <div style={{marginTop: 6, fontFamily: HEAD, fontSize: 184, color: INK, lineHeight: 1.04, whiteSpace: 'nowrap',
      textShadow: `0 8px 0 ${FOAM}`}}>850 <span style={{color: COBALT}}>so<Q />m</span></div>
    <Squiggle f={f} at={at} width={700} />
  </div>
);

// Text column: left-aligned at x = 70, y 250–730 (above the board and its leaping fish).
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
    <AbsoluteFill style={{background: SKY_2, overflow: 'hidden'}}>
      <Sky f={f} />
      <Gulls f={f} />
      <Sea f={f} />
      <Board data={data} f={f} />
      <Sea f={f} front />
      {SWELLS.map((at) => <Spray key={at} f={f} at={at + 14} />)}

      {shown(f, 0, OPEN_OUT) && (
        <Col top={262} style={f < 1 ? {} : surfIn(f, -14, OPEN_OUT)}>
          <Pill text="TELEGRAM NFT SOVG‘A IJARASI" />
          <div style={{marginTop: 28}}><Price f={f} at={-16} /></div>
        </Col>
      )}

      {shown(f, A_IN, A_OUT) && (
        <Col top={270} style={surfIn(f, A_IN, A_OUT)}>
          <div style={{fontFamily: HEAD, fontSize: 132, color: INK, lineHeight: 1, textShadow: `0 7px 0 ${FOAM}`}}>Surge Board</div>
          <div style={{marginTop: 30, fontFamily: BODY, fontWeight: 800, fontSize: 60, color: INK, lineHeight: 1.1}}>Eagle belgisi —</div>
          <div style={{marginTop: 6, fontFamily: HEAD, fontSize: 150, color: COBALT, lineHeight: 1.02, textShadow: `0 7px 0 ${FOAM}`}}>
            atigi 0,4%
          </div>
          <Squiggle f={f} at={A_IN + 10} width={640} />
        </Col>
      )}

      {shown(f, B_IN, B_OUT) && (
        <Col top={270} style={surfIn(f, B_IN, B_OUT)}>
          <div style={{fontFamily: HEAD, fontSize: 120, color: INK, lineHeight: 1.06, textShadow: `0 7px 0 ${FOAM}`}}>
            Profilingizda<br />turadi
          </div>
          <div style={{marginTop: 34}}><Pill text="3 kundan 30 kungacha" bg={COBALT} size={56} /></div>
        </Col>
      )}

      {shown(f, P_IN) && (
        <Col top={236} style={surfIn(f, P_IN)}><Price f={f} at={P_IN + 8} /></Col>
      )}
      {shown(f, C_IN) && (
        <Col top={566} style={surfIn(f, C_IN)}>
          <div style={{display: 'inline-flex', alignItems: 'center', gap: 18, padding: '12px 34px 12px 12px', borderRadius: 999,
            background: FOAM, boxShadow: `0 8px 0 ${INK}`}}>
            <Img src={staticFile('logo.png')} style={{width: 68, height: 68, borderRadius: '50%', background: INK}} />
            <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 52, color: INK, lineHeight: 1}}>@ArendagaGiftBot</div>
          </div>
          <div style={{marginTop: 22, fontFamily: BODY, fontWeight: 800, fontSize: 46, color: INK}}>↑ Havola profilda</div>
        </Col>
      )}

      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 12, FRAMES - 30, FRAMES], [0, 0.3, 0.3, 0], clamp)} />
      <Sequence from={SWELLS[0] - 6}><Audio src={staticFile('audio/surf.wav')} volume={0.32} /></Sequence>
      <Sequence from={SWELLS[1] - 6}><Audio src={staticFile('audio/surf.wav')} volume={0.16} /></Sequence>
    </AbsoluteFill>
  );
};

const Cover: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: SKY_2, overflow: 'hidden'}}>
      <Sky f={0} />
      <Gulls f={40} />
      <Sea f={0} />
      <Board data={data} f={0} still={0} />
      <Sea f={0} front />
      <Col top={262} style={{}}>
        <Pill text="TELEGRAM NFT SOVG‘A IJARASI" />
        <div style={{marginTop: 28}}><Price f={100} at={0} /></div>
      </Col>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
