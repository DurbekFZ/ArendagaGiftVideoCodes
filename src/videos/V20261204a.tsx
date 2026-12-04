import '@fontsource/lilita-one/400.css';
import {Lottie} from '@remotion/lottie';
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {
  AbsoluteFill, Audio, Easing, Freeze, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, random,
  staticFile, useCurrentFrame,
} from 'remotion';
import {BODY, GiftData, W, clamp, useGifts} from '../kit';
import type {CustomVideo} from './registry';

// "YILLIK HALQALAR" — Vice Cream #405488 (Pine Cone). Bright winter daylight instead of the dark stages of the last week:
// the test repeats the one thing "To‘lqin" (29 Nov, ~1 200 views) had that no later gift video had — a pale, light frame one
// and cover. The gift's own cycle (the tree-shaped cream bursts out of its striped cone, a sprout grows back and the ornaments
// return) is shown as a time-lapse of a growing tree: behind it a cross-section of tree rings, and every regrowth adds a ring.
// Text changes ride on the bursts. Silent, calm pad music.
const ID = 'V20261204a';
const GIFT = 'vicecream-405488'; // Pine Cone model 3%, Rosewood backdrop 1.5%, Kudu Totem symbol 0.4%; 750 so‘m a day
const HEAD = "'Lilita One', sans-serif";

// Palette. Gift: red-and-white striped cone, pine-green cream, gold star; backdrop Rosewood (#b77a77 / #814c52).
// Background family: rosewood, lifted to a pale blush daylight (same hue, high lightness, low saturation);
// accent: pine green (complementary to rosewood, the gift's own cream); neutral: warm white and deep rosewood ink.
const SKY_0 = '#fff7f3';
const SKY_1 = '#fbe8e2';
const SKY_2 = '#f2d2ca';
const RING = '#b77a77';
const PINE = '#17714a';
const PINE_L = '#3f9a6c';
const WHITE = '#fffdfb';
const INK = '#3b1519';

// Timeline (30 fps). BURSTS: the cream bursts and regrows; text changes ride on them.
const FRAMES = 585; // 19.5 s
const BURSTS = [30, 138, 262, 380];
const CHANGES = BURSTS.slice(1);
const BOT_IN = 414;

// Gift box: the tree spans about 37% of the 512 px box wide and 59% high; centred on x = 470, left of the button column.
const GX = 470;
const GY = 1160;
const GS = 1250;

// The gift's 180-frame cycle (1:1 at 30 fps): 144–179 and 0–6 full tree facing the viewer (hold only these); 12–30 it tips;
// 36 the cream bursts; 42–66 splash over an empty cone; 72–114 a green sprout grows; 120–138 ornaments and star return.
// Keys map video frame → unwrapped Lottie time.
const KEYS: Array<[number, number]> = (() => {
  const k: Array<[number, number]> = [[0, 150]];
  BURSTS.forEach((b, i) => {
    const base = 180 * (i + 1);
    k.push([b - 16, base + 4], [b, base + 36], [b + 72, base + 144]);
    const next = BURSTS[i + 1];
    if (next === undefined) k.push([FRAMES, base + 176]);
  });
  return k;
})();
const pose = (f: number) => {
  for (let i = 1; i < KEYS.length; i++) {
    const [f0, a0] = KEYS[i - 1];
    const [f1, a1] = KEYS[i];
    if (f <= f1) return Math.round(a0 + ((a1 - a0) * (f - f0)) / (f1 - f0)) % 180;
  }
  return 170;
};
const COVER_POSE = 160;

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([`400 10px "Lilita One"`, `800 10px Manrope`]
      .map((font) => document.fonts.load(font, 'Kuniga 750 so‘m Kudu Totem 0,4% ↑ @ArendagaGiftBot o‘g‘ — 3 30')))
      .then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

/** Pale blush daylight: a soft window light from the upper left and a few slow drifting specks outside the text column. */
const Sky: React.FC<{f: number}> = ({f}) => (
  <AbsoluteFill style={{background: `linear-gradient(175deg, ${SKY_0} 0%, ${SKY_1} 52%, ${SKY_2} 100%)`}}>
    <AbsoluteFill style={{background: 'radial-gradient(55% 35% at 18% 8%, rgba(255,255,255,.9) 0%, rgba(255,255,255,0) 100%)'}} />
    {Array.from({length: 22}, (_, i) => {
      const x = 60 + random(`x${i}`) * 960;
      const y0 = 880 + random(`y${i}`) * 1040;
      const y = ((y0 - f * (0.35 + random(`s${i}`) * 0.5)) % 1100 + 1100) % 1100 + 860;
      const r = 5 + random(`r${i}`) * 9;
      return <div key={i} style={{position: 'absolute', left: x + Math.sin(f / 30 + i) * 12, top: y, width: r, height: r,
        borderRadius: '50%', background: i % 3 ? RING : PINE_L, opacity: 0.22}} />;
    })}
  </AbsoluteFill>
);

