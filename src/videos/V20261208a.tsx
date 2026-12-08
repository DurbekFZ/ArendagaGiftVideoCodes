import '@fontsource/rubik/800.css';
import '@fontsource/rubik/900.css';
import {Lottie} from '@remotion/lottie';
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {
  AbsoluteFill, Audio, Easing, Freeze, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, random, spring,
  staticFile, useCurrentFrame,
} from 'remotion';
import {BODY, GiftData, clamp, useGifts} from '../kit';
import type {CustomVideo} from './registry';

// "QOG‘OZ DENGIZ" — Surge Board #25384 (Graffiti). A winter sea cut from paper: a pale ice sky with paper snowflakes and a
// pale lime paper sun, and below it layered paper waves in the gift's own Sapphire blues, rocking slowly. The board rides
// on top of them. Format: two questions a first-time viewer would ask, answered. Every new answer arrives on a paper
// wave: a stack of four paper bands rolls up through the whole frame, and as it passes the next card is there and the
// board rides its own wave. Silent, calm pad music in E major.
const ID = 'V20261208a';
const GIFT = 'surgeboard-25384'; // Graffiti model 4%, Sapphire backdrop 1.2%, Tulip symbol 0.4%; 850 so‘m a day
const HEAD = "'Rubik', sans-serif";

// Palette. Gift: Sapphire family (center #58a3c8, edge #5379c2, pattern #0d45b6). Background family: those blues as paper,
// from ice to deep sapphire; accent: lime (split-complementary to the blue); neutrals: paper white and sapphire ink.
const SKY = ['#f1f6fc', '#dbe8f6', '#c4d9ef'];
const SEA = ['#a9c9ea', '#7ea8dd', '#5683cc', '#2b5cb5', '#123f96'];
const LIME = '#c8ec3c';
const PAPER = '#fdfcf7';
const INK = '#0b2557';

// Timeline (30 fps). Each WAVE is the frame at which the rolling paper fully covers the frame and the text changes.
const FRAMES = 585; // 19.5 s
const WAVES = [134, 268, 392];
const ROLL = 10; // frames from the band entering to full cover, and from full cover to leaving
const PLAYS = [10, 128, 262, 386]; // the gift's own cycle (dive + paint wave) plays here; between plays it holds pose 2
const BOT_IN = 424;
const LINK_IN = 450;

// The board: centred on x = 470, lower half, riding the paper sea.
const CX = 470;
const CY = 1170;
const GIFT_BOX = 1060;
const POSE = 2;

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([`800 10px Rubik`, `900 10px Rubik`, `800 10px Manrope`]
      .map((font) => document.fonts.load(font, 'Kuniga 850 so‘m 0,4% 3–30 ↑ @ArendagaGiftBot o‘g‘ SOVG‘A ?')))
      .then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

/** A wavy horizontal edge as SVG path commands, from x = -40 to 1120. */
const edge = (y: number, amp: number, len: number, phase: number, reverse = false) => {
  const pts: string[] = [];
  const xs = Array.from({length: 59}, (_, i) => -40 + i * 20);
  if (reverse) xs.reverse();
  xs.forEach((x, i) => {
    const yy = y + Math.sin((x / len) * Math.PI * 2 + phase) * amp + Math.sin((x / (len * 0.43)) * Math.PI * 2 + phase * 1.7) * amp * 0.25;
    pts.push(`${i === 0 ? '' : 'L'} ${x.toFixed(1)} ${yy.toFixed(1)}`);
  });
  return pts.join(' ');
};

