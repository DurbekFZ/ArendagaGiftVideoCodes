import '@fontsource/chakra-petch/700.css';
import {Lottie} from '@remotion/lottie';
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, Audio, Easing, Freeze, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, random,
  staticFile, useCurrentFrame,
} from 'remotion';
import {BODY, GiftData, W, clamp, useGifts} from '../kit';
import type {CustomVideo} from './registry';

// "KUNLAR CHIZG‘ICHI" — Whip Cupcake #40503 (Wasteland). The gift's own animation is a little story: the bunker on top
// bursts, the cup stands empty, cream swirls up and the bunker is rebuilt. Here that story is the scene change: every
// time the text changes, the cupcake plays it at double speed (the burst carries the old line away, the rising cream
// brings the new one), and between changes it rests in its full, front-facing pose. The rental term is shown as a big
// day ruler from 3 to 30 under the gift. Slate-teal world (the steel of the cup), apricot accent (the cream). Silent.
const ID = 'V20261202c';
const GIFT = 'whipcupcake-40503'; // Wasteland model 2.5%, Dark Green backdrop 1.2%, Rook symbol 0.5%; 750 so‘m a day
const HEAD = "'Chakra Petch', sans-serif";

// Palette. Gift: steel-blue cup, apricot cream, grey steel bunker, a small red car. Background family: slate teal (the
// cup's steel, darkened, a step toward the gift's own Dark Green backdrop); accent: apricot (the cream; complementary
// to the teal); neutral: warm cream and teal ink. No extra hue.
const SLATE_0 = '#14262a';
const SLATE_1 = '#1f3a3f';
const SLATE_2 = '#2c5155';
const APRICOT = '#f6a45c';
const APRICOT_L = '#ffd3a0';
const CREAM = '#fbf1e2';
const INK = '#0f201f';

// Timeline (30 fps).
const FRAMES = 588; // 19.6 s
const CYCLES = [30, 118, 256, 400]; // the cupcake plays its burst-and-rebuild here (75 frames each)
const CHANGES = [138, 276, 420]; // text changes when the cup is empty (cycle start + 20)
const BOT_IN = 466;
const CYCLE = 75;

// Gift box: the cupcake fills about half of its 512 px box, so the box is big; centred on x = 470.
const GX = 470;
const GY = 1062;
const GS = 1120;

// The cupcake's 180-frame cycle (1 Lottie frame = 1 video frame by default): ~160–179 and 0–10 the full pose facing
// the viewer, ~12–28 the bunker tilts open, ~30–50 it bursts, ~50–66 the cup is empty, 66–100 cream swirls up,
// 100–160 the bunker is rebuilt. A = unwrapped Lottie time. Each cycle plays 10 → 160 at double speed (the cup is empty
// 20 frames after it starts, exactly at a text change); between cycles it idles slowly through 160 → 190 (full pose).
const KEYS: Array<[number, number]> = (() => {
  const k: Array<[number, number]> = [[0, 170]];
  CYCLES.forEach((s, i) => {
    k.push([s, 190 + 180 * i]);
    k.push([s + CYCLE, 340 + 180 * i]);
  });
  k.push([FRAMES, 180 * CYCLES.length + 190]);
  return k;
})();
const pose = (f: number) => {
  for (let i = 1; i < KEYS.length; i++) {
    const [f0, a0] = KEYS[i - 1];
    const [f1, a1] = KEYS[i];
    if (f <= f1) return Math.round(a0 + ((a1 - a0) * (f - f0)) / (f1 - f0)) % 180;
  }
  return 0;
};
const COVER_POSE = 4;

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([`700 10px "Chakra Petch"`, `800 10px Manrope`]
      .map((font) => document.fonts.load(font, 'Kuniga 750 so‘m Rook belgisi 0,5% Profilingizda ↑ @ArendagaGiftBot o‘g‘ —')))
      .then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

