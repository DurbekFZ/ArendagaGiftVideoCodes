import '@fontsource/chakra-petch/700.css';
import {Lottie} from '@remotion/lottie';
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {
  AbsoluteFill, Audio, Easing, Freeze, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, random, spring,
  staticFile, useCurrentFrame,
} from 'remotion';
import {BODY, GiftData, clamp, useGifts} from '../kit';
import type {CustomVideo} from './registry';

// "RADAR" — Surge Board #19409. A deep-sea sonar screen in the gift's own Silver Blue family: rings, ticks, a slow sweep
// that lights up faint blips, and in the middle, locked inside four amber brackets, the shark board itself. At every
// change of text the screen sends out a pulse and the board rides its own wave with the fish jumping over it. Text sits
// above the screen, centred, and arrives behind a short amber scan line. Silent, calm pad music in D minor.
const ID = 'V20261206c';
const GIFT = 'surgeboard-19409'; // model 4%, Silver Blue backdrop 1%, Eagle symbol 0.4%; 850 so‘m a day
const HEAD = "'Chakra Petch', sans-serif";

// Palette. Gift: white-and-ice board, cobalt outline, red jaw. Background family: the backdrop's Silver Blue taken deep
// (its own pattern colour #15374b and darker); accent: amber (blue's complement, warm like the jaw); neutrals: ice white
// and the backdrop's silver blue for lines. No extra hue.
const DEEP = ['#1f5069', '#123448', '#091c29'];
const LINE = '#80a4b8';
const AMBER = '#ffb547';
const ICE = '#eef6f9';
const INK = '#0b1f2c';

// Timeline (30 fps).
const FRAMES = 591; // 19.7 s
const BLOCKS = [
  {at: 0, out: 128},
  {at: 136, out: 266},
  {at: 274, out: 410},
  {at: 418},
];
const PULSES = [4, 136, 274, 418];
const PLAYS = [4, 136, 418]; // the gift's own cycle (wave + fish) plays here; between plays it holds pose 0
const BOT_IN = 450;
const LINK_IN = 482;
const REVEAL = 8;
const FADE = 6;

// Radar screen: centred on x = 470 (left of Instagram's button column), lower half.
const CX = 470;
const CY = 1185;
const R = 372;
const GIFT_BOX = 1000;
const GX = CX + 22; // the board's pose-0 diagonal leans left of its box centre

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([`700 10px "Chakra Petch"`, `800 10px Manrope`]
      .map((font) => document.fonts.load(font, 'Kuniga 850 so‘m 0,4% 3–30 ↑ @ArendagaGiftBot o‘g‘ SOVG‘A')))
      .then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

const sweepAngle = (f: number) => (f * 4 + 300) % 360; // one turn every 3 s; 0° = up, clockwise

/** Deep water: radial glow around the screen, wide faint rings, drifting specks. */
const Sea: React.FC<{f: number}> = ({f}) => (
  <AbsoluteFill style={{background: `radial-gradient(circle at ${CX}px ${CY}px, ${DEEP[0]} 0px, ${DEEP[1]} 640px, ${DEEP[2]} 1300px)`}}>
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
      {[520, 680, 860, 1060].map((r) => (
        <circle key={r} cx={CX} cy={CY} r={r} fill="none" stroke={LINE} strokeOpacity={0.09} strokeWidth={2} />
      ))}
      {Array.from({length: 46}).map((_, i) => {
        const x0 = random(`x${i}`) * 1080;
        const y0 = random(`y${i}`) * 1920;
        const sp = 0.25 + random(`s${i}`) * 0.6;
        const y = ((y0 - f * sp) % 1920 + 1920) % 1920;
        const x = x0 + Math.sin(f / 40 + i) * 8;
        const r = 1.5 + random(`r${i}`) * 3;
        return <circle key={i} cx={x} cy={y} r={r} fill={ICE} opacity={0.12 + random(`o${i}`) * 0.18} />;
      })}
    </svg>
  </AbsoluteFill>
);

