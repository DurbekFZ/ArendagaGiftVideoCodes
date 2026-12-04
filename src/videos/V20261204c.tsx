import '@fontsource/anton/400.css';
import {Lottie} from '@remotion/lottie';
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {
  AbsoluteFill, Audio, Easing, Freeze, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, random,
  staticFile, useCurrentFrame,
} from 'remotion';
import {BODY, GiftData, W, clamp, useGifts} from '../kit';
import type {CustomVideo} from './registry';

// "TARKIBI" — Ice Cream #62286 (Choco Almond). The video is the back of an ice-cream wrapper: the gift stands on its own
// Shamrock Green above a printed facts label, and the label is read from top to bottom like a nutrition table — price,
// rental term, where it stays, rarity. Every time the ice cream is bitten (its own animation), the label scrolls to the
// next panel; on the third bite the bar spins back whole. Layout inverted from the last weeks (gift above, text below),
// no label pill / rarity block / bot card skeleton. Silent, calm pad music.
const ID = 'V20261204c';
const GIFT = 'icecream-62286'; // Choco Almond model 3%, Shamrock Green backdrop 1.5%, Cash symbol 0.7%; 750 so‘m a day
const HEAD = "'Anton', sans-serif";

// Palette. Gift: milk-chocolate bar with almonds, tan stick; backdrop Shamrock Green (#8ab163 / #559345, pattern #126b00).
// Background family: the gift's own shamrock green; accent: butter yellow (analogous on the yellow side of green, echoes the
// stick and almonds); neutrals: label paper and print ink. Same mid-high saturation across the set.
const G_0 = '#93bd69';
const G_1 = '#6fa352';
const G_2 = '#4f8a3f';
const DOT = '#3f7a33';
const YEL = '#ffd84d';
const PAPER = '#fbf8ee';
const INK = '#15170f';
const GREY = '#6c6a5e';

// Timeline (30 fps). CHANGES: the label scrolls to the next panel, each on a bite.
const FRAMES = 597; // 19.9 s
const CHANGES = [120, 222, 310, 452];
const BOT_IN = 482;
const SCROLL = 8;

// Gift box: the bar spans about 30–80% of the 512 px box wide and 18–80% high. Centred left of the button column.
const GX = 500;
const GY = 585;
const GS = 1110;

// The gift's 180-frame cycle (60 fps Lottie): 0–10 and 145–179 whole bar, diagonal, facing the viewer; bites at 15, 45, 80;
// ~100 only a stub; 110–140 it spins and is whole again. Keys map video frame → unwrapped Lottie frame (always increasing).
const KEYS: Array<[number, number]> = [
  [0, 0], [8, 0], [22, 32], // hook bite at ~0.4 s
  [116, 38], [130, 60], // bite 2 → panel 2
  [212, 72], [230, 100], [268, 150], // bite 3 → panel 3, then it spins back whole
  [300, 170], [314, 214], // bite (Lottie 195) → panel 4
  [444, 220], [458, 242], [478, 280], [516, 330], // bite → price panel, eaten to the stub and whole again
  [FRAMES, 358],
];
const pose = (f: number) => {
  for (let i = 1; i < KEYS.length; i++) {
    const [f0, a0] = KEYS[i - 1];
    const [f1, a1] = KEYS[i];
    if (f <= f1) return Math.round(a0 + ((a1 - a0) * (f - f0)) / (f1 - f0)) % 180;
  }
  return 178;
};
// Video frames at which a bite lands (for the crunch and crumbs).
const BITES = [15, 121, 219, 307, 449];

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([`400 10px Anton`, `800 10px Manrope`]
      .map((font) => document.fonts.load(font, 'Kuniga 750 so‘m Cash 0,7% ↑ @ArendagaGiftBot o‘g‘ — 3 30 SOVG‘A')))
      .then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

/** Shamrock field with a slowly turning halftone print and a soft light behind the gift. */
const Field: React.FC<{f: number}> = ({f}) => (
  <AbsoluteFill style={{background: `linear-gradient(170deg, ${G_0} 0%, ${G_1} 48%, ${G_2} 100%)`}}>
    <div style={{position: 'absolute', left: -900, top: -900, width: 2880, height: 3720, opacity: 0.32,
      transform: `rotate(${18 + f * 0.02}deg)`, transformOrigin: '1440px 1500px',
      backgroundImage: `radial-gradient(circle, ${DOT} 0 9px, transparent 10px)`, backgroundSize: '44px 44px',
      WebkitMaskImage: 'radial-gradient(60% 45% at 50% 62%, transparent 0%, #000 100%)'}} />
    <AbsoluteFill style={{background: `radial-gradient(42% 26% at ${GX / W * 100}% 31%, rgba(255,250,214,.55) 0%, rgba(255,250,214,0) 100%)`}} />
  </AbsoluteFill>
);

