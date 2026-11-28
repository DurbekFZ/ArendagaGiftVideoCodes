import '@fontsource/lilita-one/400.css';
import {Lottie} from '@remotion/lottie';
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, Audio, Easing, Freeze, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, random,
  staticFile, useCurrentFrame,
} from 'remotion';
import {BODY, GiftData, W, clamp, useGifts} from '../kit';
import type {CustomVideo} from './registry';

// "UCH SHAR" — Ice Cream #192500 (Trio Scoop: pink, yellow and chocolate scoops on a stick).
// The gift's own animation eats the scoops one by one, and every bite turns the page:
// frame one already reads "Telegram NFT sovg‘a ijarasi / Kuniga 750 so‘m" over the whole three-scoop bar, and at
// 0.5 s the pink scoop is bitten off. At 4.8 s (Ice Cream / Beanie belgisi — atigi 0,5%) the yellow one goes, at
// 8.3 s the chocolate one, leaving the stick — and at 9.4 s the bar snaps back whole for
// "Profilingizda turadi / 3 kundan 30 kungacha". Then the price, the bot and the link.
// A scoop meter (three dots) and three soft colour blobs behind the gift empty with each bite and bloom back.
// Lottie poses are held with <Freeze> so the bar never shows its loop jump; every pose faces the viewer.
const ID = 'V20261128c';
const GIFT = 'icecream-192500'; // Trio Scoop 3%, Dark Green backdrop 1.5%, Beanie symbol 0.5%; 750 so‘m a day
const HEAD = "'Lilita One', sans-serif";

// Palette. Gift: candy pink, lemon yellow and milk-chocolate scoops. Background family: pale lilac
// (analogous to the pink scoop, split-complementary to the yellow one). Accent: raspberry, a deeper shade of the pink
// scoop. Neutral: chocolate ink (the third scoop, deepened) and cream. Scoop colours appear only in the meter and blobs.
const LI_1 = '#f3edff';
const LI_2 = '#e2d6fb';
const LI_3 = '#cbb9f1';
const RASP = '#d93a8e';
const RASP_D = '#a8236a';
const INK = '#3a1b10';
const CREAM = '#fff8ef';
const SCOOPS = ['#ff8fd3', '#ffd84a', '#a8714f'];

// Timeline (30 fps).
const OPEN_OUT = 126;
const A_IN = 144;
const A_OUT = 262;
const BROWN = 236; // the chocolate scoop starts going
const B_IN = 282; // the bar snaps back whole
const B_OUT = 392;
const P_IN = 410;
const C_IN = 448;
const FRAMES = 580; // 19.3 s

// Lottie pose (in video frames of the gift's own animation): 0 whole, ~15 pink bite, 30 pink gone,
// ~48 yellow bite, 62 yellow gone, ~80 chocolate bite, 89 only the stick and a crumb.
const pose = (f: number) => {
  if (f >= B_IN) return 0;
  if (f >= BROWN) return Math.min(89, 62 + (f - BROWN));
  if (f >= A_IN) return Math.min(62, 30 + (f - A_IN));
  return Math.min(30, f + 3);
};
// When each scoop disappears (frames), used by the meter and the blobs.
const GONE = [15, A_IN + 18, BROWN + 18];

// Gift box: the bar fills ~30–76% across and ~20–80% down.
const GS = 1150;
const GX = 470;
const GY = 1170;

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([`400 10px "Lilita One"`, `800 10px Manrope`]
      .map((font) => document.fonts.load(font, 'Kuniga 750 so‘m o‘g‘ — ↑ 0,5% Ice Cream Profilingizda @ArendagaGiftBot')))
      .then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

const Q: React.FC = () => <span style={{margin: '0 -0.08em 0 -0.04em'}}>‘</span>;

