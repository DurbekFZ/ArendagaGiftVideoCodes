import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import {Lottie} from '@remotion/lottie';
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, Audio, Easing, Freeze, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, random,
  staticFile, useCurrentFrame,
} from 'remotion';
import {BODY, GiftData, W, clamp, useGifts} from '../kit';
import type {CustomVideo} from './registry';

// "QOR SHARI" — Ice Cream #211816 (Cold Steel: a steel-blue ice cream on a stick that gets bitten three times and refills)
// sealed inside a big glass snow globe on a winter night. The globe is lit from inside by the gift's own Old Gold backdrop.
// Every change of text is a shake: the globe rocks on its base, the snow inside whirls up and slowly settles, and the new
// line drifts down into place like a snowflake landing. Frame one already reads "Telegram NFT sovg‘a ijarasi / Kuniga
// 750 so‘m" with the globe and the gift large, and the first shake starts at 0.2 s. Silent, calm music.
const ID = 'V20261201c';
const GIFT = 'icecream-211816'; // Cold Steel model 3%, Old Gold backdrop 1.5%, Breeze symbol 0.4%; 750 so‘m a day
const ROUND = "'Fredoka', sans-serif";

// Palette. Gift: steel-blue ice cream, wooden stick; its backdrop is Old Gold (#b58d38/#946925).
// Background family: midnight blue (analogous to the steel-blue gift, darker and calmer). Inside the globe the gift's own
// Old Gold glows, so the blue ice cream stands on its complement and never melts into the night. Accent: old gold (price,
// marks, base band). Neutral: snow white (type, snow, glass) and night ink. No extra hue.
const NIGHT_0 = '#0a1430';
const NIGHT_1 = '#142a5a';
const NIGHT_2 = '#21427c';
const GOLD = '#efc160';
const GOLD_D = '#b58d38';
const SNOW = '#f3f7ff';
const INK = '#081127';

// Timeline (30 fps).
const OPEN_OUT = 128;
const A_IN = 146;
const A_OUT = 274;
const B_IN = 292;
const B_OUT = 418;
const P_IN = 436;
const C_IN = 468;
const FRAMES = 576; // 19.2 s
const SHAKES = [6, A_IN - 12, B_IN - 12, P_IN - 12];

// Globe geometry: dome centre and radius; the base sits over the lower edge of the dome.
const CX = 470;
const CY = 1160;
const R = 360;
const BASE_TOP = 1445;

// The gift's cycle is 180 frames: bites near 16, 46 and 78, only the stick 96–112, it turns and refills 113–145 (narrow
// mid-turn, only ever seen in motion), full from ~150 on. The video plays it 1:1 and, for the ending, holds a full pose.
const HOLD = 520;
const END_POSE = 170;
const pose = (f: number) => (f < HOLD ? f % 180 : END_POSE);

// Gift box: the ice cream fills only about half of its box, so the box is much bigger than the dome's inside.
const GS = 900;
const GY = CY - 30;

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([`700 10px Fredoka`, `600 10px Fredoka`, `800 10px Manrope`]
      .map((font) => document.fonts.load(font, 'Kuniga 750 so‘m o‘g‘ — ↑ 0,4% Ice Cream Breeze Profilingizni @ArendagaGiftBot')))
      .then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

/** How hard the globe is being shaken right now (0..1): a quick rise and a long settle. */
const shake = (f: number) => SHAKES.reduce((s, at) => {
  const k = f - at;
  if (k < 0 || k > 90) return s;
  return Math.max(s, k < 8 ? k / 8 : Math.exp(-(k - 8) / 26));
}, 0);

/** The rocking angle of the globe on its base: a damped swing after each shake. */
const rock = (f: number) => SHAKES.reduce((a, at) => {
  const k = f - at;
  if (k < 0 || k > 60) return a;
  return a + Math.sin(k / 4.2) * 7 * Math.exp(-k / 14);
}, 0);

