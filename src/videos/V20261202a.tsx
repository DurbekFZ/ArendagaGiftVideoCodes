import '@fontsource/bungee/400.css';
import {Lottie} from '@remotion/lottie';
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, Audio, Easing, Freeze, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, random,
  staticFile, useCurrentFrame,
} from 'remotion';
import {BODY, GiftData, W, clamp, useGifts} from '../kit';
import type {CustomVideo} from './registry';

// "KONFET CHIZIQLARI" — Candy Cane #194062 (Amber Glitter) as a short Q&A. A dark evergreen world with a big tonal
// peppermint disc turning slowly behind the gift. Every change of text is a candy-stripe wipe: a solid panel of red and
// cream stripes sweeps diagonally across the whole frame while the cane itself spins once in front of it (its own turn,
// played at double speed), and the next question and answer are underneath when the stripes have gone. Frame one already
// reads "Telegram NFT sovg‘a ijarasi / Kuniga 750 so‘m" with the cane large. Silent, calm music.
const ID = 'V20261202a';
const GIFT = 'candycane-194062'; // Amber Glitter model 2.6%, Gunship Green backdrop 1.5%, Candle symbol 1.6%; 750 so‘m a day
const HEAD = "'Bungee', sans-serif";

// Palette. Gift: red-and-white cane with amber glitter, on its own Gunship Green backdrop (#558a65 / #3d6657).
// Background family: deep evergreen (the gift's backdrop, darkened); accent: candy red (complementary to the green, taken
// from the cane's stripes) for the wipe and the question chips; neutral: cream (type, stripes) and pine ink; one extra hue:
// amber (the model's glitter) for the big numbers, underlines and sparks only.
const PINE_0 = '#082419';
const PINE_1 = '#0f3a2b';
const PINE_2 = '#1b5541';
const DISC_A = '#1f5c46';
const DISC_B = '#2a6e55';
const RED = '#d8343f';
const RED_D = '#a3202b';
const CREAM = '#fff5e8';
const INK = '#06201a';
const AMBER = '#f5b94c';

// Timeline (30 fps). Each WIPE is the middle of a stripe pass; the text under it changes there.
const WIPES = [140, 278, 428];
const FRAMES = 594; // 19.8 s
const BOT_IN = WIPES[2] + 50;

// Gift box. The cane fills only about half of its box, so the box is big; it stands centred on x = 470.
const GX = 470;
const GY = 1210;
const GS = 1060;

// The cane's own 180-frame cycle: 0–83 and 150–179 are the full diagonal pose (only the bow flutters), 84–150 it turns
// (narrow mid-turn). Here the turn plays at double speed exactly while a wipe passes (and once at 1.0 s as the first
// "something happens"); in between, the flutter runs a little slower so the next turn starts on time. A is the
// unwrapped animation time; the pose shown is A mod 180.
const TURN = 33; // video frames for the 66-frame turn
const KEYS: Array<[number, number]> = (() => {
  const starts = [30, ...WIPES.map((w) => w - 16)];
  const k: Array<[number, number]> = [[0, 54]];
  starts.forEach((s, i) => {
    k.push([s, 84 + 180 * i]);
    k.push([s + TURN, 150 + 180 * i]);
  });
  const last = k[k.length - 1];
  k.push([FRAMES, last[1] + 0.7 * (FRAMES - last[0])]);
  return k;
})();
const pose = (f: number) => {
  for (let i = 1; i < KEYS.length; i++) {
    const [f0, a0] = KEYS[i - 1];
    const [f1, a1] = KEYS[i];
    if (f <= f1) return Math.round(a0 + ((a1 - a0) * (f - f0)) / (f1 - f0)) % 180;
  }
  return 20;
};
const COVER_POSE = 20;

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([`400 10px "Bungee"`, `800 10px Manrope`]
      .map((font) => document.fonts.load(font, 'KUNIGA 750 SO‘M Candle belgisi 1,6% Profilingizda ↑ @ArendagaGiftBot o‘g‘ —')))
      .then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