/** Chocolate crumbs that fly off at each bite. */
const Crumbs: React.FC<{f: number}> = ({f}) => (
  <>
    {BITES.map((b, k) => {
      const t = f - b;
      if (t < 0 || t > 26) return null;
      return Array.from({length: 7}, (_, i) => {
        const a = -0.2 - random(`a${k}${i}`) * 1.9;
        const v = 9 + random(`v${k}${i}`) * 9;
        const x = 700 + Math.cos(a) * v * t;
        const y = 380 + Math.sin(a) * v * t + 0.55 * t * t;
        const s = 10 + random(`s${k}${i}`) * 14;
        return <div key={`${k}-${i}`} style={{position: 'absolute', left: x, top: y, width: s, height: s * 0.8,
          borderRadius: 4, background: i % 3 ? '#5b2a14' : '#e8c79a', opacity: 1 - t / 26,
          transform: `rotate(${t * 20 + i * 40}deg)`}} />;
      });
    })}
  </>
);

/** The gift. Every frame is seeked twice (first to a neighbouring frame) — lottie-web sometimes keeps a stale state after one seek. */
const Bar: React.FC<{data: GiftData; f: number; still?: number}> = ({data, f, still}) => {
  const anim = useRef<{goToAndStop: (v: number, isFrame: boolean) => void} | null>(null);
  const target = still === undefined ? pose(f) : still;
  const bob = Math.sin(f / 24) * 7;
  useLayoutEffect(() => {
    if (!anim.current) return;
    anim.current.goToAndStop(target === 0 ? 1 : target - 1, true);
    anim.current.goToAndStop(target, true);
  });
  return (
    <div style={{position: 'absolute', left: GX - GS / 2, top: GY - GS / 2 + bob, width: GS, height: GS}}>
      <div style={{position: 'absolute', left: GS * 0.18, top: GS * 0.76, width: GS * 0.6, height: GS * 0.1,
        background: 'radial-gradient(closest-side, rgba(30,60,20,.35), rgba(30,60,20,0))'}} />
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

// ---- The label ----
const LX = 70;
const LW = 800;
const LY = 960;
const LH = 580;
const PAD = 40;

const anton = (size: number, color = INK): React.CSSProperties =>
  ({fontFamily: HEAD, fontWeight: 400, fontSize: size, color, lineHeight: 1, whiteSpace: 'nowrap'});

const Head: React.FC<{text: string}> = ({text}) => (
  <div style={{background: INK, color: PAPER, ...anton(50, PAPER), letterSpacing: 1, padding: '14px 20px 16px'}}>{text}</div>
);
const Rule: React.FC<{h?: number; m?: number}> = ({h = 10, m = 18}) => (
  <div style={{height: h, background: INK, margin: `${m}px 0`}} />
);
const Mark: React.FC<{children: React.ReactNode}> = ({children}) => (
  <span style={{display: 'inline-block', background: YEL, padding: '0.1em 0.1em 0.02em', lineHeight: 0.9}}>{children}</span>
);

const PricePanel: React.FC<{head: string; big?: number}> = ({head, big = 250}) => (
  <div>
    <Head text={head} />
    <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 60, color: INK, marginTop: 22}}>Kuniga</div>
    <div style={{display: 'flex', alignItems: 'baseline', gap: 22, marginTop: 14}}>
      <div style={anton(big)}><Mark>750</Mark></div>
      <div style={anton(Math.round(big * 0.5))}>so‘m</div>
    </div>
  </div>
);

const TermPanel: React.FC = () => (
  <div>
    <Head text="IJARA MUDDATI" />
    <div style={{display: 'flex', alignItems: 'baseline', gap: 24, marginTop: 40}}>
      <div style={anton(240)}><Mark>3–30</Mark></div>
      <div style={anton(130)}>kun</div>
    </div>
  </div>
);

/** A small profile illustration: avatar, name bars and the gift as a badge (no words). */
const MiniProfile: React.FC<{data: GiftData}> = ({data}) => (
  <div style={{display: 'flex', alignItems: 'center', gap: 26, marginTop: 34, padding: '18px 26px', border: `5px solid ${INK}`,
    borderRadius: 26, width: 560}}>
    <div style={{width: 110, height: 110, borderRadius: '50%', background: G_1, position: 'relative', overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: 35, top: 20, width: 40, height: 40, borderRadius: '50%', background: PAPER}} />
      <div style={{position: 'absolute', left: 15, top: 66, width: 80, height: 70, borderRadius: '50%', background: PAPER}} />
    </div>
    <div style={{flex: 1}}>
      <div style={{height: 22, width: 220, borderRadius: 11, background: INK}} />
      <div style={{height: 16, width: 150, borderRadius: 8, background: '#c9c5b4', marginTop: 14}} />
    </div>
    <div style={{width: 130, height: 130, borderRadius: 24, background: YEL, position: 'relative', overflow: 'hidden'}}>
      <div style={{position: 'absolute', left: -60, top: -48, width: 250, height: 250}}>
        <Freeze frame={160}><Lottie animationData={data.gift} renderer="canvas" style={{width: 250, height: 250}} /></Freeze>
      </div>
    </div>
  </div>
);

const WherePanel: React.FC<{data: GiftData}> = ({data}) => (
  <div>
    <Head text="QAYERDA TURADI?" />
    <div style={{...anton(140), marginTop: 30}}>Profilingizda</div>
    <MiniProfile data={data} />
  </div>
);

