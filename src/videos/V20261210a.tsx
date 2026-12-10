import '@fontsource/lilita-one/400.css';
import {Lottie} from '@remotion/lottie';
import React, {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {
  AbsoluteFill, Audio, Easing, Freeze, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, random, spring,
  staticFile, useCurrentFrame,
} from 'remotion';
import {BODY, GiftData, clamp, useGifts} from '../kit';
import type {CustomVideo} from './registry';

// "GILOS" — Vice Cream #388840 (Vanilla model, Lemongrass backdrop, Cherry symbol 0.4%). The idea comes from the
// gift's own Cherry symbol: the cherry on top. Frame one already carries the offer, the blue ice-cream packet and a big
// cherry in mid-fall. At 0.13 s the cherry hits the packet, the packet squeezes and bursts open (the gift's own
// animation), the cherry bounces up to the right and lands on top of the vanilla scoop at 1.1 s. It stays there for
// the rest of the video and hops once whenever a new block of text arrives. Text squishes in like soft ice cream and
// melts down on the way out. A sunny lemongrass ice-cream counter, silent, calm pads.
const ID = 'V20261210a';
const GIFT = 'vicecream-388840'; // Vanilla 2%, Lemongrass 1.5%, Cherry 0.4%; 750 so‘m a day
const HEAD = "'Lilita One', sans-serif";

// Palette. Gift: blue packet, orange wafer cone, vanilla scoop, on its Lemongrass backdrop (#aeb85a / #559345).
// Background family: lemongrass yellow-greens and a deep olive counter; accent: cherry red (complementary to the
// greens, the gift's own symbol); neutrals: vanilla cream and an olive-black ink. No extra hue (blue only in the gift).
const BG = ['#dce393', '#c5cd6c', '#a6b44f'];
const COUNTER = ['#5f6d22', '#4b5718', '#3a4412'];
const CHERRY = '#d42136';
const CHERRY_HI = '#ff6f7b';
const CHERRY_LO = '#8c1222';
const CREAM = '#fff6df';
const INK = '#262c0c';
const STEM = '#4d5a16';

// Timeline (30 fps).
const FRAMES = 585; // 19.5 s
const HIT = 4; // the cherry hits the packet
const LAND = 33; // the cherry lands on the scoop (the gift reaches pose 110 here)
const L0 = 44; // gift pose (60 fps lottie frames) at frame 0: the packet; plays two lottie frames per video frame
const HOLD = 110; // the square, whole cone the scene holds on
const BLOCKS = [
  {at: 0, out: 130},
  {at: 140, out: 272},
  {at: 282, out: 414},
  {at: 424},
];
const HOPS = [140, 282, 424]; // the cherry hops when a block arrives
const BOT_IN = 452;
const LINK_IN = 486;

// Gift box: pose 110 has the scoop top at (0.475, 0.234) of the box and the cone bottom at 0.75.
const BOX = 1100;
const GCX = 497;
const GCY = 1225;
const SCOOP_X = GCX - BOX / 2 + 0.475 * BOX; // ≈ 470
const SCOOP_Y = GCY - BOX / 2 + 0.236 * BOX; // ≈ 935
const R = 72; // cherry radius
const REST = {x: SCOOP_X + 4, y: SCOOP_Y + 14 - R}; // cherry centre resting on the scoop (slightly sunk in)
const START = {x: 600, y: 786}; // frame 0, in mid-fall above the packet
const IMPACT = {x: 540, y: 838}; // touching the packet's top edge
const APEX = {x: 790, y: 735}; // the bounce goes up and to the right, clear of the text

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([`400 10px 'Lilita One'`, `800 10px Manrope`]
      .map((font) => document.fonts.load(font, 'Kuniga 750 so‘m 0,4% 3–30 ↑ @ArendagaGiftBot o‘g‘ SOVG‘A')))
      .then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

/** Gift pose at video frame f: plays the packet bursting from L0 to HOLD, then holds the square cone. */
const giftPose = (f: number) => Math.min(HOLD, L0 + f * 2);

/** Cherry centre, rotation and squash at frame f. */
const cherryAt = (f: number) => {
  if (f <= HIT) {
    const t = f / HIT;
    return {x: interpolate(t, [0, 1], [START.x, IMPACT.x]), y: interpolate(t * t, [0, 1], [START.y, IMPACT.y]), rot: 70, sq: 0};
  }
  if (f <= LAND) {
    // bounce: a parabola from IMPACT through APEX to REST
    const t = (f - HIT) / (LAND - HIT);
    const ta = 0.38; // where the apex falls in time
    const y = t < ta
      ? interpolate(t, [0, ta], [IMPACT.y, APEX.y], {easing: Easing.out(Easing.quad)})
      : interpolate(t, [ta, 1], [APEX.y, REST.y], {easing: Easing.in(Easing.quad)});
    const xx = t < ta ? interpolate(t, [0, ta], [IMPACT.x, APEX.x], {easing: Easing.out(Easing.sin)}) : interpolate(t, [ta, 1], [APEX.x, REST.x], {easing: Easing.in(Easing.sin)});
    const sq = f - HIT < 4 ? Math.sin(((f - HIT) / 4) * Math.PI) * 0.18 : 0;
    return {x: xx, y, rot: interpolate(t, [0, 1], [70, 360]), sq};
  }
  // resting, with small hops when a block arrives
  let y = REST.y;
  let sq = 0;
  let rot = Math.sin((f - LAND) / 22) * 3;
  const land = f - LAND;
  if (land >= 0 && land < 12) sq = Math.sin((land / 12) * Math.PI) * 0.16 * Math.exp(-land / 6);
  for (const h of HOPS) {
    const t = f - h;
    if (t >= 0 && t < 14) {
      y -= Math.sin((t / 14) * Math.PI) * 45;
      rot += Math.sin((t / 14) * Math.PI) * 10;
    }
    const lt = t - 14;
    if (lt >= 0 && lt < 10) sq = Math.sin((lt / 10) * Math.PI) * 0.14 * Math.exp(-lt / 5);
  }
  return {x: REST.x, y, rot, sq};
};

/** Is the cherry pressing on the cone right now (it squashes a little too)? */
const coneSquash = (f: number) => {
  const marks = [LAND, ...HOPS.map((h) => h + 14)];
  for (const m of marks) {
    const t = f - m;
    if (t >= 0 && t < 12) return Math.sin((t / 12) * Math.PI) * 0.03 * Math.exp(-t / 6);
  }
  return 0;
};

/** The counter, the light behind the gift, an awning edge at the very top and a few slow sprinkles. */
const Scene: React.FC<{f: number}> = ({f}) => {
  const sprinkles = useMemo(() => Array.from({length: 16}).map((_, i) => {
    // keep them out of the text column: left and right margins below y 760, or the far right above it
    const side = i % 3;
    const x = side === 0 ? 30 + random(`sx${i}`) * 160 : side === 1 ? 900 + random(`sx${i}`) * 150 : 820 + random(`sx${i}`) * 220;
    return {x, y0: random(`sy${i}`) * 1900, sp: 0.6 + random(`ss${i}`) * 0.7, rot: random(`sr${i}`) * 360,
      c: [CREAM, CHERRY, COUNTER[0]][i % 3], lowOnly: side !== 2};
  }), []);
  const scallops = Array.from({length: 10});
  return (
    <AbsoluteFill style={{background: `radial-gradient(ellipse 85% 60% at 47% 62%, ${BG[0]} 0%, ${BG[1]} 55%, ${BG[2]} 100%)`}}>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        {/* the awning edge: cream and lemongrass stripes with a scalloped hem, inside the top bar only */}
        {Array.from({length: 10}).map((_, i) => (
          <rect key={i} x={i * 108} y={0} width={108} height={130} fill={i % 2 ? BG[2] : CREAM} />
        ))}
        {scallops.map((_, i) => (
          <circle key={`s${i}`} cx={i * 108 + 54} cy={130} r={54} fill={i % 2 ? BG[2] : CREAM} />
        ))}
        <rect x={0} y={128} width={1080} height={4} fill={INK} opacity={0.08} />
        {/* soft light behind the gift */}
        <circle cx={470} cy={1170} r={420} fill={CREAM} opacity={0.28} />
        <circle cx={470} cy={1170} r={300} fill={CREAM} opacity={0.22} />
        {sprinkles.map((s, i) => {
          const y = ((s.y0 + f * s.sp * 2) % 2000) - 40;
          if (s.lowOnly && y < 760) return null;
          if (!s.lowOnly && y > 800) return null;
          return <rect key={i} x={s.x} y={y} width={34} height={11} rx={5.5} fill={s.c} opacity={0.75}
            transform={`rotate(${s.rot + f * 0.6} ${s.x + 17} ${y + 5.5})`} />;
        })}
        {/* the counter the cone stands on */}
        <rect x={0} y={1492} width={1080} height={428} fill={COUNTER[1]} />
        <rect x={0} y={1492} width={1080} height={22} fill={COUNTER[0]} />
        <rect x={0} y={1514} width={1080} height={8} fill={COUNTER[2]} opacity={0.6} />
        {Array.from({length: 7}).map((_, i) => (
          <rect key={`p${i}`} x={i * 170 - 20} y={1560} width={110} height={360} rx={18} fill={COUNTER[2]} opacity={0.35} />
        ))}
        <ellipse cx={470} cy={1496} rx={210} ry={20} fill={INK} opacity={0.28} />
      </svg>
    </AbsoluteFill>
  );
};

const IceCream: React.FC<{data: GiftData; f: number; still?: boolean}> = ({data, f, still}) => {
  const anim = useRef<{goToAndStop: (v: number, isFrame: boolean) => void} | null>(null);
  const pose = still ? 0 : giftPose(f);
  const json = useMemo(() => (still ? {...data.gift, ip: HOLD} : data.gift), [data, still]);
  useLayoutEffect(() => {
    if (!anim.current) return;
    anim.current.goToAndStop(pose === 0 ? 1 : pose - 1, true);
    anim.current.goToAndStop(pose, true);
  });
  // the packet squeezes under the cherry's hit
  const hit = f - HIT;
  const packSq = !still && hit >= 0 && hit < 6 ? Math.sin((hit / 6) * Math.PI) * 0.06 : 0;
  const sq = still ? 0 : coneSquash(f) + packSq;
  return (
    <div style={{position: 'absolute', left: GCX - BOX / 2, top: GCY - BOX / 2, width: BOX, height: BOX,
      transform: `scale(${1 + sq}, ${1 - sq})`, transformOrigin: '50% 75%', filter: 'drop-shadow(0 18px 22px rgba(38,44,12,.30))'}}>
      <Freeze frame={pose}>
        <Lottie animationData={json} renderer="canvas" style={{width: BOX, height: BOX}}
          onAnimationLoaded={(a) => {
            anim.current = a;
            a.goToAndStop(pose === 0 ? 1 : pose - 1, true);
            a.goToAndStop(pose, true);
          }} />
      </Freeze>
    </div>
  );
};

/** A flat, glossy cherry with its stem and a leaf; centre at (0,0), radius R. */
const CherryShape: React.FC = () => (
  <g>
    <defs>
      <radialGradient id="cherry" cx="0.36" cy="0.34" r="0.75">
        <stop offset="0" stopColor={CHERRY_HI} />
        <stop offset="0.45" stopColor={CHERRY} />
        <stop offset="1" stopColor={CHERRY_LO} />
      </radialGradient>
    </defs>
    <path d={`M 4 ${-R + 14} C 10 ${-R - 40}, 34 ${-R - 82}, 70 ${-R - 104}`} stroke={STEM} strokeWidth={11} strokeLinecap="round" fill="none" />
    <path d={`M 52 ${-R - 92} C 76 ${-R - 132}, 128 ${-R - 128}, 142 ${-R - 104} C 112 ${-R - 82}, 72 ${-R - 78}, 52 ${-R - 92} Z`}
      fill={COUNTER[0]} />
    <path d={`M 60 ${-R - 92} C 88 ${-R - 104}, 112 ${-R - 108}, 136 ${-R - 105}`} stroke={BG[0]} strokeWidth={3} fill="none" opacity={0.7} />
    <path d={`M 0 ${-R + 16} C ${-R * 0.75} ${-R - 6}, ${-R - 6} ${-R * 0.35}, ${-R} 6 C ${-R} ${R * 0.62}, ${-R * 0.5} ${R}, 0 ${R}
      C ${R * 0.5} ${R}, ${R} ${R * 0.62}, ${R} 6 C ${R + 6} ${-R * 0.35}, ${R * 0.75} ${-R - 6}, 0 ${-R + 16} Z`} fill="url(#cherry)" />
    <ellipse cx={-26} cy={-22} rx={20} ry={13} fill="#ffffff" opacity={0.75} transform="rotate(-30 -26 -22)" />
    <circle cx={-6} cy={-44} r={5} fill="#ffffff" opacity={0.6} />
  </g>
);

const Cherry: React.FC<{f: number; still?: boolean}> = ({f, still}) => {
  const c = still ? {x: REST.x, y: REST.y, rot: 0, sq: 0} : cherryAt(f);
  // speed lines while falling at the start
  const fallO = still ? 0 : interpolate(f, [0, HIT], [0.8, 0], clamp);
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
      {fallO > 0 && [-34, 0, 34].map((dx, i) => (
        <line key={i} x1={c.x + dx + 10} y1={c.y - R - 12 - i * 6} x2={c.x + dx + 18} y2={c.y - R - 62 - i * 6} stroke={CREAM}
          strokeWidth={9} strokeLinecap="round" opacity={fallO} />
      ))}
      <ellipse cx={c.x} cy={c.y + R - 6} rx={R * 0.9} ry={12} fill={INK} opacity={!still && f < LAND ? 0 : 0.22} />
      <g transform={`translate(${c.x} ${c.y + R}) scale(${1 + c.sq} ${1 - c.sq}) translate(0 ${-R}) rotate(${c.rot})`}>
        <CherryShape />
      </g>
    </svg>
  );
};