/** Position of the stripe panel for a wipe centred on `at`: far left → covering → far right. */
const wipeOffset = (f: number, at: number) => {
  if (f < at - 14 || f > at + 14) return null;
  if (f < at - 2) return interpolate(f, [at - 14, at - 2], [-3000, 0], {...clamp, easing: Easing.out(Easing.cubic)});
  if (f <= at + 2) return 0;
  return interpolate(f, [at + 2, at + 14], [0, 3000], {...clamp, easing: Easing.in(Easing.cubic)});
};

/** A solid panel of diagonal candy stripes that sweeps across the whole frame. */
const StripeWipe: React.FC<{f: number}> = ({f}) => {
  const at = WIPES.find((w) => wipeOffset(f, w) !== null);
  if (at === undefined) return null;
  const d = wipeOffset(f, at) as number;
  return (
    <AbsoluteFill style={{overflow: 'hidden', pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: W / 2 - 1700, top: 960 - 1700, width: 3400, height: 3400,
        transform: `rotate(-28deg) translateX(${d}px)`, transformOrigin: '50% 50%',
        background: `repeating-linear-gradient(90deg, ${RED} 0px, ${RED} 120px, ${CREAM} 120px, ${CREAM} 200px, ${RED_D} 200px, ${RED_D} 214px, ${CREAM} 214px, ${CREAM} 240px)`,
        backgroundPosition: `${(f - at) * 14}px 0`,
        boxShadow: '0 0 80px rgba(6,32,26,.5)'}} />
    </AbsoluteFill>
  );
};

/** Evergreen night with slowly drifting tonal cane stripes, amber glitter, and the big tonal peppermint disc. */
const World: React.FC<{f: number}> = ({f}) => (
  <AbsoluteFill style={{background: `linear-gradient(180deg, ${PINE_0} 0%, ${PINE_1} 50%, ${PINE_2} 100%)`}}>
    {/* tonal diagonal stripes, drifting */}
    <AbsoluteFill style={{overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: -900, top: -900, width: W + 1800, height: 1920 + 1800, opacity: 0.22,
        transform: `rotate(28deg) translateX(${(f * 0.8) % 150}px)`,
        background: `repeating-linear-gradient(90deg, rgba(85,138,101,0) 0px, rgba(85,138,101,0) 90px, rgba(85,138,101,.55) 90px, rgba(85,138,101,.55) 150px)`}} />
    </AbsoluteFill>
    {/* glow behind the disc */}
    <AbsoluteFill style={{background: `radial-gradient(46% 28% at ${GX / 10.8}% ${GY / 19.2}%, rgba(245,185,76,.20) 0%, rgba(245,185,76,.06) 55%, rgba(245,185,76,0) 100%)`}} />
    {/* peppermint disc: twelve tonal wedges, a cream rim and a thin amber ring */}
    <svg width={W} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
      <g transform={`translate(${GX} ${GY}) rotate(${f * 0.35})`}>
        <circle r={392} fill={CREAM} opacity={0.9} />
        <circle r={378} fill={DISC_A} />
        {Array.from({length: 12}, (_, i) => {
          const a0 = (i * 30 * Math.PI) / 180;
          const a1 = ((i * 30 + 15) * Math.PI) / 180;
          // curved wedge, like the swirl of a peppermint
          const r = 378;
          return <path key={i} fill={DISC_B}
            d={`M0 0 Q ${Math.cos(a0 + 0.35) * r * 0.55} ${Math.sin(a0 + 0.35) * r * 0.55} ${Math.cos(a0) * r} ${Math.sin(a0) * r}
                A ${r} ${r} 0 0 1 ${Math.cos(a1) * r} ${Math.sin(a1) * r} Q ${Math.cos(a1 + 0.35) * r * 0.55} ${Math.sin(a1 + 0.35) * r * 0.55} 0 0 Z`} />;
        })}
        <circle r={346} fill="none" stroke={AMBER} strokeWidth={4} opacity={0.55} strokeDasharray="2 18" strokeLinecap="round" />
        <circle r={120} fill={PINE_1} opacity={0.35} />
      </g>
    </svg>
    {/* amber glitter specks */}
    {Array.from({length: 30}, (_, i) => {
      const x = random(`gx${i}`) * W;
      const y = ((random(`gy${i}`) * 1920 - f * (0.3 + random(`gv${i}`) * 0.6)) % 1920 + 1920) % 1920;
      const s = 3 + random(`gs${i}`) * 6;
      const tw = 0.25 + 0.55 * Math.max(0, Math.sin(f / 9 + i * 2.1));
      return <div key={i} style={{position: 'absolute', left: x, top: y, width: s, height: s, borderRadius: '50%',
        background: AMBER, opacity: tw, boxShadow: `0 0 ${s * 2}px ${AMBER}`}} />;
    })}
    {/* a candy-stripe ribbon along the bottom (decoration under the caption line) */}
    <div style={{position: 'absolute', left: -60, right: -60, top: 1690, height: 64, transform: 'rotate(-3deg)',
      background: `repeating-linear-gradient(120deg, ${RED} 0px, ${RED} 34px, ${CREAM} 34px, ${CREAM} 60px)`,
      backgroundPosition: `${-f * 1.2}px 0`, boxShadow: '0 10px 30px rgba(0,0,0,.35)'}} />
  </AbsoluteFill>
);