/** A tree's cross-section behind the gift: wobbly concentric rings. Each burst adds one ring that grows outward. */
const Rings: React.FC<{f: number}> = ({f}) => {
  const base = 5;
  const born = BURSTS.filter((b) => b <= f);
  const rings: Array<{r: number; o: number; w: number}> = [];
  for (let i = 0; i < base; i++) rings.push({r: 70 + i * 68, o: 0.42 - i * 0.04, w: 7});
  born.forEach((b, i) => {
    const q = interpolate(f, [b, b + 40], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
    rings.push({r: (70 + (base + i) * 68) * q, o: 0.3 - i * 0.03 + (1 - q) * 0.4, w: 7 + (1 - q) * 8});
  });
  const cx = GX;
  const cy = GY - 40;
  return (
    <svg width={W} height={1920} style={{position: 'absolute', left: 0, top: 0}}>
      <defs>
        <radialGradient id="core">
          <stop offset="0%" stopColor="#ffffff" stopOpacity={0.95} />
          <stop offset="100%" stopColor="#ffffff" stopOpacity={0} />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={520} fill="url(#core)" />
      {rings.map(({r, o, w}, i) => {
        if (r < 4) return null;
        let d = '';
        for (let s = 0; s <= 72; s++) {
          const a = (s / 72) * Math.PI * 2;
          const wob = 1 + 0.025 * Math.sin(a * 3 + i * 1.7) + 0.015 * Math.sin(a * 7 + i);
          const x = cx + Math.cos(a) * r * wob * 1.08;
          const y = cy + Math.sin(a) * r * wob;
          d += `${s ? 'L' : 'M'} ${x.toFixed(1)} ${y.toFixed(1)} `;
        }
        return <path key={i} d={d + 'Z'} fill="none" stroke={RING} strokeOpacity={Math.max(0, o)} strokeWidth={w}
          transform={`rotate(${(i % 2 ? -1 : 1) * f * 0.04} ${cx} ${cy})`} />;
      })}
    </svg>
  );
};

/** The gift. Every frame is seeked twice (first to a neighbouring frame) — lottie-web sometimes keeps a stale state after one seek. */
const Tree: React.FC<{data: GiftData; f: number; still?: number}> = ({data, f, still}) => {
  const anim = useRef<{goToAndStop: (v: number, isFrame: boolean) => void} | null>(null);
  const target = still === undefined ? pose(f) : still;
  const bob = Math.sin(f / 26) * 6;
  useLayoutEffect(() => {
    if (!anim.current) return;
    anim.current.goToAndStop(target === 0 ? 1 : target - 1, true);
    anim.current.goToAndStop(target, true);
  });
  return (
    <div style={{position: 'absolute', left: GX - GS / 2, top: GY - GS / 2 + bob, width: GS, height: GS}}>
      <div style={{position: 'absolute', left: GS * 0.36, top: GS * 0.79, width: GS * 0.28, height: GS * 0.06,
        background: 'radial-gradient(closest-side, rgba(59,21,25,.28), rgba(59,21,25,0))'}} />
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

/** A text block that grows up from its baseline like a shoot (legible within 7 frames) and sinks away before the next. */
const Block: React.FC<{f: number; from: number; to?: number; top: number; children: React.ReactNode}> =
  ({f, from, to, top, children}) => {
    if (f < from || (to !== undefined && f >= to)) return null;
    const t = from === 0 ? 1 : interpolate(f, [from, from + 7], [0, 1], {...clamp, easing: Easing.out(Easing.back(1.6))});
    const out = to === undefined ? 0 : interpolate(f, [to - 7, to], [0, 1], {...clamp, easing: Easing.in(Easing.cubic)});
    const opacity = Math.min(1, from === 0 ? 1 : interpolate(f, [from, from + 4], [0, 1], clamp)) * (1 - out);
    return (
      <div style={{position: 'absolute', left: 70, top, opacity, transformOrigin: '0% 100%',
        transform: `translateY(${(1 - t) * 40 + out * 30}px) scale(${0.7 + 0.3 * t - out * 0.12}, ${0.4 + 0.6 * t - out * 0.2})`}}>
        {children}
      </div>
    );
  };

const Chip: React.FC<{text: string; green?: boolean; size?: number}> = ({text, green, size = 34}) => (
  <div style={{display: 'inline-block', padding: '10px 24px', borderRadius: 999, background: green ? PINE : INK,
    fontFamily: BODY, fontWeight: 800, fontSize: size, letterSpacing: 1.2, color: WHITE, lineHeight: 1.1, whiteSpace: 'nowrap'}}>{text}</div>
);

const head = (size: number, color: string): React.CSSProperties =>
  ({fontFamily: HEAD, fontWeight: 400, fontSize: size, color, lineHeight: 1, whiteSpace: 'nowrap'});

const Price: React.FC<{big?: number}> = ({big = 250}) => (
  <div style={{display: 'flex', alignItems: 'baseline', gap: 24}}>
    <div style={head(big, PINE)}>750</div>
    <div style={head(Math.round(big * 0.46), INK)}>so‘m</div>
  </div>
);

const Opening: React.FC = () => (
  <div>
    <Chip text="TELEGRAM NFT SOVG‘A IJARASI" />
    <div style={{...head(112, INK), marginTop: 26}}>Kuniga</div>
    <Price />
  </div>
);

const Texts: React.FC<{f: number}> = ({f}) => {
  const [c1, c2, c3] = CHANGES;
  return (
    <>
      <Block f={f} from={0} to={c1} top={250}><Opening /></Block>
      <Block f={f} from={c1} to={c2} top={258}>
        <Chip text="VICE CREAM" />
        <div style={{...head(112, INK), marginTop: 24}}>Kudu Totem</div>
        <div style={{display: 'flex', alignItems: 'baseline', gap: 26, marginTop: 6}}>
          <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 64, color: INK}}>belgisi</div>
          <div style={head(200, PINE)}>0,4%</div>
        </div>
      </Block>
      <Block f={f} from={c2} to={c3} top={262}>
        <div style={head(120, INK)}>Profilingizda</div>
        <div style={{...head(150, PINE), marginTop: 8}}>turadi</div>
        <div style={{marginTop: 30}}><Chip text="3 kundan 30 kungacha" green size={50} /></div>
      </Block>
      <Block f={f} from={c3} top={250}>
        <Chip text="NARXI" green />
        <div style={{...head(96, INK), marginTop: 22}}>Kuniga</div>
        <Price big={200} />
      </Block>
    </>
  );
};

const Video: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  const f = useCurrentFrame();
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: SKY_1, overflow: 'hidden'}}>
      <Sky f={f} />
      <Rings f={f} />
      <Tree data={data} f={f} />
      <Texts f={f} />
      {f >= BOT_IN && (
        <Block f={f} from={BOT_IN} top={650}>
          <div style={{display: 'inline-flex', alignItems: 'center', gap: 16, padding: '10px 30px 10px 10px', borderRadius: 999,
            background: INK, boxShadow: '0 10px 24px rgba(59,21,25,.25)'}}>
            <Img src={staticFile('logo.png')} style={{width: 70, height: 70, borderRadius: '50%'}} />
            <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 52, color: WHITE, lineHeight: 1}}>@ArendagaGiftBot</div>
          </div>
          <div style={{marginTop: 8, marginLeft: 18, fontFamily: BODY, fontWeight: 800, fontSize: 42, color: INK}}>↑ Havola profilda</div>
        </Block>
      )}
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 12, FRAMES - 30, FRAMES], [0, 0.28, 0.28, 0], clamp)} />
      {BURSTS.map((b, i) => (
        <Sequence key={b} from={b - 2}><Audio src={staticFile('audio/splat.wav')} volume={i === 0 ? 0.2 : 0.12} /></Sequence>
      ))}
      <Sequence from={BOT_IN}><Audio src={staticFile('audio/silk.wav')} volume={0.14} /></Sequence>
    </AbsoluteFill>
  );
};

const Cover: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: SKY_1, overflow: 'hidden'}}>
      <Sky f={40} />
      <Rings f={0} />
      <Tree data={data} f={0} still={COVER_POSE} />
      <Block f={100} from={0} top={250}><Opening /></Block>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
