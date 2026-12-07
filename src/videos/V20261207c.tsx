import '@fontsource/fraunces/900.css';
import '@fontsource/fraunces/700.css';
import {Lottie} from '@remotion/lottie';
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {
  AbsoluteFill, Audio, Easing, Freeze, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, random, spring,
  staticFile, useCurrentFrame,
} from 'remotion';
import {BODY, GiftData, clamp, useGifts} from '../kit';
import type {CustomVideo} from './registry';

// "ESHIKCHALAR" — Vice Cream #405488 (Pine Cone, a little fir tree on a cone). A December wall of numbered paper doors,
// like a calendar of small surprises. From frame one the big Vice Cream stands in an open door in the lower half and the
// offer is written on a cream card in the top door. Each new piece of text is "behind the next door": the top door swings
// shut (showing its number 1, 2, 3 for a moment) and swings open again on the new card. The gift plays its own cycle at
// the start (the cream bursts and the little tree grows back) and once more with the price. Silent; calm pads in A major.
const ID = 'V20261207c';
const GIFT = 'vicecream-405488'; // Pine Cone 3%, Rosewood backdrop 1.5%, Kudu Totem symbol 0.4%; 750 so‘m a day
const HEAD = "'Fraunces', serif";

// Palette. Gift: green fir tree with cream and small ornaments on a wafer cone; backdrop Rosewood (#b77a77 / #814c52).
// Background family: rosewood, taken a little deeper for the wall of doors; accent: soft mint (complementary to rosewood,
// echoes the tree); neutrals: warm cream paper and a deep wine ink. No extra hue.
const WALL = '#6a2f38';
const WALL_DEEP = '#4a1d25';
const DOOR = '#86444e';
const DOOR_LIGHT = '#a2606a';
const MINT = '#97dcc3';
const CREAM = '#fbf0e6';
const INK = '#2c1015';

// Timeline (30 fps).
const FRAMES = 594; // 19.8 s
const CLOSE = 9; // frames for the door to swing shut
const HOLD = 7; // frames it stays shut, number showing
const OPEN = 10; // frames to swing open
const SWAPS = [128, 272, 416]; // the door starts to close here; the card behind changes while it is shut
const BOT_IN = 474;
const LINK_IN = 510;
const PLAYS = [0, 440]; // the gift plays one full cycle from here

// Card door: top area, inside the safe area.
const CX = 60;
const CY = 236;
const CW = 960;
const CH = 590;

// Gift: lower half, centred on x = 470.
const GX = 470;
const GY = 1210;
const BOX = 1150;

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([`900 10px Fraunces`, `700 10px Fraunces`, `800 10px Manrope`]
      .map((font) => document.fonts.load(font, 'Kuniga 750 so‘m 0,4% 3–30 ↑ @ArendagaGiftBot o‘g‘ SOVG‘A 123')))
      .then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

/** Gift pose: pose 160 is the whole tree facing the viewer. A play runs 160 → 179 → 0 … → 159 (180 frames at 60 fps =
 * 90 video frames); the cream bursts at pose 36 (≈ 0.9 s into a play) and the tree is whole again from pose 144. */
const giftFrame = (f: number) => {
  for (const p of PLAYS) {
    if (f >= p && f < p + 90) return (160 + (f - p) * 2) % 180;
  }
  return 160 + Math.round(8 + 8 * Math.sin(f / 22)); // a very slow breathe within the whole poses 152–176
};

/** The wall: a grid of small numbered paper doors; a few are already open and glow softly; fairy lights across the top
 * and bottom. Everything here is decoration and may fill the frame. */