/** Text lands like a dollop: squashes in from the top edge and wobbles to rest (≈13 frames); leaves by dropping away. */
const jelly = (f: number, from: number, to?: number) => {
  const sy = interpolate(f, [from, from + 5, from + 9, from + 13], [0.25, 1.1, 0.96, 1], clamp);
  const sx = interpolate(f, [from, from + 5, from + 9, from + 13], [1.25, 0.95, 1.02, 1], clamp);
  const o = to === undefined ? 0 : interpolate(f, [to, to + 8], [0, 1], {...clamp, easing: Easing.in(Easing.cubic)});
  return {opacity: interpolate(f, [from, from + 4], [0, 1], clamp) * (1 - o),
    transform: `translateY(${o * 60}px) scale(${sx}, ${sy})`, transformOrigin: '50% 0%'};
};
const shown = (f: number, from: number, to?: number) => f >= from && (to === undefined || f < to + 8);

/** Pale lilac with a slowly turning soft-serve swirl centred on the bar. */
const Lilac: React.FC<{f: number}> = ({f}) => (
  <AbsoluteFill style={{background: `linear-gradient(180deg, ${LI_1} 0%, ${LI_2} 55%, ${LI_3} 100%)`, overflow: 'hidden'}}>
    <div style={{position: 'absolute', left: GX - 1500, top: GY - 1500, width: 3000, height: 3000, opacity: 0.32,
      background: `repeating-conic-gradient(from 0deg, ${CREAM} 0deg 9deg, rgba(255,255,255,0) 9deg 22.5deg)`,
      transform: `rotate(${f * 0.12}deg)`,
      maskImage: 'radial-gradient(circle, rgba(0,0,0,1) 0%, rgba(0,0,0,.6) 35%, rgba(0,0,0,0) 60%)',
      WebkitMaskImage: 'radial-gradient(circle, rgba(0,0,0,1) 0%, rgba(0,0,0,.6) 35%, rgba(0,0,0,0) 60%)'}} />
  </AbsoluteFill>
);

/** Scale of scoop i's colour (blob, meter dot): 1 while it exists, shrinks when bitten, blooms back at B_IN. */
const alive = (f: number, i: number) => {
  if (f >= B_IN) {
    const k = f - B_IN - i * 4;
    return interpolate(k, [0, 8, 14, 20], [0, 1.18, 0.95, 1], clamp);
  }
  return interpolate(f, [GONE[i] - 2, GONE[i] + 8], [1, 0], {...clamp, easing: Easing.in(Easing.quad)});
};

// Blob centres follow the three scoops (top-right to lower-left along the bar).
const BLOBS = [{x: 700, y: 900, r: 250}, {x: 560, y: 1050, r: 280}, {x: 400, y: 1210, r: 300}];

const Blobs: React.FC<{f: number}> = ({f}) => (
  <>
    {BLOBS.map((b, i) => {
      const s = alive(f, i);
      const drift = Math.sin(f / 37 + i * 2) * 14;
      return <div key={i} style={{position: 'absolute', left: b.x - b.r + drift, top: b.y - b.r - drift, width: b.r * 2,
        height: b.r * 2, borderRadius: '50%', background: SCOOPS[i], opacity: 0.38, filter: 'blur(60px)',
        transform: `scale(${s})`}} />;
    })}
    <div style={{position: 'absolute', left: GX - 430, top: GY - 470, width: 860, height: 860, borderRadius: '50%',
      background: 'radial-gradient(circle, rgba(255,250,245,.75) 0%, rgba(255,250,245,.3) 45%, rgba(255,250,245,0) 70%)'}} />
  </>
);

/** Three dots on the left: one per scoop. A bitten scoop leaves an empty ring. */
const Meter: React.FC<{f: number}> = ({f}) => {
  return (
    <div style={{position: 'absolute', left: 78, top: 960, display: 'flex', flexDirection: 'column', gap: 26}}>
      {SCOOPS.map((c, i) => {
        const s = alive(f, i);
        return (
          <div key={i} style={{width: 58, height: 58, borderRadius: '50%', border: `5px solid ${INK}`, position: 'relative',
            background: CREAM, boxSizing: 'border-box'}}>
            <div style={{position: 'absolute', inset: 5, borderRadius: '50%', background: c, transform: `scale(${s})`}} />
          </div>
        );
      })}
    </div>
  );
};