const head = (size: number, color: string): React.CSSProperties =>
  ({fontFamily: HEAD, fontWeight: 400, fontSize: size, color, lineHeight: 1, whiteSpace: 'nowrap'});
const body = (size: number, color: string): React.CSSProperties =>
  ({fontFamily: BODY, fontWeight: 800, fontSize: size, color, lineHeight: 1.1, whiteSpace: 'nowrap'});
const sticker = (size: number) => ({textShadow: `0 ${size * 0.04}px 0 ${INK}`});

const Tag: React.FC<{text: string}> = ({text}) => (
  <div style={{display: 'inline-block', ...body(38, CREAM), background: CHERRY, padding: '10px 26px 12px', borderRadius: 999,
    letterSpacing: 1.5, boxShadow: `0 5px 0 ${CHERRY_LO}`}}>
    {text}
  </div>
);

/** A block of text that squishes in like soft ice cream (from the bottom-left) and melts down on the way out. */
const Block: React.FC<{f: number; at: number; out?: number; top?: number; children: React.ReactNode}> = ({f, at, out, top = 250, children}) => {
  const t = f - at;
  if (t < 0) return null;
  const s = at === 0 ? 1 : spring({frame: t, fps: 30, config: {damping: 9, stiffness: 170, mass: 0.6}});
  const sx = 1 + (1 - s) * 0.25;
  const sy = s;
  const m = out === undefined ? 0 : interpolate(f, [out - 8, out], [0, 1], {...clamp, easing: Easing.in(Easing.cubic)});
  if (m >= 1) return null;
  return (
    <div style={{position: 'absolute', left: 72, top, transformOrigin: '0% 100%', opacity: Math.min(1, s * 2) * (1 - m),
      transform: `translateY(${m * 60}px) scale(${sx * (1 + m * 0.15)}, ${Math.max(0, sy * (1 - m * 0.7))})`}}>
      {children}
    </div>
  );
};