const BLIPS = Array.from({length: 9}).map((_, i) => ({a: random(`ba${i}`) * 360, r: 150 + random(`br${i}`) * 200}));

/** The sonar screen: rings, cross, ticks, rotating sweep with a trailing wedge, blips lit by the sweep, pulses. */
const Screen: React.FC<{f: number}> = ({f}) => {
  const lead = sweepAngle(f);
  const pulses = PULSES.map((p) => f - p).filter((t) => t >= 0 && t < 40);
  return (
    <>
      <div style={{position: 'absolute', left: CX - R, top: CY - R, width: R * 2, height: R * 2, borderRadius: '50%', overflow: 'hidden',
        background: `radial-gradient(circle, rgba(128,164,184,.16) 0%, rgba(128,164,184,.05) 70%, rgba(128,164,184,.1) 100%)`}}>
        <div style={{position: 'absolute', inset: 0,
          background: `conic-gradient(from ${lead - 80}deg, rgba(150,205,225,0) 0deg, rgba(150,205,225,.30) 80deg, rgba(150,205,225,0) 80.5deg)`}} />
      </div>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        {[R * 0.36, R * 0.68, R].map((r, i) => (
          <circle key={r} cx={CX} cy={CY} r={r} fill="none" stroke={LINE} strokeOpacity={i === 2 ? 0.75 : 0.35} strokeWidth={i === 2 ? 5 : 2.5} />
        ))}
        <line x1={CX - R} y1={CY} x2={CX + R} y2={CY} stroke={LINE} strokeOpacity={0.25} strokeWidth={2} />
        <line x1={CX} y1={CY - R} x2={CX} y2={CY + R} stroke={LINE} strokeOpacity={0.25} strokeWidth={2} />
        {Array.from({length: 72}).map((_, i) => {
          const a = (i * 5 * Math.PI) / 180;
          const long = i % 6 === 0;
          const r1 = R + 12;
          const r2 = R + (long ? 40 : 24);
          return <line key={i} x1={CX + Math.sin(a) * r1} y1={CY - Math.cos(a) * r1} x2={CX + Math.sin(a) * r2} y2={CY - Math.cos(a) * r2}
            stroke={LINE} strokeOpacity={long ? 0.7 : 0.35} strokeWidth={long ? 4 : 2} />;
        })}
        {BLIPS.map((b, i) => {
          const behind = ((lead - b.a) % 360 + 360) % 360;
          const glow = Math.exp(-behind / 55);
          const a = (b.a * Math.PI) / 180;
          return <circle key={i} cx={CX + Math.sin(a) * b.r} cy={CY - Math.cos(a) * b.r} r={7 + glow * 5} fill={ICE} opacity={0.08 + glow * 0.6} />;
        })}
        {/* leading edge of the sweep */}
        <line x1={CX} y1={CY} x2={CX + Math.sin((lead * Math.PI) / 180) * R} y2={CY - Math.cos((lead * Math.PI) / 180) * R}
          stroke={ICE} strokeOpacity={0.55} strokeWidth={4} strokeLinecap="round" />
        {pulses.map((t) => {
          const p = t / 40;
          return <circle key={t} cx={CX} cy={CY} r={60 + p * (R + 260)} fill="none" stroke={AMBER} strokeWidth={8 * (1 - p) + 1}
            strokeOpacity={0.7 * (1 - p)} />;
        })}
      </svg>
    </>
  );
};

/** Gift frame: holds pose 0 (square, full-length diagonal) and plays its own 180-frame cycle (60 fps) at PLAYS. */
const giftFrame = (f: number) => {
  for (const p of PLAYS) {
    if (f >= p && f < p + 90) return (f - p) * 2;
  }
  return 0;
};