/** Little crumbs of the bitten scoop's colour flying off up-right (out of the text block). */
const Crumbs: React.FC<{f: number; at: number; color: string; x: number; y: number}> = ({f, at, color, x, y}) => {
  const k = f - at;
  if (k < 0 || k > 24) return null;
  return (
    <>
      {Array.from({length: 9}, (_, i) => {
        const a = -Math.PI / 2 + (random(`cr-${at}-${i}`) - 0.3) * 2.2;
        const sp = 9 + random(`cs-${at}-${i}`) * 9;
        const s = 12 + random(`cz-${at}-${i}`) * 16;
        return <div key={i} style={{position: 'absolute', left: x + Math.cos(a) * sp * k, top: y + Math.sin(a) * sp * k + 0.7 * k * k,
          width: s, height: s, borderRadius: '50%', background: color, border: `3px solid ${INK}`,
          opacity: interpolate(k, [14, 24], [1, 0], clamp)}} />;
      })}
    </>
  );
};

/** A raspberry ring bursting out from the bar when it snaps back whole. */
const Burst: React.FC<{f: number; at: number}> = ({f, at}) => {
  const k = f - at;
  if (k < 0 || k > 26) return null;
  const t = Easing.out(Easing.cubic)(k / 26);
  const r = 220 + t * 300;
  return <div style={{position: 'absolute', left: GX + 40 - r, top: GY - 120 - r, width: r * 2, height: r * 2,
    borderRadius: '50%', border: `${10 - t * 6}px solid ${RASP}`, opacity: 0.7 * (1 - t)}} />;
};

/** The bar itself, posed by its own animation; it pops when restored and hops at the price. */
const Bar: React.FC<{data: GiftData; f: number; still?: number}> = ({data, f, still}) => {
  const restore = f >= B_IN ? interpolate(f - B_IN, [0, 6, 12, 18], [0.82, 1.07, 0.98, 1], clamp) : 1;
  const hop = f >= P_IN && f < P_IN + 24 ? -Math.sin(((f - P_IN) / 24) * Math.PI) * 36 : 0;
  const bob = Math.sin(f / 24) * 8;
  return (
    <div style={{position: 'absolute', left: GX - GS / 2, top: GY - GS / 2 + bob + hop, width: GS, height: GS,
      transform: `scale(${restore})`, transformOrigin: '55% 45%', filter: `drop-shadow(0 28px 30px rgba(70,40,90,.35))`}}>
      <Freeze frame={still ?? pose(f)}>
        <Lottie animationData={data.gift} style={{width: GS, height: GS}} />
      </Freeze>
    </div>
  );
};

const Pill: React.FC<{text: string}> = ({text}) => (
  <div style={{display: 'inline-block', padding: '12px 28px', borderRadius: 999, background: RASP,
    fontFamily: BODY, fontWeight: 800, fontSize: 36, letterSpacing: 1.5, color: CREAM}}>{text}</div>
);

const Price: React.FC = () => (
  <div style={{textAlign: 'center'}}>
    <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 64, color: INK, lineHeight: 1}}>Kuniga</div>
    <div style={{marginTop: 4, fontFamily: HEAD, fontSize: 196, color: INK, lineHeight: 1.04, whiteSpace: 'nowrap',
      textShadow: `0 9px 0 ${CREAM}`}}>750 <span style={{color: RASP}}>so<Q />m</span></div>
  </div>
);

// Text column: centred on x = 470, above the bar (y 250–800).
const Col: React.FC<{top: number; style: React.CSSProperties; children: React.ReactNode}> = ({top, style, children}) => (
  <div style={{position: 'absolute', left: 70, width: 800, top, display: 'flex', flexDirection: 'column', alignItems: 'center',
    textAlign: 'center', ...style}}>{children}</div>
);

