import '@fontsource/caveat/700.css';
import {Lottie} from '@remotion/lottie';
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {
  AbsoluteFill, Audio, Easing, Freeze, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, random,
  staticFile, useCurrentFrame,
} from 'remotion';
import {BODY, GiftData, clamp, useGifts} from '../kit';
import type {CustomVideo, VoiceLine} from './registry';

// "NEON" — Vice Cream #405489 (Circus model). A night-time wall of dark chocolate brick with one pink neon sign above
// the gift. The sign says the offer in plain words from frame one; every time the ice cream bursts in its own animation,
// the sign switches to the next line and a calm male voice reads it. Voiced (Sardor) after weeks of silent gift videos;
// neon at night is a visual world the page has not used; script neon type (Caveat) with plain Manrope numbers.
const ID = 'V20261205a';
const GIFT = 'vicecream-405489'; // Circus model 3%, Marine Blue backdrop 1.5%, Police Hat symbol 0.4%; 750 so‘m a day
const SCRIPT = "'Caveat', cursive";

// Palette. Gift: strawberry-pink swirl, chocolate drizzle, red-orange and white striped cup. Background family: the
// gift's own chocolate, darkened to a night wall; accent: strawberry neon pink (the swirl, pushed to light); neutral:
// warm cream (the cup's white). No extra hue: the cup's red stays inside the gift.
const WALL_0 = '#2b1813';
const WALL_1 = '#1d100c';
const MORTAR = '#140a07';
const LEDGE = '#3b2219';
const PINK = '#ff4f9e';
const PINK_HOT = '#ff2f86';
const CORE = '#fff0f6';
const CREAM = '#fbe9d8';

// Timeline (30 fps). CHANGES: the sign switches to the next line on each burst of the ice cream.
const FRAMES = 585; // 19.5 s
const CHANGES = [138, 264, 390];
const VOICE_AT = [3, 146, 272, 400];
const BOT_IN = 428;
const LINK_IN = 462;

// Gift box: the cup and swirl fill about 30–68% of the 512 px box wide and 22–79% high. Centred left of the buttons.
const GX = 470;
const GY = 1175;
const GS = 1250;

// The gift's 180-frame cycle (60 fps Lottie): 152–179 and 0–12 whole, facing the viewer; 18–30 it tilts; 36–66 the swirl
// bursts out of the cup; 72–138 it grows back; 140–150 the spoon returns. Keys map video frame → unwrapped Lottie frame
// (always increasing); held poses stay inside 150–192 (= 150…179, 0…12).
const KEYS: Array<[number, number]> = [
  [0, 0], [10, 6], [18, 30], [30, 66], [84, 150], [124, 192],
  [132, 210], [144, 246], [198, 330], [250, 372],
  [258, 390], [270, 426], [324, 510], [376, 552],
  [384, 570], [396, 606], [450, 690], [FRAMES, 732],
];
const pose = (f: number) => {
  for (let i = 1; i < KEYS.length; i++) {
    const [f0, a0] = KEYS[i - 1];
    const [f1, a1] = KEYS[i];
    if (f <= f1) return Math.round(a0 + ((a1 - a0) * (f - f0)) / (f1 - f0)) % 180;
  }
  return 12;
};

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([`700 10px Caveat`, `800 10px Manrope`]
      .map((font) => document.fonts.load(font, 'Kuniga 750 so‘m Police Hat 0,4% ↑ @ArendagaGiftBot o‘g‘ — 3 30 SOVG‘A')))
      .then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

/** Night wall of chocolate brick, a pink spill of light from the sign, a ledge the cup stands on. */
const Wall: React.FC<{f: number; glow: number}> = ({f, glow}) => {
  const breathe = 0.85 + Math.sin(f / 23) * 0.08;
  return (
    <AbsoluteFill style={{background: `linear-gradient(180deg, ${WALL_0} 0%, ${WALL_1} 100%)`}}>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: 0.55}}>
        <defs>
          <pattern id="brick" width={240} height={120} patternUnits="userSpaceOnUse">
            <rect width={240} height={120} fill="none" />
            <path d="M0 0 H240 M0 60 H240 M120 0 V60 M0 60 V120 M240 60 V120" stroke={MORTAR} strokeWidth={7} />
          </pattern>
        </defs>
        <rect width={1080} height={1920} fill="url(#brick)" />
      </svg>
      {/* Pink light thrown on the wall by the sign, and a softer glow behind the gift. */}
      <AbsoluteFill style={{background: `radial-gradient(70% 26% at 50% 27%, rgba(255,79,158,${0.34 * glow * breathe}) 0%, rgba(255,79,158,0) 100%)`}} />
      <AbsoluteFill style={{background: `radial-gradient(38% 20% at ${GX / 10.8}% 64%, rgba(255,150,190,${0.22 * breathe}) 0%, rgba(255,150,190,0) 100%)`}} />
      {/* Ledge. */}
      <div style={{position: 'absolute', left: 0, right: 0, top: 1500, height: 420,
        background: `linear-gradient(180deg, #5a3426 0px, ${LEDGE} 10px, #24130e 140px, #140a07 420px)`}} />
      <div style={{position: 'absolute', left: GX - 330, top: 1486, width: 660, height: 60,
        background: `radial-gradient(closest-side, rgba(255,79,158,${0.35 * breathe}), rgba(255,79,158,0))`}} />
      {/* Vignette. */}
      <AbsoluteFill style={{background: 'radial-gradient(85% 70% at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,.55) 100%)'}} />
    </AbsoluteFill>
  );
};