const Price: React.FC<{big?: number}> = ({big = 220}) => (
  <>
    <div style={{...head(96, INK), marginTop: 26}}>Kuniga</div>
    <div style={{display: 'flex', alignItems: 'baseline', gap: 28, marginTop: 4}}>
      <div style={{...head(big, CHERRY), ...sticker(big)}}>750</div>
      <div style={{...head(big * 0.56, INK)}}>so‘m</div>
    </div>
  </>
);

const Opening: React.FC = () => (
  <div>
    <Tag text="TELEGRAM NFT SOVG‘A IJARASI" />
    <Price />
  </div>
);

const Rare: React.FC = () => (
  <div>
    <Tag text="VICE CREAM" />
    <div style={{...head(100, INK), marginTop: 30}}>Cherry belgisi</div>
    <div style={{display: 'flex', alignItems: 'baseline', gap: 24, marginTop: 12}}>
      <div style={head(80, INK)}>atigi</div>
      <div style={{...head(180, CHERRY), ...sticker(180)}}>0,4%</div>
    </div>
  </div>
);

const Term: React.FC = () => (
  <div>
    <Tag text="IJARA MUDDATI" />
    <div style={{display: 'flex', alignItems: 'baseline', gap: 26, marginTop: 30}}>
      <div style={{...head(200, CHERRY), ...sticker(200)}}>3–30</div>
      <div style={head(120, INK)}>kun</div>
    </div>
    <div style={{...body(62, INK), marginTop: 22}}>Profilingizda turadi</div>
  </div>
);