/** Slate-teal world: fluted cup-liner pleats, an apricot glow behind the gift, drifting sprinkles, a frosting band. */
const World: React.FC<{f: number}> = ({f}) => (
  <AbsoluteFill style={{background: `linear-gradient(180deg, ${SLATE_0} 0%, ${SLATE_1} 48%, ${SLATE_2} 100%)`}}>
    <AbsoluteFill style={{opacity: 0.16,
      background: `repeating-linear-gradient(90deg, rgba(255,255,255,0) 0px, rgba(255,255,255,.0) 40px, rgba(255,255,255,.55) 62px, rgba(255,255,255,0) 84px, rgba(255,255,255,0) 108px)`,
      backgroundPosition: `${Math.sin(f / 60) * 20}px 0`,
      WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, #000 45%, #000 100%)'}} />
    <AbsoluteFill style={{background: `radial-gradient(40% 24% at ${GX / 10.8}% ${(GY + 30) / 19.2}%, rgba(246,164,92,.30) 0%, rgba(246,164,92,.08) 55%, rgba(246,164,92,0) 100%)`}} />
    {Array.from({length: 26}, (_, i) => {
      const x = random(`sx${i}`) * W;
      const y = ((random(`sy${i}`) * 1920 + f * (0.4 + random(`sv${i}`) * 0.7)) % 1920 + 1920) % 1920;
      const rot = random(`sr${i}`) * 180 + f * (random(`sw${i}`) - 0.5) * 2;
      const c = i % 3 === 0 ? CREAM : APRICOT;
      return <div key={i} style={{position: 'absolute', left: x, top: y, width: 26, height: 9, borderRadius: 5,
        background: c, opacity: 0.22 + random(`so${i}`) * 0.2, transform: `rotate(${rot}deg)`}} />;
    })}
    {/* frosting band along the bottom (decoration under the caption line) */}
    <svg width={W} height={300} style={{position: 'absolute', left: 0, top: 1690}}>
      <path fill={APRICOT} opacity={0.9}
        d={`M0 70 ${Array.from({length: 13}, (_, i) => {
          const x0 = i * 90;
          const lift = Math.sin(f / 18 + i) * 6;
          return `Q ${x0 + 45} ${10 + lift} ${x0 + 90} 70`;
        }).join(' ')} L ${W + 90} 300 L 0 300 Z`} transform={`translate(${-((f * 0.6) % 90)} 0)`} />
      <path fill={CREAM}
        d={`M0 110 ${Array.from({length: 13}, (_, i) => {
          const x0 = i * 90;
          return `Q ${x0 + 45} ${60 + Math.cos(f / 20 + i) * 5} ${x0 + 90} 110`;
        }).join(' ')} L ${W + 90} 300 L 0 300 Z`} transform={`translate(${-45 + ((f * 0.4) % 90)} 0)`} />
    </svg>
  </AbsoluteFill>
);

/** A soft cream ring that opens behind the gift when the bunker bursts. */
const Burst: React.FC<{f: number}> = ({f}) => (
  <>
    {CYCLES.map((s) => {
      const p = interpolate(f, [s + 8, s + 30], [0, 1], clamp);
      if (p <= 0 || p >= 1) return null;
      const r = 120 + p * 420;
      return <div key={s} style={{position: 'absolute', left: GX - r, top: GY - 40 - r, width: r * 2, height: r * 2,
        borderRadius: '50%', border: `${10 * (1 - p) + 2}px solid ${APRICOT_L}`, opacity: 0.5 * (1 - p)}} />;
    })}
  </>
);

const Cupcake: React.FC<{data: GiftData; f: number; still?: number}> = ({data, f, still}) => {
  const bob = Math.sin(f / 24) * 8;
  return (
    <div style={{position: 'absolute', left: GX - GS / 2, top: GY - GS / 2 + bob, width: GS, height: GS,
      filter: 'drop-shadow(0 34px 34px rgba(5,18,18,.55))'}}>
      {still === undefined ? (
        <Freeze frame={pose(f)}>
          <Lottie animationData={data.gift} style={{width: GS, height: GS}} />
        </Freeze>
      ) : (
        <Lottie animationData={{...data.gift, ip: still}} style={{width: GS, height: GS}} />
      )}
    </div>
  );
};

/** Text rises into place like piped cream (legible within 9 frames) and slides away left when the bunker bursts. */
const Block: React.FC<{f: number; from: number; to?: number; top: number; children: React.ReactNode}> =
  ({f, from, to, top, children}) => {
    if (f < from || (to !== undefined && f >= to)) return null;
    // the opening block is already in place on frame one
    const t = from === 0 ? 1 : interpolate(f, [from, from + 9], [0, 1], {...clamp, easing: Easing.out(Easing.back(1.4))});
    const fade = from === 0 ? 1 : interpolate(f, [from, from + 4], [0, 1], clamp);
    const out = to === undefined ? 0 : interpolate(f, [to - 12, to - 4], [0, 1], {...clamp, easing: Easing.in(Easing.cubic)});
    return (
      <div style={{position: 'absolute', left: 70, top, opacity: fade * (1 - out),
        transform: `translate(${-out * 160}px, ${(1 - t) * 70}px)`}}>
        {children}
      </div>
    );
  };

const Chip: React.FC<{text: string}> = ({text}) => (
  <div style={{display: 'inline-block', padding: '12px 28px', borderRadius: 999, background: APRICOT, fontFamily: BODY,
    fontWeight: 800, fontSize: 38, letterSpacing: 1.2, color: INK, lineHeight: 1.1, whiteSpace: 'nowrap',
    boxShadow: '0 8px 22px rgba(5,18,18,.35)'}}>{text}</div>
);

const head = (size: number, color: string): React.CSSProperties =>
  ({fontFamily: HEAD, fontWeight: 700, fontSize: size, color, lineHeight: 1, whiteSpace: 'nowrap',
    textShadow: '0 6px 0 rgba(5,18,18,.4)'});

/** Piped-cream underline: a wavy apricot stroke that draws itself. */
const Swirl: React.FC<{f: number; at: number; width: number}> = ({f, at, width}) => {
  const p = interpolate(f, [at, at + 16], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const n = Math.round(width / 60);
  const d = `M6 18 ${Array.from({length: n}, (_, i) => `q 15 ${i % 2 ? 14 : -14} 30 0 t 30 0`).join(' ')}`;
  return (
    <svg width={width + 12} height={36} style={{display: 'block', marginTop: 10}}>
      <path d={d} fill="none" stroke={APRICOT} strokeWidth={10} strokeLinecap="round" pathLength={1}
        strokeDasharray={1} strokeDashoffset={1 - p} />
    </svg>
  );
};

const Price: React.FC<{f: number; at: number; chip: string}> = ({f, at, chip}) => (
  <div>
    <Chip text={chip} />
    <div style={{...head(92, CREAM), marginTop: 30}}>Kuniga</div>
    <div style={{...head(186, APRICOT), marginTop: 4}}>750 <span style={{color: CREAM, fontSize: 150}}>so‘m</span></div>
    <Swirl f={f} at={at} width={600} />
  </div>
);

/** The rental term as a ruler of days, 3 to 30; the apricot range fills from 3 to 30. */
const Ruler: React.FC<{f: number; at: number; to: number}> = ({f, at, to}) => {
  if (f < at || f >= to) return null;
  const inT = interpolate(f, [at, at + 10], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const outT = interpolate(f, [to - 12, to - 4], [0, 1], {...clamp, easing: Easing.in(Easing.cubic)});
  const p = interpolate(f, [at + 12, at + 52], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
  const X0 = 110;
  const X1 = 830;
  const x = (day: number) => X0 + ((day - 3) / 27) * (X1 - X0);
  const knob = X0 + p * (X1 - X0);
  return (
    <div style={{position: 'absolute', left: 0, top: 1404, width: W, height: 140, opacity: inT * (1 - outT),
      transform: `translateY(${(1 - inT) * 40 + outT * 30}px)`}}>
      <svg width={W} height={140} style={{position: 'absolute', left: 0, top: 0}}>
        <rect x={X0 - 40} y={34} width={X1 - X0 + 80} height={30} rx={15} fill={CREAM} />
        <rect x={X0} y={40} width={knob - X0} height={18} rx={9} fill={APRICOT} />
        {Array.from({length: 28}, (_, i) => {
          const d = i + 3;
          const major = d === 3 || d === 30 || d % 5 === 0;
          return <rect key={d} x={x(d) - 2} y={major ? 4 : 14} width={4} height={major ? 24 : 14} rx={2}
            fill={CREAM} opacity={major ? 0.95 : 0.6} />;
        })}
        <circle cx={knob} cy={49} r={30} fill={APRICOT} stroke={INK} strokeWidth={7} />
      </svg>
      <div style={{position: 'absolute', left: X0 - 40, top: 80, fontFamily: BODY, fontWeight: 800, fontSize: 50, color: CREAM}}>3 kun</div>
      <div style={{position: 'absolute', left: X1 - 180, top: 80, width: 220, textAlign: 'right', fontFamily: BODY,
        fontWeight: 800, fontSize: 50, color: CREAM}}>30 kun</div>
    </div>
  );
};

const Video: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  const f = useCurrentFrame();
  if (!gifts) return null;
  const [data] = gifts;
  const [c1, c2, c3] = CHANGES;

  return (
    <AbsoluteFill style={{background: SLATE_1, overflow: 'hidden'}}>
      <World f={f} />
      <Burst f={f} />

      <Block f={f} from={0} to={c1} top={240}><Price f={f} at={4} chip="TELEGRAM NFT SOVG‘A IJARASI" /></Block>

      <Block f={f} from={c1} to={c2} top={240}>
        <Chip text="WHIP CUPCAKE" />
        <div style={{...head(104, CREAM), marginTop: 34}}>Rook belgisi</div>
        <div style={{display: 'flex', alignItems: 'baseline', gap: 24, marginTop: 6}}>
          <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 64, color: CREAM}}>atigi</div>
          <div style={head(176, APRICOT)}>0,5%</div>
        </div>
      </Block>

      <Block f={f} from={c2} to={c3} top={240}>
        <div style={{...head(104, CREAM), marginTop: 20}}>Profilingizda</div>
        <div style={{...head(104, APRICOT), marginTop: 8}}>turadi</div>
        <Swirl f={f} at={c2 + 8} width={420} />
      </Block>
      <Ruler f={f} at={c2} to={c3} />

      <Block f={f} from={c3} top={240}><Price f={f} at={c3 + 8} chip="NARXI" /></Block>

      <Cupcake data={data} f={f} />
      {f >= BOT_IN && (
        <Block f={f} from={BOT_IN} top={1372}>
          <div style={{display: 'inline-flex', alignItems: 'center', gap: 18, padding: '12px 34px 12px 12px', borderRadius: 999,
            background: CREAM, boxShadow: '0 10px 30px rgba(5,18,18,.45)'}}>
            <Img src={staticFile('logo.png')} style={{width: 76, height: 76, borderRadius: '50%', background: INK}} />
            <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 56, color: INK, lineHeight: 1}}>@ArendagaGiftBot</div>
          </div>
          <div style={{marginTop: 6, marginLeft: 20, fontFamily: BODY, fontWeight: 800, fontSize: 42, color: CREAM}}>↑ Havola profilda</div>
        </Block>
      )}

      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 12, FRAMES - 30, FRAMES], [0, 0.3, 0.3, 0], clamp)} />
      {CYCLES.map((s, i) => (
        <Sequence key={s} from={s + 8}><Audio src={staticFile('audio/poof.wav')} volume={i === 0 ? 0.3 : 0.2} /></Sequence>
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
    <AbsoluteFill style={{background: SLATE_1, overflow: 'hidden'}}>
      <World f={40} />
      <Block f={100} from={0} top={240}><Price f={100} at={0} chip="TELEGRAM NFT SOVG‘A IJARASI" /></Block>
      <Cupcake data={data} f={0} still={COVER_POSE} />
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