/** Paper snowflake: six arms with little branches, cut from paper. */
const Flake: React.FC<{x: number; y: number; s: number; rot: number; o: number}> = ({x, y, s, rot, o}) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`} opacity={o}>
    {Array.from({length: 6}).map((_, i) => (
      <g key={i} transform={`rotate(${i * 60})`}>
        <rect x={-2.2} y={-20} width={4.4} height={20} rx={2} fill={PAPER} />
        <path d="M 0 -12 L -6 -17 M 0 -12 L 6 -17" stroke={PAPER} strokeWidth={3.4} strokeLinecap="round" />
      </g>
    ))}
    <circle r={4} fill={PAPER} />
  </g>
);

const FLAKES = Array.from({length: 13}).map((_, i) => ({
  x: 40 + random(`fx${i}`) * 1000, y0: random(`fy${i}`) * 520, s: 0.8 + random(`fs${i}`) * 1.1, sp: 0.35 + random(`fp${i}`) * 0.45,
  r: random(`fr${i}`) * 60, o: 0.75 + random(`fo${i}`) * 0.25,
}));

/** Sky, sun, snowflakes (kept to the band between the text and the sea) and the layered paper sea. */
const World: React.FC<{f: number; front: boolean}> = ({f, front}) => {
  const layers = [
    {y: 1318, amp: 26, len: 520, sp: 0.016, c: SEA[0]},
    {y: 1408, amp: 30, len: 610, sp: -0.02, c: SEA[1]},
    {y: 1508, amp: 28, len: 470, sp: 0.024, c: SEA[2]},
    {y: 1618, amp: 32, len: 560, sp: -0.018, c: SEA[3]},
    {y: 1738, amp: 26, len: 500, sp: 0.022, c: SEA[4]},
  ];
  const shown = front ? layers.slice(3) : layers.slice(0, 3);
  return (
    <>
      {!front && (
        <AbsoluteFill style={{background: `linear-gradient(180deg, ${SKY[0]} 0%, ${SKY[1]} 52%, ${SKY[2]} 72%)`}}>
          <div style={{position: 'absolute', left: 760, top: 1010, width: 400, height: 400, borderRadius: '50%',
            background: `radial-gradient(circle at 40% 38%, #f3fbd2 0%, #e6f6a2 70%, #dbef86 100%)`,
            boxShadow: '0 10px 0 rgba(11,37,87,.08)'}} />
          <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, filter: 'drop-shadow(0 4px 3px rgba(11,37,87,.18))'}}>
            {FLAKES.map((k, i) => {
              const y = 880 + ((k.y0 + f * k.sp) % 520);
              const fadeIn = interpolate(y, [880, 930, 1340, 1400], [0, 1, 1, 0], clamp);
              return <Flake key={i} x={k.x + Math.sin(f / 30 + i) * 14} y={y} s={k.s} rot={k.r + f * 0.4} o={k.o * fadeIn} />;
            })}
          </svg>
        </AbsoluteFill>
      )}
      {shown.map((l, i) => (
        <svg key={i} width={1080} height={1920} style={{position: 'absolute', inset: 0, filter: 'drop-shadow(0 -6px 8px rgba(11,37,87,.22))'}}>
          <path d={`M -40 1960 L ${edge(l.y + Math.sin(f / 40 + i) * 8, l.amp, l.len, f * l.sp * 6 + i * 1.3).slice(1)} L 1120 1960 Z`} fill={l.c} />
        </svg>
      ))}
    </>
  );
};

/** Gift frame: holds POSE (square, full-length diagonal) and plays its own 180-frame cycle (60 fps) at PLAYS. */
const giftFrame = (f: number) => {
  for (const p of PLAYS) {
    if (f >= p && f < p + 90) return Math.max(POSE, (f - p) * 2);
  }
  return POSE;
};

const Board: React.FC<{data: GiftData; f: number; still?: boolean}> = ({data, f, still}) => {
  const anim = useRef<{goToAndStop: (v: number, isFrame: boolean) => void} | null>(null);
  const target = still ? POSE : giftFrame(f);
  useLayoutEffect(() => {
    if (!anim.current) return;
    anim.current.goToAndStop(target - 1, true);
    anim.current.goToAndStop(target, true);
  });
  const bob = still ? 0 : Math.sin(f / 24) * 12;
  const tilt = still ? 0 : Math.sin(f / 31) * 1.6;
  return (
    <div style={{position: 'absolute', left: CX - GIFT_BOX / 2, top: CY - GIFT_BOX / 2 + bob, width: GIFT_BOX, height: GIFT_BOX,
      transform: `rotate(${tilt}deg)`, filter: 'drop-shadow(0 26px 22px rgba(11,37,87,.35))'}}>
      <Freeze frame={target}>
        <Lottie animationData={data.gift} renderer="canvas" style={{width: GIFT_BOX, height: GIFT_BOX}}
          onAnimationLoaded={(a) => {
            anim.current = a;
            a.goToAndStop(target - 1, true);
            a.goToAndStop(target, true);
          }} />
      </Freeze>
    </div>
  );
};