/** Slow pink and cream specks of light drifting low on the wall, away from the sign. */
const Specks: React.FC<{f: number}> = ({f}) => (
  <>
    {Array.from({length: 16}, (_, i) => {
      const x = random(`x${i}`) * 1080;
      const y = 1960 - ((f * (0.6 + random(`v${i}`) * 0.8) + random(`y${i}`) * 1100) % 1100);
      const s = 8 + random(`s${i}`) * 18;
      return <div key={i} style={{position: 'absolute', left: x, top: y, width: s, height: s, borderRadius: '50%',
        background: i % 3 ? PINK : CREAM, opacity: 0.12 + random(`o${i}`) * 0.12, filter: 'blur(3px)'}} />;
    })}
  </>
);

/** The gift. Every frame is seeked twice (first to a neighbouring frame) — lottie-web sometimes keeps a stale state after one seek. */
const Cup: React.FC<{data: GiftData; f: number; still?: number}> = ({data, f, still}) => {
  const anim = useRef<{goToAndStop: (v: number, isFrame: boolean) => void} | null>(null);
  const target = still === undefined ? pose(f) : still;
  useLayoutEffect(() => {
    if (!anim.current) return;
    anim.current.goToAndStop(target === 0 ? 1 : target - 1, true);
    anim.current.goToAndStop(target, true);
  });
  return (
    <div style={{position: 'absolute', left: GX - GS / 2, top: GY - GS / 2, width: GS, height: GS,
      filter: 'drop-shadow(0 24px 40px rgba(0,0,0,.5))'}}>
      <Freeze frame={target}>
        <Lottie animationData={data.gift} renderer="canvas" style={{width: GS, height: GS}}
          onAnimationLoaded={(a) => {
            anim.current = a;
            a.goToAndStop(target === 0 ? 1 : target - 1, true);
            a.goToAndStop(target, true);
          }} />
      </Freeze>
    </div>
  );
};

// Neon type: a near-white core with layered pink glow. `power` (0–1) only adds glow; the letters are fully drawn at once.
const neon = (size: number, power = 1, family = SCRIPT, weight = 700): React.CSSProperties => ({
  fontFamily: family, fontWeight: weight, fontSize: size, lineHeight: 1, color: CORE, whiteSpace: 'nowrap',
  textShadow: [`0 0 4px ${PINK}`, `0 0 ${10 + 10 * power}px ${PINK}`, `0 0 ${24 + 26 * power}px ${PINK_HOT}`,
    `0 0 ${50 + 50 * power}px rgba(255,47,134,${0.35 + 0.35 * power})`].join(', '),
});
const plain = (size: number, color = CREAM): React.CSSProperties => ({
  fontFamily: BODY, fontWeight: 800, fontSize: size, lineHeight: 1, color, whiteSpace: 'nowrap',
  textShadow: '0 4px 18px rgba(0,0,0,.6)',
});
const Label: React.FC<{text: string}> = ({text}) => (
  <div style={{...plain(40), letterSpacing: 5}}>{text}</div>
);

const Price: React.FC<{power: number; big: number}> = ({power, big}) => (
  <div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 26}}>
    <div style={neon(big, power, BODY, 800)}>750</div>
    <div style={neon(Math.round(big * 0.52), power, BODY, 800)}>so‘m</div>
  </div>
);