const Final: React.FC = () => (
  <div style={{display: 'flex', alignItems: 'baseline', gap: 24}}>
    <div style={head(84, INK)}>Kuniga</div>
    <div style={{...head(190, CHERRY), ...sticker(190)}}>750</div>
    <div style={head(106, INK)}>so‘m</div>
  </div>
);

const BotLine: React.FC<{f: number}> = ({f}) => {
  if (f < BOT_IN) return null;
  const b = spring({frame: f - BOT_IN, fps: 30, config: {damping: 10, stiffness: 160, mass: 0.6}});
  const l = f < LINK_IN ? 0 : spring({frame: f - LINK_IN, fps: 30, config: {damping: 10, stiffness: 160, mass: 0.6}});
  return (
    <div style={{position: 'absolute', left: 72, top: 476}}>
      <div style={{display: 'inline-flex', alignItems: 'center', gap: 18, padding: '10px 36px 10px 10px', borderRadius: 999,
        background: CREAM, boxShadow: `0 6px 0 ${COUNTER[1]}`, opacity: Math.min(1, b * 2), transformOrigin: '0% 100%',
        transform: `scale(${1 + (1 - b) * 0.25}, ${b})`}}>
        <Img src={staticFile('logo.png')} style={{width: 84, height: 84, borderRadius: '50%'}} />
        <div style={body(58, INK)}>@ArendagaGiftBot</div>
      </div>
      <div style={{...body(54, CHERRY), marginTop: 24, marginLeft: 8, opacity: Math.min(1, l * 2), transformOrigin: '0% 100%',
        transform: `scale(${1 + (1 - l) * 0.25}, ${l})`}}>↑ Havola profilda</div>
    </div>
  );
};

