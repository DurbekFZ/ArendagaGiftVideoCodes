import '@fontsource/alfa-slab-one/400.css';
import {Lottie} from '@remotion/lottie';
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, Audio, Easing, Freeze, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, random,
  staticFile, useCurrentFrame,
} from 'remotion';
import {BODY, GiftData, W, clamp, useGifts} from '../kit';
import type {CustomVideo} from './registry';

// "QISH MENYUSI" — Holiday Drink #3492 (a teal mug of cocoa with a chocolate drip, a candy cane, wafer sticks, holly and
// glowing ice crystals that shimmer and swirl). A warm winter café: deep cocoa background lit by the gift's own caramel
// backdrop, a slow latte-art swirl turning behind the mug, steam curling up, the mug on a cream saucer at the edge of a
// cherry-and-cream gingham tablecloth. Every line of text rises out of the cup like steam (blurred for a few frames, then
// crisp) and drifts up and away when it leaves; at each change the cup "stirs": the swirl spins faster and a ripple of
// milk spreads behind the mug. Frame one already reads "Telegram NFT sovg‘a ijarasi / Kuniga 750 so‘m". Silent, calm music.
const ID = 'V20261201a';
const GIFT = 'holidaydrink-3492'; // Crystal Shot model 1.4%, Caramel backdrop 1.2%, Santa Hat symbol 1.2%; 750 so‘m a day
const SLAB = "'Alfa Slab One', serif";

// Palette. Gift: teal mug, chocolate drip, candy-cane red, ice-cyan crystals; its own backdrop is Caramel (#d09932/#b77431).
// Background family: cocoa brown lit by the caramel backdrop (analogous oranges/browns, all warm), so the teal mug is the
// one cool thing on screen (near-complement of caramel). Accent: caramel gold (price, marks). Neutral: milk-foam cream
// (type, saucer, swirl) and dark cocoa ink. One extra hue: candy-cane cherry, only for the pill and the tablecloth.
const COCOA_0 = '#2a120b';
const COCOA_1 = '#4a2414';
const COCOA_2 = '#6b3519';
const CARAMEL = '#f0b052';
const CARAMEL_D = '#c9852f';
const CREAM = '#fff3e2';
const INK = '#24100a';
const CHERRY = '#d8313b';

// Timeline (30 fps).
const OPEN_OUT = 128;
const A_IN = 146;
const A_OUT = 274;
const B_IN = 292;
const B_OUT = 418;
const P_IN = 436;
const C_IN = 468;
const FRAMES = 576; // 19.2 s
const STIRS = [A_IN - 6, B_IN - 6, P_IN - 6];

// The gift's own cycle is 180 frames: crystals shimmer and swirl, the mug turns a little (48–84) and comes back; 0–24 and
// 90–126 face the viewer squarely. The video plays it 1:1; for the ending hold it rocks gently on 90↔126.
const HOLD = C_IN - 6; // 462 → pose 102
const pose = (f: number) => {
  if (f < HOLD) return f % 180;
  const k = (f - HOLD + 12) % 72; // start at 102
  return k < 36 ? 90 + k : 126 - (k - 36);
};

// Gift box: the mug fills ~24–78% across and ~19–79% down of its box.
const GS = 1250;
const GX = 470;
const GY = 1170;
const TABLE = 1530; // top edge of the tablecloth

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([`400 10px "Alfa Slab One"`, `800 10px Manrope`]
      .map((font) => document.fonts.load(font, 'Kuniga 750 so‘m o‘g‘ — ↑ 1,2% Holiday Drink Caramel Profilingizda @ArendagaGiftBot')))
      .then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

const Q: React.FC = () => <span style={{margin: '0 -0.03em 0 -0.01em'}}>‘</span>;

/** Text rising out of the cup like steam: up from below with a short blur that clears within 12 frames; it leaves by
 * drifting further up and blurring away. */
