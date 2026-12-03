// This package's exports map adds `.css` itself and ships no type declarations.
// @ts-ignore
import '@fontsource/big-shoulders-stencil-display/900';
import {Lottie} from '@remotion/lottie';
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, Audio, Easing, Freeze, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, random,
  staticFile, useCurrentFrame,
} from 'remotion';
import {BODY, GiftData, W, clamp, useGifts} from '../kit';
import type {CustomVideo} from './registry';

// "KARNAY" — Jack-in-the-Box #71197 (Let’s Rock). The gift is a speaker box whose own animation changes state: the hand
// drops in, the lid slams shut, the box sits closed while notes fly, then the lid flies open and the hand springs out.
// Here that is the beat of the video: every line of text is pressed back into the box when the lid shuts and the next
// one springs out with the hand, and each pop sends sound rings out of the speaker cone. A plum stage (analogous to the
// magenta lid) with a persimmon accent (the gift's own Persimmon backdrop), stencil type like a road case, a quiet
// equaliser along the bottom. New reason to act on screen: "30 kunga olsangiz −7% chegirma" (true, from the feed). Silent.
const ID = 'V20261203a';
const GIFT = 'jackinthebox-71197'; // Let’s Rock model 1.5%, Persimmon backdrop 1%, Spider Web symbol 0.3%; 750 so‘m a day
const HEAD = "'Big Shoulders Stencil Display', sans-serif";

// Palette. Gift: magenta-pink lid, steel-grey speaker box, red lightning, a gold plug, black glove with gold fingers.
// Background family: deep plum (analogous to the lid, dark enough for the grey box to stand out); accent: persimmon
// (the gift's own backdrop, warm against the cool plum); neutral: warm cream and plum ink. No extra hue.
const PLUM_0 = '#1a0a1c';
const PLUM_1 = '#2e1030';
const PLUM_2 = '#45173f';
const PERSIMMON = '#ff9150';
const PERSIMMON_L = '#ffc396';
const CREAM = '#fff1e4';
const INK = '#160716';

// Timeline (30 fps). POPS: the hand springs out and the new text with it.
const FRAMES = 597; // 19.9 s
const POPS = [132, 258, 360, 462];
const FIRST_POP = 10;
const BOT_IN = 494;

// Gift box: the visible box and hand fill about 60% of the 512 px box. Centred on x = 470.
const GX = 470;
const GY = 1175;
const GS = 1100;
// The speaker cone sits at about (0.63, 0.65) of the gift box in the resting poses.
const CONE_X = GX - GS / 2 + 0.63 * GS;
const CONE_Y = GY - GS / 2 + 0.65 * GS;