/** The rolling paper: four bands of the sea's blues roll up through the whole frame, slow in the middle. */
const Roll: React.FC<{f: number; at: number}> = ({f, at}) => {
  if (f < at - ROLL - 12 || f > at + ROLL + 2) return null;
  const band = 2300;
  const cols = [SEA[0], SEA[1], SEA[2], SEA[4]];
  return (
    <>
      {cols.map((c, i) => {
        const lead = (3 - i) * 2; // the lightest band leads, the darkest one covers the frame exactly at `at`
        const p = interpolate(f, [at - ROLL - lead, at + ROLL - lead], [0, 1], {...clamp, easing: Easing.bezier(0.3, 0.62, 0.7, 0.38)});
        const top = 1960 - p * (1960 + band + 140);
        if (top > 1980 || top + band < -80) return null;
        return (
          <svg key={i} width={1080} height={1920} style={{position: 'absolute', inset: 0, filter: 'drop-shadow(0 -10px 12px rgba(11,37,87,.28))'}}>
            <path d={`M ${edge(top, 34, 560, f * 0.2 + i).slice(1)} L ${edge(top + band, 34, 560, f * 0.2 + i + 2, true)} Z`} fill={c} />
          </svg>
        );
      })}
    </>
  );
};

const head = (size: number, color: string, weight = 800): React.CSSProperties =>
  ({fontFamily: HEAD, fontWeight: weight, fontSize: size, color, lineHeight: 0.98, letterSpacing: -size * 0.015, whiteSpace: 'nowrap'});
const body = (size: number, color: string): React.CSSProperties =>
  ({fontFamily: BODY, fontWeight: 800, fontSize: size, color, lineHeight: 1.1, whiteSpace: 'nowrap'});

/** A lime paper swash behind a word. */
const Swash: React.FC<{children: React.ReactNode; tilt?: number}> = ({children, tilt = -2.5}) => (
  <div style={{position: 'relative', display: 'inline-block'}}>
    <div style={{position: 'absolute', left: -22, right: -22, top: '14%', bottom: '2%', background: LIME, borderRadius: '28px 40px 26px 44px',
      transform: `rotate(${tilt}deg)`, boxShadow: '0 6px 0 rgba(11,37,87,.12)'}} />
    <div style={{position: 'relative'}}>{children}</div>
  </div>
);

/** A paper question tag with a little tail. */
const Ask: React.FC<{text: string}> = ({text}) => (
  <div style={{position: 'relative', display: 'inline-block', marginBottom: 34}}>
    <div style={{...body(54, INK), background: PAPER, padding: '16px 34px 20px', borderRadius: 26, boxShadow: '0 8px 0 rgba(11,37,87,.14)'}}>
      {text}
    </div>
    <svg width={44} height={30} style={{position: 'absolute', left: 46, bottom: -26}}>
      <path d="M 0 0 L 44 0 L 6 30 Z" fill={PAPER} />
    </svg>
  </div>
);

const Block: React.FC<{f: number; from: number; to?: number; children: React.ReactNode}> = ({f, from, to, children}) => {
  if (f < from || (to !== undefined && f >= to)) return null;
  const settle = from === 0 ? 1 : spring({frame: f - from - 4, fps: 30, config: {damping: 14, stiffness: 120}});
  return (
    <div style={{position: 'absolute', left: 84, top: 248, transform: `translateY(${(1 - settle) * 40}px)`}}>{children}</div>
  );
};