const Frame: React.FC<{data: GiftData; f: number; still?: boolean}> = ({data, f, still}) => (
  <>
    <Scene f={still ? 40 : f} />
    <IceCream data={data} f={f} still={still} />
    <Cherry f={f} still={still} />
  </>
);

const Video: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  const f = useCurrentFrame();
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: BG[1], overflow: 'hidden'}}>
      <Frame data={data} f={f} />
      <Block f={f} at={BLOCKS[0].at} out={BLOCKS[0].out}><Opening /></Block>
      <Block f={f} at={BLOCKS[1].at} out={BLOCKS[1].out}><Rare /></Block>
      <Block f={f} at={BLOCKS[2].at} out={BLOCKS[2].out}><Term /></Block>
      <Block f={f} at={BLOCKS[3].at}><Final /></Block>
      <BotLine f={f} />
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 10, FRAMES - 30, FRAMES], [0, 0.27, 0.27, 0], clamp)} />
      <Sequence from={HIT + 2}><Audio src={staticFile('audio/foil.wav')} volume={0.32} /></Sequence>
      <Sequence from={LAND - 1}><Audio src={staticFile('audio/cherryplop.wav')} volume={0.4} /></Sequence>
      {HOPS.map((h) => (
        <Sequence key={h} from={h + 13}><Audio src={staticFile('audio/cherryplop.wav')} volume={0.22} /></Sequence>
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
    <AbsoluteFill style={{background: BG[1], overflow: 'hidden'}}>
      <Frame data={data} f={0} still />
      <Block f={0} at={0}><Opening /></Block>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