/** Text that drifts down and lands like a snowflake (fully legible within 14 frames); it leaves by sinking and fading. */
const land = (f: number, from: number, to?: number) => {
  const t = interpolate(f, [from, from + 14], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const o = to === undefined ? 0 : interpolate(f, [to, to + 10], [0, 1], {...clamp, easing: Easing.in(Easing.cubic)});
  return {
    opacity: Math.min(1, t * 1.6) * (1 - o),
    transform: `translate(${Math.sin(t * Math.PI) * 18}px, ${(t - 1) * 70 + o * 50}px) rotate(${(1 - t) * -3}deg)`,
  };
};
const shown = (f: number, from: number, to?: number) => f >= from && (to === undefined || f < to + 10);

const Night: React.FC<{f: number}> = ({f}) => (
  <AbsoluteFill style={{background: `linear-gradient(180deg, ${NIGHT_0} 0%, ${NIGHT_1} 55%, ${NIGHT_2} 100%)`}}>
    {/* a large soft halo of the globe's golden light on the night */}
    <AbsoluteFill style={{background: `radial-gradient(48% 30% at ${CX / 10.8}% ${CY / 19.2}%, rgba(239,193,96,.30) 0%, rgba(239,193,96,.10) 50%, rgba(239,193,96,0) 100%)`}} />
    {/* stars */}
    {Array.from({length: 26}, (_, i) => {
      const x = random(`sx${i}`) * W;
      const y = 40 + random(`sy${i}`) * 900;
      const s = 3 + random(`ss${i}`) * 4;
      return <div key={i} style={{position: 'absolute', left: x, top: y, width: s, height: s, borderRadius: '50%', background: SNOW,
        opacity: 0.25 + 0.25 * Math.sin(f / 14 + i * 1.7)}} />;
    })}
    {/* slow snow outside the globe */}
    {Array.from({length: 34}, (_, i) => {
      const sp = 0.8 + random(`fs${i}`) * 1.4;
      const y = ((f * sp + random(`fy${i}`) * 2000) % 2000) - 60;
      const x = random(`fx${i}`) * W + Math.sin(f / 30 + i) * 22;
      const s = 6 + random(`fz${i}`) * 10;
      return <div key={i} style={{position: 'absolute', left: x, top: y, width: s, height: s, borderRadius: '50%', background: SNOW,
        opacity: 0.22 + random(`fo${i}`) * 0.3, filter: s > 12 ? 'blur(2px)' : undefined}} />;
    })}
    {/* a snowdrift along the bottom (decoration, under the caption line) */}
    <svg width={W} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
      <path d="M0 1610 C 180 1560 320 1600 470 1590 C 640 1578 820 1540 1080 1600 L1080 1920 L0 1920 Z" fill="#d9e4f7" />
      <path d="M0 1680 C 220 1640 420 1690 640 1670 C 820 1655 960 1640 1080 1670 L1080 1920 L0 1920 Z" fill={SNOW} />
    </svg>
  </AbsoluteFill>
);

/** The snow inside the dome: it lies near the bottom when calm and whirls around the gift after a shake. */
const InnerSnow: React.FC<{f: number}> = ({f}) => {
  const s = shake(f);
  return (
    <>
      {Array.from({length: 70}, (_, i) => {
        const a0 = random(`ia${i}`) * Math.PI * 2;
        const r0 = 60 + random(`ir${i}`) * (R - 80);
        const spin = (random(`iw${i}`) - 0.5) * 0.09;
        // whirl: points orbit the centre; calm: points drift down slowly and rest on the floor of the dome
        const ang = a0 + f * spin * (0.3 + 2.4 * s);
        const wx = CX + Math.cos(ang) * r0;
        const wy = CY + Math.sin(ang) * r0 * 0.9;
        const restY = CY + R * 0.62 - random(`ih${i}`) * 50;
        const restX = CX + (random(`ix${i}`) - 0.5) * R * 1.3;
        const fall = (f * (0.6 + random(`iv${i}`)) + random(`io${i}`) * 600) % 600;
        const cx = restX + Math.sin(f / 25 + i) * 12;
        const cy = Math.min(restY, CY - R * 0.8 + fall);
        const x = cx + (wx - cx) * s;
        const y = cy + (wy - cy) * s;
        const z = 5 + random(`iz${i}`) * 9;
        return <div key={i} style={{position: 'absolute', left: x - z / 2, top: y - z / 2, width: z, height: z, borderRadius: '50%',
          background: SNOW, opacity: 0.55 + 0.4 * random(`ip${i}`)}} />;
      })}
    </>
  );
};

/** The gift, posed by its own animation. */
const IceCream: React.FC<{data: GiftData; f: number; still?: number}> = ({data, f, still}) => {
  const bob = Math.sin(f / 20) * 8 - shake(f) * 14;
  return (
    <div style={{position: 'absolute', left: CX - GS / 2, top: GY - GS / 2 + bob, width: GS, height: GS,
      filter: 'drop-shadow(0 20px 24px rgba(8,17,39,.35))'}}>
      {still === undefined ? (
        <Freeze frame={pose(f)}>
          <Lottie animationData={data.gift} style={{width: GS, height: GS}} />
        </Freeze>
      ) : (
        // A one-frame cover composition cannot freeze beyond its length, so the cover starts the animation at `still`.
        <Lottie animationData={{...data.gift, ip: still}} style={{width: GS, height: GS}} />
      )}
    </div>
  );
};

/** The whole snow globe: golden-lit dome with the gift and the inner snow, glass reflections, and a navy-and-gold base.
 * The dome rocks on the base after each shake. */
const Globe: React.FC<{data: GiftData; f: number; still?: number}> = ({data, f, still}) => {
  const angle = still === undefined ? rock(f) : 0;
  return (
    <AbsoluteFill style={{transform: `rotate(${angle}deg)`, transformOrigin: `${CX}px ${BASE_TOP + 120}px`}}>
      {/* soft shadow of the globe on the snow */}
      <div style={{position: 'absolute', left: CX - 330, top: BASE_TOP + 190, width: 660, height: 70, borderRadius: '50%',
        background: 'rgba(8,17,39,.35)', filter: 'blur(10px)'}} />
      {/* dome interior */}
      <div style={{position: 'absolute', left: CX - R, top: CY - R, width: R * 2, height: R * 2, borderRadius: '50%', overflow: 'hidden',
        background: `radial-gradient(60% 60% at 50% 46%, #f6d88f 0%, ${GOLD} 30%, ${GOLD_D} 68%, #6e4f19 100%)`}}>
        {/* a soft floor of settled snow */}
        <div style={{position: 'absolute', left: -40, right: -40, top: R * 1.55, height: R, borderRadius: '50%', background: SNOW, opacity: 0.92}} />
      </div>
      <AbsoluteFill style={{clipPath: `circle(${R}px at ${CX}px ${CY}px)`}}>
        <IceCream data={data} f={f} still={still} />
        <InnerSnow f={still === undefined ? f : 400} />
      </AbsoluteFill>
      {/* glass: rim, reflections */}
      <svg width={W} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
        <circle cx={CX} cy={CY} r={R} fill="none" stroke="rgba(243,247,255,.55)" strokeWidth={8} />
        <circle cx={CX} cy={CY} r={R - 14} fill="none" stroke="rgba(243,247,255,.16)" strokeWidth={4} />
        <path d={`M ${CX - R * 0.78} ${CY - R * 0.18} A ${R * 0.8} ${R * 0.8} 0 0 1 ${CX - R * 0.22} ${CY - R * 0.76}`}
          fill="none" stroke="rgba(255,255,255,.55)" strokeWidth={22} strokeLinecap="round" />
        <path d={`M ${CX - R * 0.82} ${CY + R * 0.06} A ${R * 0.84} ${R * 0.84} 0 0 1 ${CX - R * 0.8} ${CY - R * 0.06}`}
          fill="none" stroke="rgba(255,255,255,.45)" strokeWidth={14} strokeLinecap="round" />
        <ellipse cx={CX + R * 0.5} cy={CY - R * 0.55} rx={26} ry={12} transform={`rotate(40 ${CX + R * 0.5} ${CY - R * 0.55})`}
          fill="rgba(255,255,255,.5)" />
      </svg>
      {/* base */}
      <div style={{position: 'absolute', left: CX - 290, top: BASE_TOP, width: 580, height: 70, borderRadius: '18px 18px 8px 8px',
        background: `linear-gradient(180deg, ${GOLD} 0%, ${GOLD_D} 100%)`}} />
      <div style={{position: 'absolute', left: CX - 340, top: BASE_TOP + 62, width: 680, height: 150,
        clipPath: 'polygon(6% 0, 94% 0, 100% 100%, 0 100%)',
        background: `linear-gradient(180deg, #1c3a74 0%, ${NIGHT_1} 60%, ${INK} 100%)`}} />
      <div style={{position: 'absolute', left: CX - 330, top: BASE_TOP + 112, width: 660, height: 16, background: GOLD, opacity: 0.9,
        clipPath: 'polygon(1% 0, 99% 0, 100% 100%, 0 100%)'}} />
    </AbsoluteFill>
  );
};

const Tag: React.FC<{text: string}> = ({text}) => (
  <div style={{display: 'inline-block', padding: '12px 28px', borderRadius: 999, background: SNOW,
    fontFamily: BODY, fontWeight: 800, fontSize: 34, letterSpacing: 1.4, color: INK, lineHeight: 1.15, whiteSpace: 'nowrap'}}>{text}</div>
);

/** A gold underline that draws itself under a word. */
const Line: React.FC<{f: number; at: number; width: number}> = ({f, at, width}) => {
  const p = interpolate(f, [at, at + 16], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  return <div style={{height: 14, width: width * p, marginTop: 6, borderRadius: 7, background: GOLD}} />;
};

const Price: React.FC<{f: number; at: number}> = ({f, at}) => (
  <div>
    <Tag text="TELEGRAM NFT SOVG‘A IJARASI" />
    <div style={{marginTop: 24, fontFamily: ROUND, fontWeight: 600, fontSize: 70, color: SNOW, lineHeight: 1}}>Kuniga</div>
    <div style={{marginTop: 4, fontFamily: ROUND, fontWeight: 700, fontSize: 180, color: GOLD, lineHeight: 1, whiteSpace: 'nowrap'}}>
      750 <span style={{color: SNOW}}>so‘m</span>
    </div>
    <Line f={f} at={at} width={600} />
  </div>
);

const Col: React.FC<{top: number; left?: number; style: React.CSSProperties; children: React.ReactNode}> =
  ({top, left = 70, style, children}) => (
    <div style={{position: 'absolute', left, top, ...style}}>{children}</div>
  );

const Video: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  const f = useCurrentFrame();
  if (!gifts) return null;
  const [data] = gifts;

  return (
    <AbsoluteFill style={{background: NIGHT_1, overflow: 'hidden'}}>
      <Night f={f} />
      <Globe data={data} f={f} />

      {shown(f, 0, OPEN_OUT) && (
        <Col top={240} style={f < 1 ? {} : land(f, -14, OPEN_OUT)}><Price f={f} at={-16} /></Col>
      )}

      {shown(f, A_IN, A_OUT) && (
        <Col top={250} style={land(f, A_IN, A_OUT)}>
          <div style={{fontFamily: ROUND, fontWeight: 700, fontSize: 112, color: SNOW, lineHeight: 1.02, whiteSpace: 'nowrap'}}>Ice Cream</div>
          <div style={{marginTop: 22, fontFamily: BODY, fontWeight: 800, fontSize: 60, color: SNOW, lineHeight: 1.1}}>Breeze belgisi —</div>
          <div style={{marginTop: 4, fontFamily: ROUND, fontWeight: 700, fontSize: 160, color: GOLD, lineHeight: 1, whiteSpace: 'nowrap'}}>atigi 0,4%</div>
          <Line f={f} at={A_IN + 12} width={560} />
        </Col>
      )}

      {shown(f, B_IN, B_OUT) && (
        <Col top={250} style={land(f, B_IN, B_OUT)}>
          <div style={{fontFamily: ROUND, fontWeight: 700, fontSize: 116, color: SNOW, lineHeight: 1.02}}>Profilingizni<br />bezaydi</div>
          <div style={{marginTop: 28, display: 'inline-block', padding: '14px 30px 16px', borderRadius: 999, background: GOLD,
            fontFamily: BODY, fontWeight: 800, fontSize: 62, color: INK, lineHeight: 1.05}}>
            3 kundan 30 kungacha
          </div>
        </Col>
      )}

      {shown(f, P_IN) && <Col top={226} style={land(f, P_IN)}><Price f={f} at={P_IN + 12} /></Col>}
      {shown(f, C_IN) && (
        <Col top={592} style={land(f, C_IN)}>
          <div style={{display: 'inline-flex', alignItems: 'center', gap: 18, padding: '12px 34px 12px 12px', borderRadius: 999,
            background: SNOW, boxShadow: `0 10px 30px rgba(8,17,39,.45)`}}>
            <Img src={staticFile('logo.png')} style={{width: 76, height: 76, borderRadius: '50%', background: INK}} />
            <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 56, color: INK, lineHeight: 1}}>@ArendagaGiftBot</div>
          </div>
          <div style={{marginTop: 12, marginLeft: 20, fontFamily: BODY, fontWeight: 800, fontSize: 48, color: SNOW}}>↑ Havola profilda</div>
        </Col>
      )}

      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 12, FRAMES - 30, FRAMES], [0, 0.3, 0.3, 0], clamp)} />
      <Sequence from={SHAKES[0]}><Audio src={staticFile('audio/globe.wav')} volume={0.32} /></Sequence>
      <Sequence from={SHAKES[2]}><Audio src={staticFile('audio/globe.wav')} volume={0.18} /></Sequence>
      <Sequence from={C_IN + 4}><Audio src={staticFile('audio/feltdrop.wav')} volume={0.2} /></Sequence>
    </AbsoluteFill>
  );
};

const Cover: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: NIGHT_1, overflow: 'hidden'}}>
      <Night f={200} />
      <Globe data={data} f={400} still={END_POSE} />
      <Col top={240} style={{}}><Price f={100} at={0} /></Col>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
