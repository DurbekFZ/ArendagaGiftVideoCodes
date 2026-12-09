import '@fontsource/space-grotesk/700.css';
import {Lottie} from '@remotion/lottie';
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {
  AbsoluteFill, Audio, Easing, Freeze, Sequence, cancelRender, continueRender, delayRender, getInputProps, interpolate,
  random, spring, staticFile, useCurrentFrame,
} from 'remotion';
import {BODY, GiftData, clamp, useGifts} from '../kit';
import type {CustomVideo} from './registry';

// "MUZ ICHIDA" — Ice Cream #62286 (Choco Almond). A winter night in the gift's own shamrock green, snow falling. The ice
// cream stands frozen inside a clear block of ice; in the first two seconds the block cracks twice and bursts, and the bar
// is free. Every message is written on a frosted ice slab at the top; to move on, the slab cracks, the words fade, the slab
// bursts into shards and the next slab drops in from above. One idea, flat 2D shapes, the gift's own animation.
const ID = 'V20261209a';
const GIFT = 'icecream-62286'; // Choco Almond model 3%, Shamrock Green backdrop 1.5%, Cash symbol 0.7%; 750 so‘m a day
const HEAD = "'Space Grotesk', sans-serif";

// Palette. Gift: milk-chocolate bar with almonds, tan stick; backdrop Shamrock Green (#8ab163 / #559345).
// Background family: the gift's shamrock green, deepened to a winter night; neutral: frosted ice (green-tinted white) and
// chocolate ink from the bar; accent: raspberry, the complement of green. Snow and shards reuse the ice colours.
const NIGHT_0 = '#2c6e43';
const NIGHT_1 = '#184a2d';
const NIGHT_2 = '#0b2a19';
const GLOW = '#8ab163';
const ICE_HI = '#f5fcf7';
const ICE_LO = '#d6eddf';
const ICE_EDGE = '#a8d4bc';
const RASP = '#ff4d7d';
const INK = '#21130b';

// Timeline (30 fps).
const FRAMES = 588; // 19.6 s
const CRACKS = [16, 36]; // the block around the gift cracks...
const BURST = 54; // ...and bursts
const BREAKS = [130, 266, 390]; // a slab cracks and bursts; the next one drops in
const CRACK = 7; // frames from the first crack line to the burst of a slab
const DROP = 4; // frames after a burst before the next slab starts falling
const BOT_IN = 428;
const LINK_IN = 462;

// The gift box. The bar fills about 30–80% of its 512 px box across and 18–80% down, so the box is set by what is
// visible: the bar spans x ~210–760, y ~860–1530 (shrinks at the end for the link), centred near x 480.
const GX = 430;
const GY = 1196;
const GS = 1110;

// The slab.
const SX = 60;
const SY = 236;
const SW = 960;
const SH = 590;

const params = getInputProps() as {pose?: number};
// The bar is whole and faces the viewer at Lottie frames 0–10 and 145–179 (60 fps, 180 frames). It holds HOLD, and plays
// its whole cycle once (bites, then whole again) while the model slab is up.
const HOLD = typeof params.pose === 'number' ? params.pose : 4;
const PLAY = [298, 384]; // video frames over which Lottie runs HOLD → HOLD + 180
const pose = (f: number) => {
  if (f < PLAY[0] || f > PLAY[1]) return HOLD;
  return Math.round(HOLD + (180 * (f - PLAY[0])) / (PLAY[1] - PLAY[0])) % 180;
};

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([`700 10px "Space Grotesk"`, `800 10px Manrope`]
      .map((font) => document.fonts.load(font, 'Kuniga 750 so‘m Choco Almond 3% ↑ @ArendagaGiftBot o‘g‘ — SOVG‘A')))
      .then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

const head = (size: number, color = INK): React.CSSProperties =>
  ({fontFamily: HEAD, fontWeight: 700, fontSize: size, color, lineHeight: 1, whiteSpace: 'nowrap', letterSpacing: -size * 0.03});
const body = (size: number, color = INK): React.CSSProperties =>
  ({fontFamily: BODY, fontWeight: 800, fontSize: size, color, lineHeight: 1, whiteSpace: 'nowrap'});