/** The cane, posed by its own animation. */
const Cane: React.FC<{data: GiftData; f: number; still?: number}> = ({data, f, still}) => {
  const bob = Math.sin(f / 22) * 10;
  return (
    <div style={{position: 'absolute', left: GX - GS / 2, top: GY - GS / 2 + bob, width: GS, height: GS,
      filter: 'drop-shadow(0 30px 30px rgba(4,20,14,.55))'}}>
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

/** Text enters with a short bounce from below once the stripes have passed (fully legible within 10 frames). */
const enter = (f: number, at: number) => {
  const t = interpolate(f, [at, at + 10], [0, 1], {...clamp, easing: Easing.out(Easing.back(1.6))});
  return {opacity: interpolate(f, [at, at + 5], [0, 1], clamp), transform: `translateY(${(1 - t) * 60}px)`};
};

const Chip: React.FC<{text: string; color?: string; ink?: string}> = ({text, color = RED, ink = CREAM}) => (
  <div style={{display: 'inline-flex', alignItems: 'center', gap: 14, padding: '12px 28px 12px 14px', borderRadius: 999,
    background: color, fontFamily: BODY, fontWeight: 800, fontSize: 38, letterSpacing: 1.2, color: ink, lineHeight: 1.1,
    whiteSpace: 'nowrap', boxShadow: '0 8px 22px rgba(4,20,14,.35)'}}>
    <span style={{width: 34, height: 34, borderRadius: '50%', flex: 'none',
      background: `repeating-linear-gradient(135deg, ${CREAM} 0 7px, ${RED_D} 7px 13px)`, border: `3px solid ${CREAM}`}} />
    {text}
  </div>
);

const Under: React.FC<{f: number; at: number; width: number}> = ({f, at, width}) => {
  const p = interpolate(f, [at, at + 14], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  return <div style={{height: 14, width: width * p, marginTop: 8, borderRadius: 7, background: AMBER}} />;
};

const Col: React.FC<{top: number; style?: React.CSSProperties; children: React.ReactNode}> = ({top, style, children}) => (
  <div style={{position: 'absolute', left: 70, top, ...style}}>{children}</div>
);

const big = (size: number, color: string): React.CSSProperties =>
  ({fontFamily: HEAD, fontSize: size, color, lineHeight: 1, whiteSpace: 'nowrap', textShadow: '0 6px 0 rgba(4,20,14,.45)'});

const Offer: React.FC<{f: number; at: number; chip: string}> = ({f, at, chip}) => (
  <div>
    <Chip text={chip} />
    <div style={{...big(76, CREAM), marginTop: 30}}>KUNIGA</div>
    <div style={{...big(150, AMBER), marginTop: 8}}>750 <span style={{color: CREAM}}>SO‘M</span></div>
    <Under f={f} at={at} width={560} />
  </div>
);

const Video: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  const f = useCurrentFrame();
  if (!gifts) return null;
  const [data] = gifts;
  const [w1, w2, w3] = WIPES;

  return (
    <AbsoluteFill style={{background: PINE_1, overflow: 'hidden'}}>
      <World f={f} />

      {f < w1 && <Col top={240}><Offer f={f} at={6} chip="TELEGRAM NFT SOVG‘A IJARASI" /></Col>}

      {f >= w1 && f < w2 && (
        <Col top={240} style={enter(f, w1 + 11)}>
          <Chip text="NIMASI NOYOB?" />
          <div style={{...big(88, CREAM), marginTop: 34}}>CANDLE</div>
          <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 60, color: CREAM, lineHeight: 1.1, marginTop: 10}}>belgisi — atigi</div>
          <div style={{...big(150, AMBER), marginTop: 6}}>1,6%</div>
        </Col>
      )}

      {f >= w2 && f < w3 && (
        <Col top={240} style={enter(f, w2 + 11)}>
          <Chip text="QAYERDA TURADI?" />
          <div style={{...big(84, CREAM), marginTop: 34}}>PROFILINGIZDA</div>
          <div style={{marginTop: 30, display: 'inline-block', padding: '14px 30px 16px', borderRadius: 999, background: AMBER,
            fontFamily: BODY, fontWeight: 800, fontSize: 60, color: INK, lineHeight: 1.05, whiteSpace: 'nowrap'}}>
            3 kundan 30 kungacha
          </div>
        </Col>
      )}

      {f >= w3 && <Col top={240} style={enter(f, w3 + 11)}><Offer f={f} at={w3 + 18} chip="NARXI?" /></Col>}
      {f >= BOT_IN && (
        <Col top={606} style={enter(f, BOT_IN)}>
          <div style={{display: 'inline-flex', alignItems: 'center', gap: 18, padding: '12px 34px 12px 12px', borderRadius: 999,
            background: CREAM, boxShadow: '0 10px 30px rgba(4,20,14,.45)'}}>
            <Img src={staticFile('logo.png')} style={{width: 76, height: 76, borderRadius: '50%', background: INK}} />
            <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 56, color: INK, lineHeight: 1}}>@ArendagaGiftBot</div>
          </div>
          <div style={{marginTop: 12, marginLeft: 20, fontFamily: BODY, fontWeight: 800, fontSize: 46, color: CREAM}}>↑ Havola profilda</div>
        </Col>
      )}

      <StripeWipe f={f} />
      {/* the cane stays in front of the stripes while it spins */}
      <Cane data={data} f={f} />

      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 12, FRAMES - 30, FRAMES], [0, 0.3, 0.3, 0], clamp)} />
      {WIPES.map((w, i) => (
        <Sequence key={w} from={w - 12}><Audio src={staticFile('audio/silk.wav')} volume={i === 1 ? 0.16 : 0.24} /></Sequence>
      ))}
      <Sequence from={BOT_IN}><Audio src={staticFile('audio/feltdrop.wav')} volume={0.18} /></Sequence>
    </AbsoluteFill>
  );
};

const Cover: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: PINE_1, overflow: 'hidden'}}>
      <World f={60} />
      <Col top={240}><Offer f={100} at={0} chip="TELEGRAM NFT SOVG‘A IJARASI" /></Col>
      <Cane data={data} f={0} still={COVER_POSE} />
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