const Board: React.FC<{data: GiftData; f: number; still?: boolean}> = ({data, f, still}) => {
  const anim = useRef<{goToAndStop: (v: number, isFrame: boolean) => void} | null>(null);
  const target = still ? 0 : giftFrame(f);
  useLayoutEffect(() => {
    if (!anim.current) return;
    anim.current.goToAndStop(target === 0 ? 1 : target - 1, true);
    anim.current.goToAndStop(target, true);
  });
  const bob = still ? 0 : Math.sin(f / 22) * 9;
  return (
    <>
      <div style={{position: 'absolute', left: CX - 300, top: CY - 300, width: 600, height: 600, borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(238,246,249,.22) 0%, rgba(238,246,249,0) 68%)'}} />
      <div style={{position: 'absolute', left: GX - GIFT_BOX / 2, top: CY - GIFT_BOX / 2 + bob, width: GIFT_BOX, height: GIFT_BOX,
        filter: 'drop-shadow(0 24px 30px rgba(4,14,22,.55))'}}>
        <Freeze frame={target}>
          <Lottie animationData={data.gift} renderer="canvas" style={{width: GIFT_BOX, height: GIFT_BOX}}
            onAnimationLoaded={(a) => {
              anim.current = a;
              a.goToAndStop(target === 0 ? 1 : target - 1, true);
              a.goToAndStop(target, true);
            }} />
        </Freeze>
      </div>
    </>
  );
};

/** Four amber lock-on brackets around the board; they snap tighter at every pulse. */
const Brackets: React.FC<{f: number}> = ({f}) => {
  const last = [...PULSES].reverse().find((p) => f >= p);
  const s = last === undefined ? 1 : 1 + 0.1 * (1 - spring({frame: f - last, fps: 30, config: {damping: 11, stiffness: 170}}));
  const box = {l: 148, r: 800, t: 866, b: 1500};
  const arm = 74;
  const cx = (box.l + box.r) / 2;
  const cy = (box.t + box.b) / 2;
  const corners: [number, number, number, number][] = [[box.l, box.t, 1, 1], [box.r, box.t, -1, 1], [box.l, box.b, 1, -1], [box.r, box.b, -1, -1]];
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
      <g transform={`translate(${cx} ${cy}) scale(${s}) translate(${-cx} ${-cy})`}>
        {corners.map(([x, y, dx, dy], i) => (
          <path key={i} d={`M ${x} ${y + dy * arm} L ${x} ${y} L ${x + dx * arm} ${y}`} fill="none" stroke={AMBER} strokeWidth={10}
            strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </g>
    </svg>
  );
};

const head = (size: number, color: string): React.CSSProperties =>
  ({fontFamily: HEAD, fontWeight: 700, fontSize: size, color, lineHeight: 0.95, letterSpacing: -size * 0.01, whiteSpace: 'nowrap'});
const body = (size: number, color: string): React.CSSProperties =>
  ({fontFamily: BODY, fontWeight: 800, fontSize: size, color, lineHeight: 1.1, whiteSpace: 'nowrap'});

const Tag: React.FC<{text: string}> = ({text}) => (
  <div style={{display: 'inline-block', ...body(40, INK), background: AMBER, padding: '10px 24px 12px', borderRadius: 12, letterSpacing: 1.5}}>{text}</div>
);

/** A block of text, centred on the frame above the screen. Revealed top to bottom behind an amber scan line (8 frames),
 * held, then faded out whole. */
const Block: React.FC<{f: number; at: number; out?: number; children: React.ReactNode}> = ({f, at, out, children}) => {
  const p = at === 0 ? 1 : interpolate(f, [at, at + REVEAL], [0, 1], {...clamp, easing: Easing.out(Easing.quad)});
  const o = out === undefined ? 1 : interpolate(f, [out - FADE, out], [1, 0], clamp);
  if (p <= 0 || o <= 0) return null;
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: 262, display: 'flex', justifyContent: 'center', opacity: o}}>
      <div style={{position: 'relative', textAlign: 'center'}}>
        <div style={{clipPath: `inset(0 -40px ${(1 - p) * 100}% -40px)`}}>{children}</div>
        {p < 1 && <div style={{position: 'absolute', left: -60, right: -60, top: `${p * 100}%`, height: 6, borderRadius: 3,
          background: AMBER, boxShadow: `0 0 24px ${AMBER}`}} />}
      </div>
    </div>
  );
};