const rise = (f: number, from: number, to?: number) => {
  const t = interpolate(f, [from, from + 12], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const o = to === undefined ? 0 : interpolate(f, [to, to + 12], [0, 1], {...clamp, easing: Easing.in(Easing.cubic)});
  return {
    opacity: Math.min(1, t * 1.4) * (1 - o),
    transform: `translateY(${(1 - t) * 110 - o * 90}px) scale(${0.96 + 0.04 * t + o * 0.03})`,
    filter: `blur(${(1 - t) * 14 + o * 12}px)`,
  };
};
const shown = (f: number, from: number, to?: number) => f >= from && (to === undefined || f < to + 12);

/** How hard the cup is being stirred right now (0..1), peaking just before each new line arrives. */
const stir = (f: number) => STIRS.reduce((s, at) => {
  const k = f - at;
  return k >= 0 && k < 36 ? Math.max(s, Math.sin((k / 36) * Math.PI)) : s;
}, 0);

/** An Archimedean spiral like latte art, drawn as one cream stroke. */
const spiralPath = (turns: number, r: number) => {
  const pts: string[] = [];
  const n = turns * 60;
  for (let i = 0; i <= n; i++) {
    const a = (i / 60) * Math.PI * 2;
    const rr = (i / n) * r;
    pts.push(`${(Math.cos(a) * rr).toFixed(1)},${(Math.sin(a) * rr).toFixed(1)}`);
  }
  return 'M' + pts.join(' L');
};
const SPIRAL = spiralPath(6, 980);

const Cafe: React.FC<{f: number}> = ({f}) => {
  // The swirl turns slowly and speeds up while the cup is stirred.
  let angle = f * 0.35;
  for (const at of STIRS) angle += interpolate(f, [at, at + 36], [0, 70], {...clamp, easing: Easing.inOut(Easing.cubic)});
  return (
    <AbsoluteFill style={{background: `linear-gradient(180deg, ${COCOA_0} 0%, ${COCOA_1} 55%, ${COCOA_2} 100%)`}}>
      {/* the caramel backdrop of the gift as warm light behind the cup */}
      <AbsoluteFill style={{background: `radial-gradient(52% 34% at ${GX / 10.8}% ${(GY - 40) / 19.2}%, rgba(240,176,82,.78) 0%, rgba(201,133,47,.42) 42%, rgba(201,133,47,0) 100%)`}} />
      <svg width={W} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
        <g transform={`translate(${GX},${GY - 30}) rotate(${angle}) scale(1,0.92)`}>
          <path d={SPIRAL} fill="none" stroke={CREAM} strokeWidth={30} strokeLinecap="round" opacity={0.07} />
        </g>
      </svg>
      {/* warm dust drifting up */}
      {Array.from({length: 16}, (_, i) => {
        const x = 40 + random(`dx${i}`) * 1000;
        const sp = 0.6 + random(`ds${i}`) * 0.9;
        const y = 1900 - ((f * sp + random(`dy${i}`) * 1900) % 1900);
        const s = 6 + random(`dz${i}`) * 10;
        return <div key={i} style={{position: 'absolute', left: x, top: y, width: s, height: s, borderRadius: '50%',
          background: CARAMEL, opacity: 0.18 + 0.15 * Math.sin(f / 18 + i)}} />;
      })}
    </AbsoluteFill>
  );
};

/** Three soft ribbons of steam curling up from the cup and thinning out before they reach the text. */
const Steam: React.FC<{f: number}> = ({f}) => (
  <svg width={W} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
    <defs>
      <linearGradient id="steamFade" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stopColor={CREAM} stopOpacity={0.32} />
        <stop offset="1" stopColor={CREAM} stopOpacity={0} />
      </linearGradient>
    </defs>
    {[0, 1, 2].map((i) => {
      const x0 = GX - 90 + i * 110;
      const ph = f / 16 + i * 2.1;
      const pts = Array.from({length: 14}, (_, k) => {
        const y = 820 - k * 16;
        const x = x0 + Math.sin(ph - k * 0.45) * (10 + k * 3.2) + k * (i - 1) * 4;
        return `${x.toFixed(1)},${y}`;
      });
      return <polyline key={i} points={pts.join(' ')} fill="none" stroke="url(#steamFade)" strokeWidth={22 - i * 3}
        strokeLinecap="round" strokeLinejoin="round" opacity={0.7 + 0.3 * Math.sin(ph)} />;
    })}
  </svg>
);

/** The edge of a café table: cherry-and-cream gingham with a cream saucer the cup stands on (decoration, mostly below
 * the caption line). */
const Table: React.FC<{f: number}> = ({f}) => {
  const cell = 60;
  return (
    <>
      <div style={{position: 'absolute', left: 0, right: 0, top: TABLE, bottom: 0, overflow: 'hidden', background: CREAM}}>
        <div style={{position: 'absolute', inset: 0,
          backgroundImage: `linear-gradient(90deg, rgba(216,49,59,.55) 50%, transparent 50%), linear-gradient(0deg, rgba(216,49,59,.55) 50%, transparent 50%)`,
          backgroundSize: `${cell * 2}px ${cell * 2}px`}} />
        <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 40, background: 'linear-gradient(180deg, rgba(36,16,10,.45), rgba(36,16,10,0))'}} />
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, top: TABLE - 6, height: 12, background: CHERRY}} />
      {/* saucer */}
      <div style={{position: 'absolute', left: GX - 330, top: TABLE - 62, width: 660, height: 118, borderRadius: '50%',
        background: `radial-gradient(60% 55% at 50% 40%, ${CREAM} 0%, #f1dcc0 70%, #d9b98f 100%)`,
        boxShadow: '0 16px 0 rgba(36,16,10,.35)'}} />
      <div style={{position: 'absolute', left: GX - 230, top: TABLE - 40, width: 460, height: 66, borderRadius: '50%',
        background: '#ead1af', opacity: 0.9}} />
      {/* the milk ripple that spreads behind/around the cup when it is stirred */}
      {STIRS.map((at) => {
        const k = f - at - 10;
        if (k < 0 || k > 30) return null;
        return <div key={at} style={{position: 'absolute', left: GX - 360, top: TABLE - 100, width: 720, height: 160,
          borderRadius: '50%', border: `8px solid ${CREAM}`, opacity: interpolate(k, [0, 30], [0.6, 0], clamp),
          transform: `scale(${interpolate(k, [0, 30], [0.6, 1.25], clamp)})`}} />;
      })}
    </>
  );
};