const Price: React.FC = () => (
  <div>
    <div style={{display: 'inline-block', ...body(40, INK), background: LIME, padding: '10px 24px 12px', borderRadius: 12, letterSpacing: 1.5}}>
      TELEGRAM NFT SOVG‘A IJARASI
    </div>
    <div style={{...head(112, INK), marginTop: 36}}>Kuniga</div>
    <div style={{display: 'flex', alignItems: 'baseline', gap: 34, marginTop: 6}}>
      <Swash><div style={head(250, INK, 900)}>850</div></Swash>
      <div style={head(136, INK)}>so‘m</div>
    </div>
  </div>
);

const Where: React.FC = () => (
  <div>
    <Ask text="Qayerda turadi?" />
    <div style={head(122, INK)}>Telegram</div>
    <div style={{...head(122, INK), marginTop: 8}}>profilingizda</div>
    <div style={{display: 'inline-block', marginTop: 34, ...head(84, INK), background: LIME, padding: '12px 30px 16px', borderRadius: 20,
      boxShadow: '0 6px 0 rgba(11,37,87,.12)'}}>3–30 kun</div>
  </div>
);

const Rare: React.FC = () => (
  <div>
    <Ask text="Nodirmi?" />
    <div style={head(122, INK)}>Tulip belgisi</div>
    <div style={{display: 'flex', alignItems: 'baseline', gap: 34, marginTop: 12}}>
      <div style={head(104, INK)}>atigi</div>
      <Swash><div style={head(230, INK, 900)}>0,4%</div></Swash>
    </div>
  </div>
);

const Final: React.FC<{f: number}> = ({f}) => {
  const b = spring({frame: f - BOT_IN, fps: 30, config: {damping: 14, stiffness: 160}});
  const l = interpolate(f, [LINK_IN, LINK_IN + 8], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  return (
    <div>
      <div style={head(104, INK)}>Kuniga</div>
      <div style={{display: 'flex', alignItems: 'baseline', gap: 30, marginTop: 6}}>
        <Swash><div style={head(210, INK, 900)}>850</div></Swash>
        <div style={head(120, INK)}>so‘m</div>
      </div>
      <div style={{height: 116, marginTop: 40}}>
        {f >= BOT_IN && (
          <div style={{display: 'inline-flex', alignItems: 'center', gap: 18, padding: '10px 36px 10px 10px', borderRadius: 999,
            background: INK, opacity: Math.min(1, b * 1.4), transform: `translateY(${(1 - b) * 40}px) scale(${0.9 + 0.1 * b})`,
            transformOrigin: 'left center', boxShadow: '0 8px 0 rgba(11,37,87,.16)'}}>
            <Img src={staticFile('logo.png')} style={{width: 88, height: 88, borderRadius: '50%'}} />
            <div style={body(58, PAPER)}>@ArendagaGiftBot</div>
          </div>
        )}
      </div>
      <div style={{...body(54, INK), marginTop: 26, opacity: l, transform: `translateY(${(1 - l) * 20}px)`}}>↑ Havola profilda</div>
    </div>
  );
};

const Scene: React.FC<{data: GiftData; f: number; still?: boolean}> = ({data, f, still}) => (
  <>
    <World f={f} front={false} />
    <Board data={data} f={f} still={still} />
    <World f={f} front />
  </>
);

const Video: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  const f = useCurrentFrame();
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: SKY[1], overflow: 'hidden'}}>
      <Scene data={data} f={f} />
      <Block f={f} from={0} to={WAVES[0]}><Price /></Block>
      <Block f={f} from={WAVES[0]} to={WAVES[1]}><Where /></Block>
      <Block f={f} from={WAVES[1]} to={WAVES[2]}><Rare /></Block>
      <Block f={f} from={WAVES[2]}><Final f={f} /></Block>
      {WAVES.map((w) => <Roll key={w} f={f} at={w} />)}
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 12, FRAMES - 30, FRAMES], [0, 0.28, 0.28, 0], clamp)} />
      {WAVES.map((w) => (
        <Sequence key={w} from={w - ROLL - 4}><Audio src={staticFile('audio/paperwave.wav')} volume={0.24} /></Sequence>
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
    <AbsoluteFill style={{background: SKY[1], overflow: 'hidden'}}>
      <Scene data={data} f={0} still />
      <Block f={0} from={0}><Price /></Block>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