const Video: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  const f = useCurrentFrame();
  if (!gifts) return null;
  const [data] = gifts;

  return (
    <AbsoluteFill style={{background: LI_2, overflow: 'hidden'}}>
      <Lilac f={f} />
      <Blobs f={f} />
      <Burst f={f} at={B_IN} />
      <Bar data={data} f={f} />
      <Crumbs f={f} at={GONE[0] - 3} color={SCOOPS[0]} x={760} y={800} />
      <Crumbs f={f} at={GONE[1] - 3} color={SCOOPS[1]} x={700} y={900} />
      <Crumbs f={f} at={GONE[2] - 3} color={SCOOPS[2]} x={620} y={1000} />
      <Meter f={f} />

      {shown(f, 0, OPEN_OUT) && (
        <Col top={262} style={jelly(f, -13, OPEN_OUT)}>
          <Pill text="TELEGRAM NFT SOVG‘A IJARASI" />
          <div style={{marginTop: 26}}><Price /></div>
        </Col>
      )}

      {shown(f, A_IN, A_OUT) && (
        <Col top={270} style={jelly(f, A_IN, A_OUT)}>
          <div style={{fontFamily: HEAD, fontSize: 150, color: INK, lineHeight: 1, textShadow: `0 8px 0 ${CREAM}`}}>Ice Cream</div>
          <div style={{marginTop: 26, fontFamily: BODY, fontWeight: 800, fontSize: 58, color: INK, lineHeight: 1.1}}>Beanie belgisi —</div>
          <div style={{marginTop: 8, fontFamily: HEAD, fontSize: 140, color: RASP, lineHeight: 1.02, textShadow: `0 8px 0 ${CREAM}`}}>atigi 0,5%</div>
        </Col>
      )}

      {shown(f, B_IN, B_OUT) && (
        <Col top={270} style={jelly(f, B_IN, B_OUT)}>
          <div style={{fontFamily: HEAD, fontSize: 124, color: INK, lineHeight: 1.04, textShadow: `0 8px 0 ${CREAM}`}}>
            Profilingizda<br />turadi
          </div>
          <div style={{marginTop: 30, display: 'inline-block', padding: '14px 32px', borderRadius: 999, background: RASP,
            fontFamily: BODY, fontWeight: 800, fontSize: 54, color: CREAM}}>3 kundan 30 kungacha</div>
        </Col>
      )}

      {shown(f, P_IN) && (
        <Col top={236} style={jelly(f, P_IN)}><Price /></Col>
      )}
      {shown(f, C_IN) && (
        <Col top={566} style={jelly(f, C_IN)}>
          <div style={{display: 'inline-flex', alignItems: 'center', gap: 18, padding: '12px 34px 12px 12px', borderRadius: 999,
            background: CREAM, boxShadow: `0 8px 0 ${RASP_D}`}}>
            <Img src={staticFile('logo.png')} style={{width: 68, height: 68, borderRadius: '50%', background: INK}} />
            <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 52, color: INK, lineHeight: 1}}>@ArendagaGiftBot</div>
          </div>
          <div style={{marginTop: 22, fontFamily: BODY, fontWeight: 800, fontSize: 46, color: INK}}>↑ Havola profilda</div>
        </Col>
      )}

      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 12, FRAMES - 30, FRAMES], [0, 0.3, 0.3, 0], clamp)} />
      <Sequence from={GONE[0] - 4}><Audio src={staticFile('audio/nibble.wav')} volume={0.4} /></Sequence>
      <Sequence from={GONE[1] - 4}><Audio src={staticFile('audio/nibble.wav')} volume={0.22} /></Sequence>
      <Sequence from={B_IN - 1}><Audio src={staticFile('audio/hover.wav')} volume={0.1} /></Sequence>
    </AbsoluteFill>
  );
};

const Cover: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: LI_2, overflow: 'hidden'}}>
      <Lilac f={0} />
      <Blobs f={0} />
      <Bar data={data} f={0} still={0} />
      <Meter f={0} />
      <Col top={262} style={{}}>
        <Pill text="TELEGRAM NFT SOVG‘A IJARASI" />
        <div style={{marginTop: 26}}><Price /></div>
      </Col>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