/** A six-armed snowflake outline. */
const Flake: React.FC<{x: number; y: number; r: number; rot: number; opacity: number; width?: number}> =
  ({x, y, r, rot, opacity, width = 6}) => (
    <g transform={`translate(${x} ${y}) rotate(${rot})`} opacity={opacity} stroke="#ffffff" strokeWidth={width}
      strokeLinecap="round" fill="none">
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <g key={a} transform={`rotate(${a})`}>
          <line x1={0} y1={0} x2={0} y2={-r} />
          <polyline points={`${-r * 0.22},${-r * 0.62} 0,${-r * 0.44} ${r * 0.22},${-r * 0.62}`} />
          <polyline points={`${-r * 0.16},${-r * 0.9} 0,${-r * 0.78} ${r * 0.16},${-r * 0.9}`} />
        </g>
      ))}
    </g>
  );

/** Night field: shamrock gradient, a soft shamrock light behind the gift, two big faint snowflakes, falling snow, a drift. */
const Field: React.FC<{f: number}> = ({f}) => (
  <AbsoluteFill style={{background: `linear-gradient(180deg, ${NIGHT_0} 0%, ${NIGHT_1} 52%, ${NIGHT_2} 100%)`}}>
    <AbsoluteFill style={{background: `radial-gradient(36% 22% at ${(GX + 50) / 10.8}% ${(GY - 10) / 19.2}%, ${GLOW}d0 0%, ${GLOW}55 55%, ${GLOW}00 100%)`}} />
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
      <Flake x={960} y={1010} r={250} rot={f * 0.12} opacity={0.07} width={10} />
      <Flake x={110} y={1560} r={170} rot={-f * 0.15} opacity={0.06} width={9} />
      {Array.from({length: 70}, (_, i) => {
        const r = (k: string) => random(`snow-${i}-${k}`);
        const near = r('z');
        const speed = 1.2 + near * 2.6;
        const y = ((r('y') * 2000 + f * speed) % 2000) - 40;
        const x = r('x') * 1080 + Math.sin(f / (30 + r('w') * 30) + i) * (10 + near * 18);
        return <circle key={i} cx={x} cy={y} r={2.5 + near * 6} fill="#ffffff" opacity={0.35 + near * 0.5} />;
      })}
      <path d="M0 1640 C 180 1585 330 1610 520 1640 S 860 1600 1080 1630 L1080 1920 L0 1920 Z" fill={ICE_LO} />
      <path d="M0 1700 C 220 1660 420 1700 620 1712 S 920 1690 1080 1704 L1080 1920 L0 1920 Z" fill={ICE_HI} />
    </svg>
  </AbsoluteFill>
);