const Row: React.FC<{name: string; pct: string; size: number; nameSize: number}> = ({name, pct, size, nameSize}) => (
  <div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 20}}>
    <div style={anton(nameSize)}>{name}</div>
    <div style={anton(size)}><Mark>{pct}</Mark></div>
  </div>
);

const RarityPanel: React.FC = () => (
  <div>
    <Head text="NOYOBLIGI" />
    <div style={{marginTop: 30}}><Row name="Cash belgisi" pct="0,7%" size={132} nameSize={80} /></div>
    <Rule h={6} m={24} />
    <Row name="Choco Almond modeli" pct="3%" size={110} nameSize={58} />
  </div>
);

const BotPanel: React.FC = () => (
  <div>
    <Head text="NARXI" />
    <div style={{display: 'flex', alignItems: 'baseline', gap: 20, marginTop: 30}}>
      <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 56, color: INK}}>Kuniga</div>
      <div style={anton(160)}><Mark>750</Mark></div>
      <div style={anton(84)}>so‘m</div>
    </div>
  </div>
);

const Label: React.FC<{data: GiftData; f: number; cover?: boolean}> = ({data, f, cover}) => {
  const panels: React.ReactNode[] = [
    <PricePanel key="p" head="TELEGRAM NFT SOVG‘A IJARASI" />,
    <TermPanel key="t" />,
    <WherePanel key="w" data={data} />,
    <RarityPanel key="r" />,
    <BotPanel key="b" />,
  ];
  // Scroll position in panels: eases from i-1 to i over SCROLL frames after each change.
  let pos = 0;
  CHANGES.forEach((c, i) => {
    pos += interpolate(f, [c, c + SCROLL], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
    void i;
  });
  const enter = cover ? 1 : interpolate(f, [0, 1], [1, 1], clamp);
  const bot = cover ? 0 : interpolate(f, [BOT_IN, BOT_IN + 8], [0, 1], {...clamp, easing: Easing.out(Easing.back(1.5))});
  return (
    <div style={{position: 'absolute', left: LX, top: LY, width: LW, height: LH, opacity: enter}}>
      <div style={{position: 'absolute', inset: 0, background: PAPER, border: `8px solid ${INK}`,
        boxShadow: `16px 16px 0 ${INK}`}} />
      <div style={{position: 'absolute', left: PAD, top: PAD, right: PAD, bottom: PAD, overflow: 'hidden'}}>
        {panels.map((p, i) => {
          const y = (i - pos) * (LH + 40);
          if (Math.abs(i - pos) >= 1) return null;
          return <div key={i} style={{position: 'absolute', left: 0, right: 0, top: y}}>{p}</div>;
        })}
        {bot > 0 && (
          <div style={{position: 'absolute', left: 0, top: 318, opacity: Math.min(1, bot * 1.5),
            transform: `translateY(${(1 - bot) * 40}px)`}}>
            <div style={{display: 'inline-flex', alignItems: 'center', gap: 16, padding: '8px 30px 8px 8px', borderRadius: 999,
              background: INK}}>
              <Img src={staticFile('logo.png')} style={{width: 72, height: 72, borderRadius: '50%'}} />
              <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 52, color: YEL, lineHeight: 1}}>@ArendagaGiftBot</div>
            </div>
            <div style={{marginTop: 10, marginLeft: 16, fontFamily: BODY, fontWeight: 800, fontSize: 42, color: INK}}>↑ Havola profilda</div>
          </div>
        )}
      </div>
      {/* Closing bar of a facts label, fixed at the bottom while the panels scroll. */}
      <div style={{position: 'absolute', left: PAD, right: PAD, bottom: PAD, height: 14, background: INK}} />
      {/* Barcode, decoration inside the label's top-right corner margin. */}
      <div style={{position: 'absolute', right: 20, bottom: -54, display: 'flex', gap: 3, height: 34}}>
        {Array.from({length: 26}, (_, i) => (
          <div key={i} style={{width: 2 + Math.floor(random(`b${i}`) * 3) * 2, background: INK}} />
        ))}
      </div>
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
    <AbsoluteFill style={{background: G_1, overflow: 'hidden'}}>
      <Field f={f} />
      <Bar data={data} f={f} />
      <Crumbs f={f} />
      <Label data={data} f={f} />
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 12, FRAMES - 30, FRAMES], [0, 0.28, 0.28, 0], clamp)} />
      {BITES.map((b, i) => (
        <Sequence key={b} from={b - 1}><Audio src={staticFile('audio/bite.wav')} volume={i === 0 ? 0.32 : 0.16} /></Sequence>
      ))}
      <Sequence from={BOT_IN}><Audio src={staticFile('audio/silk.wav')} volume={0.12} /></Sequence>
    </AbsoluteFill>
  );
};

const Cover: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: G_1, overflow: 'hidden'}}>
      <Field f={40} />
      <Bar data={data} f={0} still={0} />
      <Label data={data} f={0} cover />
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