/** The gift, posed by its own animation; it gives a small hop when the cup is stirred. */
const Mug: React.FC<{data: GiftData; f: number; still?: number}> = ({data, f, still}) => {
  const hop = STIRS.reduce((s, at) => {
    const k = f - at - 14;
    return k >= 0 && k < 18 ? s - Math.sin((k / 18) * Math.PI) * 34 : s;
  }, 0);
  return (
    <div style={{position: 'absolute', left: GX - GS / 2, top: GY - GS / 2 + hop, width: GS, height: GS,
      filter: 'drop-shadow(0 26px 30px rgba(36,16,10,.45))'}}>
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

const Pill: React.FC<{text: string}> = ({text}) => (
  <div style={{display: 'inline-block', padding: '12px 28px', borderRadius: 999, background: CHERRY,
    fontFamily: BODY, fontWeight: 800, fontSize: 34, letterSpacing: 1.4, color: CREAM, lineHeight: 1.15, whiteSpace: 'nowrap',
    boxShadow: `0 8px 0 ${INK}`}}>{text}</div>
);

/** A caramel stroke that pours in under a word. */
const Pour: React.FC<{f: number; at: number; width: number}> = ({f, at, width}) => {
  const p = interpolate(f, [at, at + 16], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  return <div style={{height: 16, width: width * p, marginTop: 4, borderRadius: 8, background: CARAMEL, opacity: 0.9}} />;
};

const Price: React.FC<{f: number; at: number}> = ({f, at}) => (
  <div>
    <Pill text="TELEGRAM NFT SOVG‘A IJARASI" />
    <div style={{marginTop: 26, fontFamily: BODY, fontWeight: 800, fontSize: 66, color: CREAM, lineHeight: 1}}>Kuniga</div>
    <div style={{marginTop: 6, fontFamily: SLAB, fontSize: 168, color: CARAMEL, lineHeight: 1.02, whiteSpace: 'nowrap',
      textShadow: `0 8px 0 ${INK}`}}>
      750 <span style={{color: CREAM}}>so<Q />m</span>
    </div>
    <Pour f={f} at={at} width={560} />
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
  const s = stir(f);

  return (
    <AbsoluteFill style={{background: COCOA_1, overflow: 'hidden'}}>
      <Cafe f={f} />
      <Steam f={f} />
      <Table f={f} />
      <Mug data={data} f={f} />
      {/* a faint warm flush across the frame while stirring */}
      <AbsoluteFill style={{background: CARAMEL, opacity: s * 0.06, pointerEvents: 'none'}} />

      {shown(f, 0, OPEN_OUT) && (
        <Col top={250} style={f < 1 ? {} : rise(f, -12, OPEN_OUT)}><Price f={f} at={-16} /></Col>
      )}

      {shown(f, A_IN, A_OUT) && (
        <Col top={262} style={rise(f, A_IN, A_OUT)}>
          <div style={{fontFamily: SLAB, fontSize: 104, color: CREAM, lineHeight: 1.05, whiteSpace: 'nowrap'}}>Holiday Drink</div>
          <div style={{marginTop: 22, fontFamily: BODY, fontWeight: 800, fontSize: 60, color: CREAM, lineHeight: 1.1}}>Caramel foni —</div>
          <div style={{marginTop: 6, fontFamily: SLAB, fontSize: 150, color: CARAMEL, lineHeight: 1.02, whiteSpace: 'nowrap',
            textShadow: `0 8px 0 ${INK}`}}>atigi 1,2%</div>
          <Pour f={f} at={A_IN + 12} width={520} />
        </Col>
      )}

      {shown(f, B_IN, B_OUT) && (
        <Col top={262} style={rise(f, B_IN, B_OUT)}>
          <div style={{fontFamily: SLAB, fontSize: 108, color: CREAM, lineHeight: 1.06}}>Profilingizda<br />turadi</div>
          <div style={{marginTop: 26, display: 'inline-block', padding: '14px 30px 18px', borderRadius: 22, background: CARAMEL,
            fontFamily: BODY, fontWeight: 800, fontSize: 64, color: INK, lineHeight: 1.05, boxShadow: `0 8px 0 ${INK}`}}>
            3 kundan 30 kungacha
          </div>
        </Col>
      )}

      {shown(f, P_IN) && <Col top={232} style={rise(f, P_IN)}><Price f={f} at={P_IN + 12} /></Col>}
      {shown(f, C_IN) && (
        <Col top={600} style={rise(f, C_IN)}>
          <div style={{display: 'inline-flex', alignItems: 'center', gap: 18, padding: '12px 34px 12px 12px', borderRadius: 999,
            background: CREAM, boxShadow: `0 8px 0 ${INK}`}}>
            <Img src={staticFile('logo.png')} style={{width: 76, height: 76, borderRadius: '50%', background: INK}} />
            <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 56, color: INK, lineHeight: 1}}>@ArendagaGiftBot</div>
          </div>
          <div style={{marginTop: 18, marginLeft: 20, fontFamily: BODY, fontWeight: 800, fontSize: 48, color: CREAM}}>↑ Havola profilda</div>
        </Col>
      )}

      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 12, FRAMES - 30, FRAMES], [0, 0.3, 0.3, 0], clamp)} />
      <Sequence from={6}><Audio src={staticFile('audio/steam.wav')} volume={0.3} /></Sequence>
      <Sequence from={P_IN - 8}><Audio src={staticFile('audio/steam.wav')} volume={0.18} /></Sequence>
      <Sequence from={C_IN + 4}><Audio src={staticFile('audio/feltdrop.wav')} volume={0.25} /></Sequence>
    </AbsoluteFill>
  );
};

const Cover: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: COCOA_1, overflow: 'hidden'}}>
      <Cafe f={200} />
      <Steam f={200} />
      <Table f={0} />
      <Mug data={data} f={0} still={108} />
      <Col top={250} style={{}}><Price f={100} at={0} /></Col>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