const Price: React.FC = () => (
  <div>
    <Tag text="TELEGRAM NFT SOVG‘A IJARASI" />
    <div style={{...head(100, ICE), marginTop: 30}}>Kuniga</div>
    <div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 28, marginTop: 4}}>
      <div style={head(250, AMBER)}>850</div>
      <div style={head(130, ICE)}>so‘m</div>
    </div>
  </div>
);

const Rare: React.FC = () => (
  <div>
    <Tag text="NODIR TOPILDI" />
    <div style={{...head(116, ICE), marginTop: 34}}>Eagle belgisi</div>
    <div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 30, marginTop: 10}}>
      <div style={head(100, ICE)}>atigi</div>
      <div style={head(230, AMBER)}>0,4%</div>
    </div>
  </div>
);

const Term: React.FC = () => (
  <div>
    <Tag text="IJARA" />
    <div style={{...head(132, ICE), marginTop: 34}}>3 kundan</div>
    <div style={{...head(132, AMBER), marginTop: 8}}>30 kungacha</div>
    <div style={{...body(66, ICE), marginTop: 28}}>profilingizda turadi</div>
  </div>
);

const Final: React.FC<{f: number}> = ({f}) => {
  const b = spring({frame: f - BOT_IN, fps: 30, config: {damping: 14, stiffness: 160}});
  const l = interpolate(f, [LINK_IN, LINK_IN + 8], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  return (
    <div>
      <div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 26}}>
        <div style={head(100, ICE)}>Kuniga</div>
        <div style={head(190, AMBER)}>850</div>
        <div style={head(100, ICE)}>so‘m</div>
      </div>
      <div style={{height: 120, marginTop: 30, display: 'flex', justifyContent: 'center'}}>
        {f >= BOT_IN && (
          <div style={{display: 'inline-flex', alignItems: 'center', gap: 18, padding: '10px 36px 10px 10px', borderRadius: 999,
            background: ICE, opacity: Math.min(1, b * 1.4), transform: `translateY(${(1 - b) * 40}px) scale(${0.9 + 0.1 * b})`}}>
            <Img src={staticFile('logo.png')} style={{width: 84, height: 84, borderRadius: '50%'}} />
            <div style={body(58, INK)}>@ArendagaGiftBot</div>
          </div>
        )}
      </div>
      <div style={{...body(52, ICE), marginTop: 26, opacity: l, transform: `translateY(${(1 - l) * 20}px)`}}>↑ Havola profilda</div>
    </div>
  );
};

const Frame: React.FC<{data: GiftData; f: number; still?: boolean}> = ({data, f, still}) => (
  <>
    <Sea f={f} />
    <Screen f={f} />
    <Board data={data} f={f} still={still} />
    <Brackets f={f} />
  </>
);

const Video: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  const f = useCurrentFrame();
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: DEEP[2], overflow: 'hidden'}}>
      <Frame data={data} f={f} />
      <Block f={f} at={BLOCKS[0].at} out={BLOCKS[0].out}><Price /></Block>
      <Block f={f} at={BLOCKS[1].at} out={BLOCKS[1].out}><Rare /></Block>
      <Block f={f} at={BLOCKS[2].at} out={BLOCKS[2].out}><Term /></Block>
      <Block f={f} at={BLOCKS[3].at}><Final f={f} /></Block>
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 12, FRAMES - 30, FRAMES], [0, 0.28, 0.28, 0], clamp)} />
      {PULSES.map((p, i) => (
        <Sequence key={p} from={Math.max(0, p - 3)}><Audio src={staticFile('audio/depthswell.wav')} volume={i === 0 ? 0.32 : 0.22} /></Sequence>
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
    <AbsoluteFill style={{background: DEEP[2], overflow: 'hidden'}}>
      <Frame data={data} f={0} still />
      <Block f={0} at={0}><Price /></Block>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