// The box's 180-frame cycle: 0–24 hand out (box turned, narrow — never hold), 26–35 hand drops and the lid closes,
// 36–84 closed with notes, 86 lid opens, 92 hand springs out, 96–179 hand out swaying (104–176 face the viewer).
// Keys map video frame → unwrapped Lottie time; each pop: 176 → 35 (shut) → 84 → 92 (pop) → 104, then rest 104 → 176.
const KEYS: Array<[number, number]> = (() => {
  const k: Array<[number, number]> = [[0, 70], [4, 84], [FIRST_POP, 92], [FIRST_POP + 8, 104]];
  POPS.forEach((p, i) => {
    const base = 180 * (i + 1);
    k.push([p - 24, base - 4], [p - 14, base + 35], [p - 6, base + 84], [p, base + 92], [p + 8, base + 104]);
  });
  const last = POPS[POPS.length - 1] + 8;
  const base = 180 * POPS.length;
  k.push([last + 72, base + 176], [FRAMES, base + 176 - (FRAMES - last - 72)]);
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
const COVER_POSE = 112;
const ALL_POPS = [FIRST_POP, ...POPS];

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([`900 10px "Big Shoulders Stencil Display"`, `800 10px Manrope`]
      .map((font) => document.fonts.load(font, 'Kuniga 750 so‘m Let’s Rock 1,5% Profilingizda −7% ↑ @ArendagaGiftBot o‘g‘')))
      .then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

/** Plum stage: a persimmon glow behind the box, a soft spotlight, faint dust, an equaliser along the bottom. */
const World: React.FC<{f: number}> = ({f}) => {
  const kick = ALL_POPS.reduce((m, p) => Math.max(m, interpolate(f, [p, p + 4, p + 26], [0, 1, 0], clamp)), 0);
  return (
    <AbsoluteFill style={{background: `linear-gradient(180deg, ${PLUM_0} 0%, ${PLUM_1} 50%, ${PLUM_2} 100%)`}}>
      {/* spotlight cone from above onto the box */}
      <AbsoluteFill style={{opacity: 0.22 + kick * 0.1,
        background: `conic-gradient(from 170deg at ${GX / 10.8}% -4%, rgba(255,195,150,0) 0deg, rgba(255,195,150,.5) 10deg, rgba(255,195,150,0) 20deg)`,
        WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, #000 35%, #000 70%, transparent 90%)'}} />
      <AbsoluteFill style={{background: `radial-gradient(42% 24% at ${GX / 10.8}% ${(GY + 60) / 19.2}%, rgba(255,145,80,${0.34 + kick * 0.12}) 0%, rgba(255,145,80,.08) 58%, rgba(255,145,80,0) 100%)`}} />
      {Array.from({length: 34}, (_, i) => {
        const x = random(`dx${i}`) * W;
        const y = ((random(`dy${i}`) * 1920 - f * (0.3 + random(`dv${i}`) * 0.5)) % 1920 + 1920) % 1920;
        const s = 3 + random(`ds${i}`) * 5;
        return <div key={i} style={{position: 'absolute', left: x, top: y, width: s, height: s, borderRadius: '50%',
          background: i % 4 === 0 ? PERSIMMON_L : CREAM, opacity: 0.12 + random(`do${i}`) * 0.18}} />;
      })}
      {/* equaliser: decoration in the bottom band only */}
      <svg width={W} height={340} style={{position: 'absolute', left: 0, top: 1580}}>
        {Array.from({length: 18}, (_, i) => {
          const x = 14 + i * 60;
          const wave = 0.5 + 0.5 * Math.sin(f / (9 + (i % 5)) + i * 1.7) * Math.cos(f / 23 + i * 0.6);
          const h = 50 + wave * 120 + kick * (60 + random(`eq${i}`) * 80);
          const cells = Math.max(1, Math.round(h / 24));
          return (
            <g key={i}>
              {Array.from({length: cells}, (_, c) => (
                <rect key={c} x={x} y={340 - (c + 1) * 24} width={44} height={18} rx={4}
                  fill={c === cells - 1 ? PERSIMMON : CREAM} opacity={c === cells - 1 ? 0.85 : 0.14 + c * 0.015} />
              ))}
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

/** Sound rings out of the speaker cone at every pop (and faint idle pulses between them). */
const Rings: React.FC<{f: number}> = ({f}) => (
  <>
    {ALL_POPS.flatMap((p) => [0, 6, 12].map((d) => {
      const q = interpolate(f, [p + d, p + d + 34], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
      if (q <= 0 || q >= 1) return null;
      const r = 60 + q * 560;
      return <div key={`${p}-${d}`} style={{position: 'absolute', left: CONE_X - r, top: CONE_Y - r, width: r * 2, height: r * 2,
        borderRadius: '50%', border: `${10 * (1 - q) + 2}px solid ${PERSIMMON_L}`, opacity: 0.55 * (1 - q)}} />;
    }))}
    {Array.from({length: 22}, (_, i) => {
      const q = ((f - i * 27) % 54) / 54;
      if (f < i * 27 || q < 0) return null;
      const r = 80 + q * 300;
      return <div key={`idle${i}`} style={{position: 'absolute', left: CONE_X - r, top: CONE_Y - r, width: r * 2, height: r * 2,
        borderRadius: '50%', border: `3px solid ${CREAM}`, opacity: 0.12 * (1 - q)}} />;
    })}
  </>
);

const Box: React.FC<{data: GiftData; f: number; still?: number}> = ({data, f, still}) => {
  // a small jolt when the lid flies open, otherwise a slow bob
  const jolt = ALL_POPS.reduce((m, p) => m + interpolate(f, [p - 1, p + 2, p + 10], [0, -22, 0], clamp), 0);
  const bob = Math.sin(f / 26) * 6;
  return (
    <div style={{position: 'absolute', left: GX - GS / 2, top: GY - GS / 2 + bob + jolt, width: GS, height: GS,
      filter: 'drop-shadow(0 36px 32px rgba(10,2,12,.6))'}}>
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

/**
 * A text block that springs up out of the box (stretched, then settling, legible within 8 frames) and is pressed
 * back down when the lid shuts (8 frames before the next pop).
 */
const Block: React.FC<{f: number; from: number; to?: number; top: number; children: React.ReactNode}> =
  ({f, from, to, top, children}) => {
    if (f < from || (to !== undefined && f >= to - 6)) return null;
    const t = from === 0 ? 1 : interpolate(f, [from, from + 8], [0, 1], {...clamp, easing: Easing.out(Easing.back(2.2))});
    const fade = from === 0 ? 1 : interpolate(f, [from, from + 3], [0, 1], clamp);
    const out = to === undefined ? 0 : interpolate(f, [to - 16, to - 7], [0, 1], {...clamp, easing: Easing.in(Easing.cubic)});
    const sy = (0.55 + 0.45 * t) * (1 - out * 0.7);
    return (
      <div style={{position: 'absolute', left: 70, top, opacity: fade * (1 - out), transformOrigin: '0% 100%',
        transform: `translateY(${(1 - t) * 90 + out * 120}px) scale(${1 + (1 - t) * -0.08}, ${sy})`}}>
        {children}
      </div>
    );
  };

const Chip: React.FC<{text: string; dark?: boolean}> = ({text, dark}) => (
  <div style={{display: 'inline-block', padding: '12px 28px', borderRadius: 14, background: dark ? CREAM : PERSIMMON,
    fontFamily: BODY, fontWeight: 800, fontSize: 38, letterSpacing: 1.4, color: INK, lineHeight: 1.1, whiteSpace: 'nowrap',
    boxShadow: '0 8px 22px rgba(10,2,12,.4)'}}>{text}</div>
);

const head = (size: number, color: string): React.CSSProperties =>
  ({fontFamily: HEAD, fontWeight: 900, fontSize: size, color, lineHeight: 0.92, whiteSpace: 'nowrap', letterSpacing: 1,
    textShadow: '0 7px 0 rgba(10,2,12,.45)'});

const Opening: React.FC = () => (
  <div>
    <Chip text="TELEGRAM NFT SOVG‘A IJARASI" />
    <div style={{...head(120, CREAM), marginTop: 30}}>Kuniga</div>
    <div style={{...head(250, PERSIMMON), marginTop: 2}}>750 <span style={{color: CREAM}}>so‘m</span></div>
  </div>
);

const Video: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  const f = useCurrentFrame();
  if (!gifts) return null;
  const [data] = gifts;
  const [c1, c2, c3, c4] = POPS;

  return (
    <AbsoluteFill style={{background: PLUM_1, overflow: 'hidden'}}>
      <World f={f} />
      <Rings f={f} />

      <Block f={f} from={0} to={c1} top={240}><Opening /></Block>

      <Block f={f} from={c1} to={c2} top={240}>
        <Chip text="JACK-IN-THE-BOX" dark />
        <div style={{...head(130, CREAM), marginTop: 30}}>Let’s Rock modeli</div>
        <div style={{display: 'flex', alignItems: 'baseline', gap: 24, marginTop: 6}}>
          <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 66, color: CREAM}}>atigi</div>
          <div style={head(230, PERSIMMON)}>1,5%</div>
        </div>
      </Block>

      <Block f={f} from={c2} to={c3} top={250}>
        <div style={head(150, CREAM)}>Profilingizda</div>
        <div style={{...head(150, PERSIMMON), marginTop: 6}}>3–30 kun</div>
      </Block>

      <Block f={f} from={c3} to={c4} top={240}>
        <div style={head(130, CREAM)}>30 kunga olsangiz</div>
        <div style={{display: 'flex', alignItems: 'baseline', gap: 26, marginTop: 6}}>
          <div style={head(250, PERSIMMON)}>−7%</div>
          <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 66, color: CREAM}}>chegirma</div>
        </div>
      </Block>

      <Block f={f} from={c4} top={240}>
        <Chip text="NARXI" />
        <div style={{...head(104, CREAM), marginTop: 24}}>Kuniga</div>
        <div style={{...head(200, PERSIMMON), marginTop: 2}}>750 <span style={{color: CREAM}}>so‘m</span></div>
      </Block>

      <Box data={data} f={f} />

      {f >= BOT_IN && (
        <Block f={f} from={BOT_IN} top={612}>
          <div style={{display: 'inline-flex', alignItems: 'center', gap: 18, padding: '12px 34px 12px 12px', borderRadius: 999,
            background: CREAM, boxShadow: '0 10px 30px rgba(10,2,12,.5)'}}>
            <Img src={staticFile('logo.png')} style={{width: 76, height: 76, borderRadius: '50%', background: INK}} />
            <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 56, color: INK, lineHeight: 1}}>@ArendagaGiftBot</div>
          </div>
          <div style={{marginTop: 8, marginLeft: 20, fontFamily: BODY, fontWeight: 800, fontSize: 42, color: CREAM}}>↑ Havola profilda</div>
        </Block>
      )}

      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 12, FRAMES - 30, FRAMES], [0, 0.3, 0.3, 0], clamp)} />
      {ALL_POPS.map((p, i) => (
        <Sequence key={p} from={p - 6}><Audio src={staticFile('audio/springbox.wav')} volume={i === 0 ? 0.26 : 0.16} /></Sequence>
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
    <AbsoluteFill style={{background: PLUM_1, overflow: 'hidden'}}>
      <World f={60} />
      <Block f={100} from={0} top={240}><Opening /></Block>
      <Box data={data} f={60} still={COVER_POSE} />
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