/** The gift. Seeked twice per frame (first to a neighbour): lottie-web sometimes keeps a stale state after one seek. */
const Bar: React.FC<{data: GiftData; f: number; still?: number}> = ({data, f, still}) => {
  const anim = useRef<{goToAndStop: (v: number, isFrame: boolean) => void} | null>(null);
  const target = still === undefined ? pose(f) : still;
  const free = spring({frame: f - BURST, fps: 30, config: {damping: 9, stiffness: 160, mass: 0.6}});
  const popScale = still !== undefined || f >= BURST ? 0.96 + 0.04 * free : 0.96;
  const shrink = interpolate(f, [LINK_IN - 14, LINK_IN + 4], [1, 0.82], {...clamp, easing: Easing.inOut(Easing.cubic)});
  const bob = f >= BURST ? Math.sin((f - BURST) / 22) * 8 : 0;
  useLayoutEffect(() => {
    if (!anim.current) return;
    anim.current.goToAndStop(target === 0 ? 1 : target - 1, true);
    anim.current.goToAndStop(target, true);
  });
  return (
    <div style={{position: 'absolute', left: GX - GS / 2, top: GY - GS / 2 + bob - (1 - shrink) * 200, width: GS, height: GS,
      transform: `scale(${popScale * shrink})`, transformOrigin: `${GS * 0.55}px ${GS * 0.49}px`}}>
      <div style={{position: 'absolute', left: GS * 0.22, top: GS * 0.8, width: GS * 0.6, height: GS * 0.08,
        background: 'radial-gradient(closest-side, rgba(5,25,12,.45), rgba(5,25,12,0))'}} />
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

type Pt = [number, number];
/** Fan of triangular shards from an impact point to points around the rectangle's edge. */
const shards = (w: number, h: number, ix: number, iy: number, n: number, seed: string): Pt[][] => {
  const per = 2 * (w + h);
  const pts: Pt[] = Array.from({length: n}, (_, k) => {
    let d = ((k + 0.25 + random(`${seed}-p${k}`) * 0.5) / n) * per;
    if (d < w) return [d, 0];
    d -= w;
    if (d < h) return [w, d];
    d -= h;
    if (d < w) return [w - d, h];
    d -= w;
    return [0, h - d];
  });
  // Add the corners so the fan covers the whole rectangle.
  const corners: Pt[] = [[0, 0], [w, 0], [w, h], [0, h]];
  const angle = (p: Pt) => Math.atan2(p[1] - iy, p[0] - ix);
  const all = [...pts, ...corners].sort((a, b) => angle(a) - angle(b));
  return all.map((p, k) => [[ix, iy], p, all[(k + 1) % all.length]]);
};

/** Crack lines from the impact point, growing over `t` (0–1). */
const Cracks: React.FC<{ix: number; iy: number; t: number; seed: string; len: number; n?: number}> =
  ({ix, iy, t, seed, len, n = 7}) => (
    <g stroke="#ffffff" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none"
      style={{filter: `drop-shadow(0 0 3px ${ICE_EDGE})`}}>
      {Array.from({length: n}, (_, k) => {
        const a = (k / n) * Math.PI * 2 + random(`${seed}-a${k}`) * 0.6;
        const L = len * (0.55 + random(`${seed}-l${k}`) * 0.6) * t;
        const kink = (random(`${seed}-k${k}`) - 0.5) * 0.7;
        const mx = ix + Math.cos(a) * L * 0.5;
        const my = iy + Math.sin(a) * L * 0.5;
        const ex = mx + Math.cos(a + kink) * L * 0.5;
        const ey = my + Math.sin(a + kink) * L * 0.5;
        return <polyline key={k} points={`${ix},${iy} ${mx},${my} ${ex},${ey}`} opacity={t > 0 ? 0.95 : 0} />;
      })}
    </g>
  );

/** Shards flying out from a burst; `t` is frames since the burst. */
const Burst: React.FC<{x: number; y: number; w: number; h: number; ix: number; iy: number; t: number; seed: string;
  n?: number; fill?: string}> = ({x, y, w, h, ix, iy, t, seed, n = 12, fill = 'url(#iceFill)'}) => {
  if (t < 0 || t > 20) return null;
  const pieces = shards(w, h, ix, iy, n, seed);
  return (
    <g transform={`translate(${x} ${y})`}>
      {pieces.map((tri, k) => {
        const cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3;
        const cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
        const dx = cx - ix;
        const dy = cy - iy;
        const d = Math.max(1, Math.hypot(dx, dy));
        const v = 10 + random(`${seed}-v${k}`) * 12;
        const tx = (dx / d) * v * t;
        const ty = (dy / d) * v * t + 1.4 * t * t;
        const rot = (random(`${seed}-r${k}`) - 0.5) * 16 * t;
        const s = 1 - t / 30;
        const o = interpolate(t, [0, 10, 20], [1, 0.85, 0], clamp);
        return (
          <polygon key={k} points={tri.map((p) => p.join(',')).join(' ')} fill={fill} stroke="#ffffff" strokeWidth={3}
            strokeLinejoin="round" opacity={o}
            transform={`translate(${tx} ${ty}) rotate(${rot} ${cx} ${cy}) translate(${cx} ${cy}) scale(${s}) translate(${-cx} ${-cy})`} />
        );
      })}
    </g>
  );
};

/** The clear block of ice around the gift in the first two seconds. */
const BX = 168;
const BY = 836;
const BW = 630;
const BH = 720;
const BIX = 430;
const BIY = 250;
const Block: React.FC<{f: number}> = ({f}) => {
  const shake = f < BURST && CRACKS.some((c) => f >= c && f < c + 5) ? Math.sin(f * 2.7) * 5 : 0;
  const crack = interpolate(f, [CRACKS[0], CRACKS[0] + 4, CRACKS[1], CRACKS[1] + 4], [0, 0.45, 0.45, 1], clamp);
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
      <defs>
        <linearGradient id="blockFill" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={ICE_HI} stopOpacity={0.5} />
          <stop offset="0.45" stopColor={ICE_LO} stopOpacity={0.16} />
          <stop offset="1" stopColor={ICE_EDGE} stopOpacity={0.4} />
        </linearGradient>
        <linearGradient id="iceFill" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={ICE_HI} stopOpacity={0.85} />
          <stop offset="1" stopColor={ICE_EDGE} stopOpacity={0.7} />
        </linearGradient>
      </defs>
      {f < BURST && (
        <g transform={`translate(${shake} 0)`}>
          <rect x={BX} y={BY} width={BW} height={BH} rx={46} fill="url(#blockFill)" stroke="#ffffff" strokeOpacity={0.85}
            strokeWidth={6} />
          <rect x={BX + 18} y={BY + 18} width={BW - 36} height={BH - 36} rx={32} fill="none" stroke={ICE_HI}
            strokeOpacity={0.35} strokeWidth={3} />
          <path d={`M${BX + 40} ${BY + 120} L${BX + 120} ${BY + 40}`} stroke="#ffffff" strokeOpacity={0.8} strokeWidth={14}
            strokeLinecap="round" />
          <path d={`M${BX + 40} ${BY + 200} L${BX + 200} ${BY + 40}`} stroke="#ffffff" strokeOpacity={0.45} strokeWidth={8}
            strokeLinecap="round" />
          <path d={`M${BX + BW - 40} ${BY + BH - 170} L${BX + BW - 170} ${BY + BH - 40}`} stroke="#ffffff" strokeOpacity={0.4}
            strokeWidth={10} strokeLinecap="round" />
          {crack > 0 && <Cracks ix={BX + BIX} iy={BY + BIY} t={crack} seed="block" len={420} n={8} />}
        </g>
      )}
      <Burst x={BX} y={BY} w={BW} h={BH} ix={BIX} iy={BIY} t={f - BURST} seed="blockburst" n={14} />
    </svg>
  );
};

// ---- Slabs ----
const Chip: React.FC<{text: string}> = ({text}) => (
  <div style={{display: 'inline-block', ...body(38, '#ffffff'), letterSpacing: 1.5, background: RASP, borderRadius: 999,
    padding: '13px 26px 15px'}}>{text}</div>
);

const Opening: React.FC = () => (
  <div>
    <Chip text="TELEGRAM NFT SOVG‘A IJARASI" />
    <div style={{...head(104), marginTop: 46}}>Kuniga</div>
    <div style={{display: 'flex', alignItems: 'baseline', gap: 26, marginTop: 6}}>
      <span style={{...head(250, RASP)}}>750</span>
      <span style={{...head(128)}}>so‘m</span>
    </div>
  </div>
);

const Where: React.FC = () => (
  <div>
    <Chip text="QAYERDA TURADI?" />
    <div style={{...head(100), marginTop: 44, lineHeight: 1.08}}>Telegram<br />profilingizda</div>
    <div style={{...head(150, RASP), marginTop: 30}}>3–30 kun</div>
  </div>
);

const Model: React.FC = () => (
  <div>
    <Chip text="ICE CREAM #62286" />
    <div style={{...head(100), marginTop: 44, lineHeight: 1.08}}>Choco Almond<br />modeli</div>
    <div style={{display: 'flex', alignItems: 'baseline', gap: 26, marginTop: 16}}>
      <span style={{...head(84)}}>atigi</span>
      <span style={{...head(180, RASP)}}>3%</span>
    </div>
  </div>
);

const Final: React.FC<{f: number}> = ({f}) => {
  const b = spring({frame: f - BOT_IN, fps: 30, config: {damping: 13, stiffness: 150, mass: 0.7}});
  return (
    <div>
      <div style={{...head(104)}}>Kuniga</div>
      <div style={{display: 'flex', alignItems: 'baseline', gap: 26, marginTop: 6}}>
        <span style={{...head(250, RASP)}}>750</span>
        <span style={{...head(128)}}>so‘m</span>
      </div>
      <div style={{display: 'inline-block', marginTop: 34, ...body(58, ICE_HI), background: INK, borderRadius: 999,
        padding: '18px 36px 22px', opacity: f >= BOT_IN ? b : 0, transform: `translateY(${(1 - b) * 26}px) scale(${0.9 + 0.1 * b})`,
        transformOrigin: 'left center'}}>
        @ArendagaGiftBot
      </div>
    </div>
  );
};

const SLAB_IMPACT: Pt = [600, 330];

/** One frosted ice slab: drops in at `at`, cracks at `breakAt`, bursts CRACK frames later. */
const Slab: React.FC<{f: number; at: number; breakAt: number; seed: string; children: React.ReactNode}> =
  ({f, at, breakAt, seed, children}) => {
    const burst = breakAt + CRACK;
    if (f >= burst) {
      return (
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
          <defs>
            <linearGradient id={`fill-${seed}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={ICE_HI} />
              <stop offset="1" stopColor={ICE_LO} />
            </linearGradient>
          </defs>
          <Burst x={SX} y={SY} w={SW} h={SH} ix={SLAB_IMPACT[0]} iy={SLAB_IMPACT[1]} t={f - burst} seed={seed} n={13}
            fill={`url(#fill-${seed})`} />
        </svg>
      );
    }
    if (f < at) return null;
    const drop = at < 0 ? 1 : spring({frame: f - at, fps: 30, config: {damping: 11, stiffness: 120, mass: 0.8}});
    const y = (1 - drop) * -(SY + SH + 40);
    const crack = interpolate(f, [breakAt, breakAt + CRACK - 1], [0, 1], clamp);
    const words = interpolate(f, [breakAt, breakAt + 4], [1, 0], clamp);
    const shake = f >= breakAt ? Math.sin(f * 2.9) * 4 : 0;
    return (
      <div style={{position: 'absolute', left: SX + shake, top: SY + y, width: SW, height: SH}}>
        <div style={{position: 'absolute', inset: 0, borderRadius: 40,
          background: `linear-gradient(160deg, ${ICE_HI} 0%, ${ICE_HI} 40%, ${ICE_LO} 100%)`,
          boxShadow: `inset 0 0 0 5px #ffffff, inset 0 -14px 0 ${ICE_EDGE}, 0 26px 40px rgba(4,22,11,.45)`}} />
        <svg width={SW} height={SH} style={{position: 'absolute', inset: 0}}>
          <path d={`M${SW - 150} 26 L${SW - 26} 150`} stroke="#ffffff" strokeWidth={16} strokeLinecap="round" />
          <path d={`M${SW - 230} 26 L${SW - 26} 230`} stroke="#ffffff" strokeOpacity={0.7} strokeWidth={8} strokeLinecap="round" />
        </svg>
        <div style={{position: 'absolute', left: 52, top: 50, opacity: words}}>{children}</div>
        {crack > 0 && (
          <svg width={SW} height={SH} style={{position: 'absolute', inset: 0}}>
            <Cracks ix={SLAB_IMPACT[0]} iy={SLAB_IMPACT[1]} t={crack} seed={`${seed}c`} len={700} n={9} />
          </svg>
        )}
      </div>
    );
  };

const Slabs: React.FC<{f: number}> = ({f}) => {
  const starts = [-1, ...BREAKS.map((b) => b + CRACK + DROP)];
  const ends = [...BREAKS, 99999];
  const content = [<Opening key="o" />, <Where key="w" />, <Model key="m" />, <Final key="f" f={f} />];
  return (
    <>
      {content.map((c, i) => (
        <Slab key={i} f={f} at={starts[i]} breakAt={ends[i]} seed={`slab${i}`}>{c}</Slab>
      ))}
    </>
  );
};

const Link: React.FC<{f: number}> = ({f}) => {
  const l = interpolate(f, [LINK_IN, LINK_IN + 10], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  if (f < LINK_IN) return null;
  return (
    <div style={{position: 'absolute', left: 70, width: 820, top: 1452, textAlign: 'center', opacity: l,
      transform: `translateY(${(1 - l) * 20}px)`}}>
      <div style={{display: 'inline-block', ...body(50, INK), background: ICE_HI, padding: '12px 32px 16px', borderRadius: 999,
        boxShadow: `0 6px 0 ${ICE_EDGE}`}}>↑ Havola profilda</div>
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
    <AbsoluteFill style={{background: NIGHT_1, overflow: 'hidden'}}>
      <Field f={f} />
      <Bar data={data} f={f} />
      <Block f={f} />
      <Slabs f={f} />
      <Link f={f} />
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 12, FRAMES - 30, FRAMES], [0, 0.28, 0.28, 0], clamp)} />
      {[BURST, ...BREAKS.map((b) => b + CRACK)].map((at, k) => (
        <Sequence key={at} from={at - 2}><Audio src={staticFile('audio/iceslab.wav')} volume={k === 0 ? 0.34 : 0.24} /></Sequence>
      ))}
      <Sequence from={BOT_IN}><Audio src={staticFile('audio/silk.wav')} volume={0.1} /></Sequence>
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
      <Field f={120} />
      <Bar data={data} f={120} still={HOLD} />
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <defs>
          <linearGradient id="iceFill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={ICE_HI} stopOpacity={0.85} />
            <stop offset="1" stopColor={ICE_EDGE} stopOpacity={0.7} />
          </linearGradient>
        </defs>
        <g opacity={0.75}><Burst x={BX} y={BY} w={BW} h={BH} ix={BIX} iy={BIY} t={11} seed="blockburst" n={14} /></g>
      </svg>
      <Slab f={120} at={-1} breakAt={99999} seed="cover"><Opening /></Slab>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