/** The sign's lines, one set per section. All centred on the frame (upper half, clear of the button column). */
const Sign: React.FC<{i: number; power: number; f: number; cover?: boolean}> = ({i, power, f, cover}) => {
  const col: React.CSSProperties = {position: 'absolute', left: 60, right: 60, top: 270, display: 'flex',
    flexDirection: 'column', alignItems: 'center'};
  if (i === 0) return (
    <div style={col}>
      <Label text="TELEGRAM NFT SOVG‘A IJARASI" />
      <div style={{...neon(cover ? 150 : 140, power), marginTop: 34}}>Kuniga</div>
      <div style={{marginTop: 6}}><Price power={power} big={cover ? 250 : 236} /></div>
    </div>
  );
  if (i === 1) return (
    <div style={col}>
      <Label text="VICE CREAM" />
      <div style={{...neon(140, power), marginTop: 34}}>Police Hat belgisi</div>
      <div style={{...neon(236, power, BODY, 800), marginTop: 20}}>0,4%</div>
    </div>
  );
  if (i === 2) return (
    <div style={col}>
      <Label text="IJARA MUDDATI" />
      <div style={{...neon(118, power), marginTop: 40}}>Profilingizda turadi</div>
      <div style={{...neon(196, power, BODY, 800), marginTop: 30}}>3–30 kun</div>
    </div>
  );
  const bot = interpolate(f, [BOT_IN, BOT_IN + 8], [0, 1], {...clamp, easing: Easing.out(Easing.back(1.6))});
  const link = interpolate(f, [LINK_IN, LINK_IN + 8], [0, 1], clamp);
  const nudge = Math.sin((f - LINK_IN) / 6) * 6 * link;
  return (
    <div style={{...col, top: 244}}>
      <div style={neon(120, power)}>Kuniga</div>
      <div style={{marginTop: 0}}><Price power={power} big={190} /></div>
      <div style={{marginTop: 30, opacity: Math.min(1, bot * 1.4), transform: `scale(${0.8 + 0.2 * bot})`}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 18, padding: '8px 34px 8px 8px', borderRadius: 999,
          border: `5px solid ${CORE}`, boxShadow: `0 0 14px ${PINK}, 0 0 40px ${PINK_HOT}, inset 0 0 14px ${PINK}`,
          background: 'rgba(29,16,12,.75)'}}>
          <Img src={staticFile('logo.png')} style={{width: 84, height: 84, borderRadius: '50%'}} />
          <div style={{...plain(60, CORE), textShadow: `0 0 10px ${PINK}`}}>@ArendagaGiftBot</div>
        </div>
      </div>
      <div style={{...plain(50), marginTop: 18, opacity: link, transform: `translateY(${-nudge}px)`}}>↑ Havola profilda</div>
    </div>
  );
};

/** The neon tube frame around the sign; always lit. */
const Frame: React.FC<{power: number}> = ({power}) => (
  <div style={{position: 'absolute', left: 56, top: 236, width: 968, height: 578, borderRadius: 56,
    border: `7px solid ${CORE}`, boxShadow: [`0 0 8px ${PINK}`, `0 0 ${22 + 14 * power}px ${PINK_HOT}`,
      `inset 0 0 8px ${PINK}`, `inset 0 0 ${26 + 14 * power}px rgba(255,47,134,.45)`].join(', ')}}>
    {[[-14, 130], [-14, 430], [960, 130], [960, 430]].map(([x, y], k) => (
      <div key={k} style={{position: 'absolute', left: x - 4, top: y, width: 14, height: 14, borderRadius: 4,
        background: '#6b5248'}} />
    ))}
  </div>
);

const section = (f: number) => CHANGES.filter((c) => f >= c).length;

const Video: React.FC<{lines: VoiceLine[]}> = ({lines}) => {
  useFonts();
  const f = useCurrentFrame();
  const gifts = useGifts([GIFT]);
  if (!gifts) return null;
  const [data] = gifts;
  const i = section(f);
  const start = i === 0 ? -100 : CHANGES[i - 1];
  const next = i < CHANGES.length ? CHANGES[i] : 99999;
  // Switch on: letters at full opacity within 4 frames, glow settles over 12. Switch off: 6 frames before the change.
  const on = interpolate(f, [start, start + 4], [0, 1], clamp);
  const off = interpolate(f, [next - 6, next], [1, 0], clamp);
  const power = interpolate(f, [start, start + 3, start + 12], [0.2, 1.4, 1], clamp);
  return (
    <AbsoluteFill style={{background: WALL_1, overflow: 'hidden'}}>
      <Wall f={f} glow={Math.min(on, off) * 0.6 + 0.4} />
      <Specks f={f} />
      <Frame power={power} />
      <div style={{position: 'absolute', inset: 0, opacity: Math.min(on, off)}}>
        <Sign i={i} power={power} f={f} />
      </div>
      <Cup data={data} f={f} />
      <Audio src={staticFile(`audio/bed_${ID}.wav`)} volume={(t) => interpolate(t, [0, 10, FRAMES - 30, FRAMES], [0, 0.17, 0.17, 0], clamp)} />
      {lines.map((line, k) => (
        <Sequence key={line.file} from={VOICE_AT[k]}><Audio src={staticFile(line.file)} volume={1} /></Sequence>
      ))}
      {CHANGES.map((c) => (
        <Sequence key={c} from={c - 2}><Audio src={staticFile('audio/neonhum.wav')} volume={0.32} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};

const Cover: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: WALL_1, overflow: 'hidden'}}>
      <Wall f={20} glow={1} />
      <Specks f={200} />
      <Frame power={1} />
      <Sign i={0} power={1} f={0} cover />
      <Cup data={data} f={0} still={0} />
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, voice: ID, Video, Cover};
export default video;