const Wall: React.FC<{f: number}> = ({f}) => {
  const cols = 5;
  const size = 232;
  const gap = 22;
  const ox = (1080 - (cols * size + (cols - 1) * gap)) / 2;
  const doors = [];
  let n = 1;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < cols; c++) {
      const x = ox + c * (size + gap);
      const y = -40 + r * (size + gap);
      const open = random(`o${r}${c}`) < 0.18;
      doors.push({x, y, n: ((n * 7) % 24) + 1, open, k: `${r}${c}`});
      n++;
    }
  }
  const bulbs = (y0: number, sag: number, seed: string) => Array.from({length: 14}).map((_, i) => {
    const x = -20 + i * 86;
    const y = y0 + sag * Math.sin((i / 13) * Math.PI);
    const tw = 0.6 + 0.4 * Math.sin(f / 11 + i * 1.9 + random(seed + i) * 6);
    return {x, y, tw, mint: i % 2 === 0};
  });
  const strings = [{y: 150, sag: 70, s: 'a'}, {y: 1640, sag: 60, s: 'b'}];
  return (
    <AbsoluteFill style={{background: `radial-gradient(ellipse 120% 80% at 45% 55%, ${WALL} 0%, ${WALL_DEEP} 100%)`}}>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        {doors.map((d) => (
          <g key={d.k} opacity={0.55}>
            <rect x={d.x} y={d.y} width={size} height={size} rx={18} fill={d.open ? WALL_DEEP : DOOR} />
            {d.open ? (
              <>
                <circle cx={d.x + size / 2} cy={d.y + size / 2} r={60} fill={MINT}
                  opacity={0.18 + 0.1 * Math.sin(f / 15 + d.x)} />
                <path d={`M ${d.x} ${d.y + 6} L ${d.x - 46} ${d.y + 26} L ${d.x - 46} ${d.y + size - 26} L ${d.x} ${d.y + size - 6} Z`}
                  fill={DOOR_LIGHT} opacity={0.8} />
              </>
            ) : (
              <>
                <rect x={d.x + 16} y={d.y + 16} width={size - 32} height={size - 32} rx={10} fill="none" stroke={DOOR_LIGHT} strokeWidth={4} />
                <text x={d.x + size / 2} y={d.y + size / 2 + 26} textAnchor="middle" fontFamily={HEAD} fontWeight={700} fontSize={76}
                  fill={CREAM} opacity={0.42}>{d.n}</text>
              </>
            )}
          </g>
        ))}
        {strings.map((s) => {
          const b = bulbs(s.y, s.sag, s.s);
          const d = b.map((p, i) => `${i ? 'L' : 'M'} ${p.x} ${p.y - 14}`).join(' ');
          return (
            <g key={s.s}>
              <path d={d} stroke={INK} strokeOpacity={0.6} strokeWidth={3} fill="none" />
              {b.map((p, i) => (
                <g key={i}>
                  <circle cx={p.x} cy={p.y} r={34} fill={p.mint ? MINT : CREAM} opacity={0.14 * p.tw} />
                  <ellipse cx={p.x} cy={p.y} rx={9} ry={13} fill={p.mint ? MINT : CREAM} opacity={0.55 + 0.45 * p.tw} />
                </g>
              ))}
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

/** The open door the gift stands in: a deep, softly lit niche with its own door swung open to the left. */
const Niche: React.FC<{f: number}> = ({f}) => {
  const x = 150;
  const y = 880;
  const w = 640;
  const h = 690;
  const glow = 0.85 + 0.15 * Math.sin(f / 26);
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
      <defs>
        <radialGradient id="nicheGlow" cx="50%" cy="52%" r="62%">
          <stop offset="0%" stopColor="#c98a8a" stopOpacity={0.95 * glow} />
          <stop offset="55%" stopColor="#7e3d47" stopOpacity={1} />
          <stop offset="100%" stopColor="#3a141b" stopOpacity={1} />
        </radialGradient>
      </defs>
      {/* frame */}
      <rect x={x - 22} y={y - 22} width={w + 44} height={h + 44} rx={30} fill={WALL_DEEP} />
      <rect x={x - 22} y={y - 22} width={w + 44} height={h + 44} rx={30} fill="none" stroke={DOOR_LIGHT} strokeWidth={5} opacity={0.7} />
      <rect x={x} y={y} width={w} height={h} rx={16} fill="url(#nicheGlow)" />
      {/* shelf the gift stands on */}
      <rect x={x} y={y + h - 70} width={w} height={70} fill={INK} opacity={0.35} />
      <rect x={x} y={y + h - 74} width={w} height={6} fill={CREAM} opacity={0.25} />
      {/* the niche's own door, swung open to the left (inner side shows) */}
      <path d={`M ${x - 22} ${y - 22} L ${x - 150} ${y + 30} L ${x - 150} ${y + h - 30} L ${x - 22} ${y + h + 22} Z`} fill={DOOR} />
      <path d={`M ${x - 40} ${y + 14} L ${x - 132} ${y + 52} L ${x - 132} ${y + h - 52} L ${x - 40} ${y + h - 14} Z`}
        fill="none" stroke={DOOR_LIGHT} strokeWidth={5} />
      <circle cx={x - 120} cy={y + h / 2} r={11} fill={MINT} />
    </svg>
  );
};

const Tree: React.FC<{data: GiftData; f: number; still?: boolean}> = ({data, f, still}) => {
  const anim = useRef<{goToAndStop: (v: number, isFrame: boolean) => void} | null>(null);
  const target = still ? 160 : giftFrame(f);
  useLayoutEffect(() => {
    if (!anim.current) return;
    anim.current.goToAndStop(target === 0 ? 1 : target - 1, true);
    anim.current.goToAndStop(target, true);
  });
  // a small lift each time the top door opens on a new card
  let lift = 0;
  if (!still) {
    for (const s of SWAPS) {
      const t = f - (s + CLOSE + HOLD);
      if (t >= 0 && t < 30) lift += -16 * Math.sin((t / 30) * Math.PI) * Math.exp(-t / 20);
    }
  }
  const bob = still ? 0 : Math.sin(f / 24) * 5;
  return (
    <>
      <div style={{position: 'absolute', left: GX - 210, top: 1478, width: 420, height: 40, borderRadius: '50%',
        background: 'radial-gradient(ellipse, rgba(20,6,9,.55) 0%, rgba(20,6,9,0) 70%)'}} />
      <div style={{position: 'absolute', left: GX - BOX / 2, top: GY - BOX / 2 + bob + lift, width: BOX, height: BOX,
        filter: 'drop-shadow(0 16px 22px rgba(20,6,9,.45))'}}>
        <Freeze frame={target}>
          <Lottie animationData={data.gift} renderer="canvas" style={{width: BOX, height: BOX}}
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

/** Tiny mint and cream sparks that rise out of the niche when the cream bursts. */
const Sparks: React.FC<{f: number}> = ({f}) => (
  <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
    {PLAYS.map((p) => {
      const t = f - (p + 26);
      if (t < 0 || t > 40) return null;
      return Array.from({length: 14}).map((_, i) => {
        const a = -Math.PI / 2 + (random(`a${p}${i}`) - 0.5) * 2.2;
        const v = 9 + random(`v${p}${i}`) * 9;
        const x = GX + Math.cos(a) * v * t;
        const y = 1000 + Math.sin(a) * v * t + 0.18 * t * t;
        return <circle key={`${p}${i}`} cx={x} cy={y} r={6 + random(`r${p}${i}`) * 6} fill={i % 2 ? MINT : CREAM} opacity={1 - t / 40} />;
      });
    })}
  </svg>
);

const head = (size: number, color: string, weight = 900): React.CSSProperties =>
  ({fontFamily: HEAD, fontWeight: weight, fontSize: size, color, lineHeight: 1, letterSpacing: -size * 0.015, whiteSpace: 'nowrap'});
const body = (size: number, color: string): React.CSSProperties =>
  ({fontFamily: BODY, fontWeight: 800, fontSize: size, color, lineHeight: 1.1, whiteSpace: 'nowrap'});

const Tag: React.FC<{text: string}> = ({text}) => (
  <div style={{display: 'inline-block', ...body(38, INK), background: MINT, padding: '10px 26px 12px', borderRadius: 999, letterSpacing: 1.5}}>{text}</div>
);

/** A number with a mint highlighter stroke behind its lower half. */
const Marked: React.FC<{text: string; size: number}> = ({text, size}) => (
  <div style={{position: 'relative', display: 'inline-block'}}>
    <div style={{position: 'absolute', left: -14, right: -14, bottom: size * 0.06, height: size * 0.42, background: MINT, borderRadius: 14,
      transform: 'rotate(-1.5deg)'}} />
    <div style={{position: 'relative', ...head(size, INK)}}>{text}</div>
  </div>
);

const Price: React.FC = () => (
  <div>
    <Tag text="TELEGRAM NFT SOVG‘A IJARASI" />
    <div style={{...head(92, INK, 700), marginTop: 34}}>Kuniga</div>
    <div style={{display: 'flex', alignItems: 'baseline', gap: 34, marginTop: 6}}>
      <Marked text="750" size={230} />
      <div style={head(132, INK)}>so‘m</div>
    </div>
  </div>
);

const Rare: React.FC = () => (
  <div>
    <Tag text="VICE CREAM" />
    <div style={{...head(92, INK, 700), marginTop: 34}}>Kudu Totem belgisi</div>
    <div style={{display: 'flex', alignItems: 'baseline', gap: 30, marginTop: 20}}>
      <div style={head(84, INK, 700)}>atigi</div>
      <Marked text="0,4%" size={200} />
    </div>
  </div>
);

const Term: React.FC = () => (
  <div>
    <Tag text="IJARA MUDDATI" />
    <div style={{display: 'flex', alignItems: 'baseline', gap: 30, marginTop: 34}}>
      <Marked text="3–30" size={210} />
      <div style={head(120, INK)}>kun</div>
    </div>
    <div style={{...body(64, INK), marginTop: 30}}>Profilingizda turadi</div>
  </div>
);

const Final: React.FC<{f: number}> = ({f}) => {
  const b = f < BOT_IN ? 0 : spring({frame: f - BOT_IN, fps: 30, config: {damping: 14, stiffness: 160}});
  const l = interpolate(f, [LINK_IN, LINK_IN + 8], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  return (
    <div>
      <div style={head(80, INK, 700)}>Kuniga</div>
      <div style={{display: 'flex', alignItems: 'baseline', gap: 30, marginTop: 4}}>
        <Marked text="750" size={176} />
        <div style={head(104, INK)}>so‘m</div>
      </div>
      <div style={{display: 'inline-flex', alignItems: 'center', gap: 18, padding: '10px 36px 10px 10px', borderRadius: 999,
        background: INK, marginTop: 30, opacity: Math.min(1, b * 1.4), transform: `translateY(${(1 - b) * 26}px)`}}>
        <Img src={staticFile('logo.png')} style={{width: 84, height: 84, borderRadius: '50%'}} />
        <div style={body(58, CREAM)}>@ArendagaGiftBot</div>
      </div>
      <div style={{...body(52, INK), marginTop: 20, marginLeft: 8, opacity: l, transform: `translateY(${(1 - l) * 14}px)`}}>↑ Havola profilda</div>
    </div>
  );
};

/** Which card sits behind the top door at frame f (it changes only while the door is shut). */
const cardIndex = (f: number) => {
  let i = 0;
  for (const s of SWAPS) if (f >= s + CLOSE + Math.floor(HOLD / 2)) i++;
  return i;
};

/** Door angle in degrees: 0 = shut, -112 = open (swung towards the viewer on its left hinge, out of sight). */
const doorAngle = (f: number) => {
  for (const s of SWAPS) {
    if (f >= s && f < s + CLOSE) return interpolate(f, [s, s + CLOSE], [-112, 0], {...clamp, easing: Easing.in(Easing.quad)});
    if (f >= s + CLOSE && f < s + CLOSE + HOLD) return 0;
    if (f >= s + CLOSE + HOLD && f < s + CLOSE + HOLD + OPEN) {
      return interpolate(f, [s + CLOSE + HOLD, s + CLOSE + HOLD + OPEN], [0, -112], {...clamp, easing: Easing.out(Easing.cubic)});
    }
  }
  return -112;
};

const CardDoor: React.FC<{f: number}> = ({f}) => {
  const i = cardIndex(f);
  const angle = doorAngle(f);
  const shut = angle > -88;
  // small settle of the frame when the door lands shut
  let knock = 0;
  for (const s of SWAPS) {
    const t = f - (s + CLOSE);
    if (t >= 0 && t < 10) knock += 5 * Math.sin((t / 10) * Math.PI) * (1 - t / 10);
  }
  return (
    <div style={{position: 'absolute', left: CX, top: CY + knock, width: CW, height: CH}}>
      {/* the recess and the card behind the door */}
      <div style={{position: 'absolute', inset: -20, borderRadius: 40, background: WALL_DEEP, border: `5px solid ${DOOR_LIGHT}`}} />
      <div style={{position: 'absolute', inset: 0, borderRadius: 26, background: CREAM, boxShadow: 'inset 0 10px 24px rgba(44,16,21,.18)',
        padding: '40px 52px', boxSizing: 'border-box', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'center'}}>
        {i === 0 && <Price />}
        {i === 1 && <Rare />}
        {i === 2 && <Term />}
        {i === 3 && <Final f={f} />}
      </div>
      {/* the door itself, hinged on the left edge */}
      {shut && (
        <div style={{position: 'absolute', inset: 0, perspective: 2400, perspectiveOrigin: '0% 50%'}}>
          <div style={{position: 'absolute', inset: 0, transformOrigin: '0% 50%', transform: `rotateY(${angle}deg)`, borderRadius: 26,
            background: `linear-gradient(135deg, ${DOOR_LIGHT} 0%, ${DOOR} 60%, #733843 100%)`, boxShadow: '0 20px 40px rgba(20,6,9,.45)',
            overflow: 'hidden'}}>
            <div style={{position: 'absolute', inset: 30, borderRadius: 16, border: `6px solid ${CREAM}`, opacity: 0.35}} />
            <div style={{position: 'absolute', left: 0, right: 0, top: 90, textAlign: 'center', ...head(330, CREAM)}}>
              {SWAPS.filter((s) => f >= s).length}
            </div>
            <svg width={120} height={120} viewBox="-60 -60 120 120" style={{position: 'absolute', left: CW / 2 - 60, top: 444}}>
              <path d="M0 -46 L12 -14 L46 -14 L19 6 L29 40 L0 20 L-29 40 L-19 6 L-46 -14 L-12 -14 Z" fill={MINT} />
            </svg>
            <div style={{position: 'absolute', right: 46, top: CH / 2 - 16, width: 32, height: 32, borderRadius: '50%', background: MINT}} />
          </div>
        </div>
      )}
    </div>
  );
};

const Frame: React.FC<{data: GiftData; f: number; still?: boolean}> = ({data, f, still}) => (
  <>
    <Wall f={f} />
    <Niche f={f} />
    <Tree data={data} f={f} still={still} />
    {!still && <Sparks f={f} />}
    <CardDoor f={still ? 0 : f} />
  </>
);

const Video: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  const f = useCurrentFrame();
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: WALL, overflow: 'hidden'}}>
      <Frame data={data} f={f} />
      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 12, FRAMES - 30, FRAMES], [0, 0.28, 0.28, 0], clamp)} />
      {SWAPS.map((s) => (
        <Sequence key={s} from={s}><Audio src={staticFile('audio/hinge.wav')} volume={0.2} /></Sequence>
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
    <AbsoluteFill style={{background: WALL, overflow: 'hidden'}}>
      <Frame data={data} f={0} still />
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
