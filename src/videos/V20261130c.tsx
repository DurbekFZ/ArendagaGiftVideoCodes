import '@fontsource/bricolage-grotesque/800.css';
import '@fontsource/caveat/700.css';
import {Lottie} from '@remotion/lottie';
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, Audio, Easing, Freeze, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, random,
  staticFile, useCurrentFrame,
} from 'remotion';
import {BODY, GiftData, W, clamp, useGifts} from '../kit';
import type {CustomVideo} from './registry';

// "MUZLATGICH ESHIGI" — Vice Cream #405492 (a blue foil packet that wriggles, bursts open and turns into a glowing waffle
// cone, then wraps itself back up). The whole frame is the door of a retro strawberry-red fridge; every piece of text is a
// cream card held on the door by a honey-yellow magnet. Frame one already reads "Telegram NFT sovg‘a ijarasi / Kuniga
// 750 so‘m" over the huge packet; at 0.7 s the packet bursts into the cone. Each new card is slapped onto the door just as
// the packet wraps up and bursts again (Bamboo belgisi — atigi 0,4%; Profilingizda turadi / 3 kundan 30 kungacha;
// the price), so the gift moves at every change. Silent, calm music.
const ID = 'V20261130c';
const GIFT = 'vicecream-405492'; // Vanilla model 2%, Strawberry backdrop 1.5%, Bamboo symbol 0.4%; 750 so‘m a day
const HEAD = "'Bricolage Grotesque', sans-serif";
const HAND = "'Caveat', cursive";

// Palette. Gift: cobalt foil packet, honey waffle cone, vanilla scoop; its own backdrop is Strawberry. Background family:
// strawberry red (the gift's backdrop, a near-complement of the cobalt packet, so the gift is the only cool thing on
// screen). Accent: the cone's honey yellow (analogous to the red, used for magnets, pills and marks). Neutral: vanilla
// cream (cards) and berry ink (type). No extra hue; the cobalt stays in the gift.
const DOOR_1 = '#f26a7c';
const DOOR_2 = '#e4505f';
const DOOR_3 = '#c93a4c';
const DEEP = '#b02a3e';
const HONEY = '#ffc54d';
const HONEY_D = '#e9a02a';
const CREAM = '#fff4e3';
const INK = '#3a0d1a';

// Timeline (30 fps).
const OPEN_OUT = 126;
const A_IN = 144;
const A_OUT = 268;
const B_IN = 286;
const B_OUT = 408;
const P_IN = 426;
const C_IN = 462;
const FRAMES = 570; // 19.0 s

// The gift's own cycle is 180 frames: 0–60 the packet wriggles, ~62–70 it bursts, 72–138 the cone glows (squarely facing),
// 140–156 the foil wraps back round it, 156–179 packet again. The video starts at pose 40 so the burst lands at ~0.7 s.
// Before each new card the packet re-wraps and bursts again at double speed (136→179, 40→72), timed so the burst comes
// as the card lands; between bursts the cone rocks gently on poses 98–124.
const BURSTS = [A_IN + 2, B_IN + 2, P_IN + 2];
const RUN = 38; // frames of one double-speed wrap-and-burst
const pose = (f: number) => {
  for (const b of BURSTS) {
    const s = b - 32;
    if (f >= s && f < s + RUN) {
      const k = (f - s) * 2;
      return k < 44 ? 136 + k : Math.min(72, 40 + (k - 44));
    }
    if (f >= s + RUN && f < s + RUN + 28) return 72 + (f - s - RUN); // the cone settles 72→99, then rocks
  }
  if (f < 60) return 40 + f; // 40→99, burst at f ≈ 22
  const k = (f - 60) % 52;
  return k < 26 ? 98 + k : 124 - (k - 26); // gentle rock 98↔124 (later poses show the foil returning)
};
const burstAt = [22, ...BURSTS];

// Gift box: the packet fills ~30–72% across and ~22–78% down.
const GS = 1300;
const GX = 470;
const GY = 1200;

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([`800 10px "Bricolage Grotesque"`, `700 10px Caveat`, `800 10px Manrope`]
      .map((font) => document.fonts.load(font, 'Kuniga 750 so‘m o‘g‘ — ↑ 0,4% Vice Cream Profilingizda @ArendagaGiftBot')))
      .then(() => continueRender(handle)).catch(cancelRender);
  }, []);
};

const Q: React.FC = () => <span style={{margin: '0 -0.04em 0 -0.02em'}}>‘</span>;

/** A card slapped onto the door: it swings in from the upper left, overshoots, and settles at its own tilt. It leaves by
 * being peeled off to the upper right. */
const slap = (f: number, from: number, tilt: number, to?: number) => {
  const t = interpolate(f, [from, from + 12], [0, 1], {...clamp, easing: Easing.out(Easing.back(1.7))});
  const squash = f >= from + 10 && f < from + 18 ? 1 + 0.03 * Math.sin(((f - from - 10) / 8) * Math.PI) : 1;
  const o = to === undefined ? 0 : interpolate(f, [to, to + 10], [0, 1], {...clamp, easing: Easing.in(Easing.cubic)});
  return {
    opacity: interpolate(f, [from, from + 4], [0, 1], clamp) * (1 - o),
    transform: `translate(${(1 - t) * -260 + o * 300}px, ${(1 - t) * -160 - o * 240}px) ` +
      `rotate(${tilt + (1 - t) * -14 + o * 16}deg) scale(${squash + o * 0.08})`,
    transformOrigin: '50% 0%',
  };
};
const shown = (f: number, from: number, to?: number) => f >= from && (to === undefined || f < to + 10);

/** The fridge door: a strawberry enamel panel with a freezer seam, a long cream handle on the right edge, a slow light
 * sheen, frost along the top seam and a few spare magnets in the corners. */
const Door: React.FC<{f: number}> = ({f}) => {
  const sheen = ((f * 2.2) % 2600) - 900;
  return (
    <AbsoluteFill style={{background: `linear-gradient(180deg, ${DOOR_1} 0%, ${DOOR_2} 46%, ${DOOR_3} 100%)`}}>
      {/* soft vignette like a curved enamel door */}
      <AbsoluteFill style={{background: 'radial-gradient(120% 80% at 45% 55%, rgba(255,255,255,0) 55%, rgba(80,0,20,.28) 100%)'}} />
      {/* slow diagonal sheen */}
      <div style={{position: 'absolute', left: sheen, top: -400, width: 260, height: 2800, transform: 'rotate(24deg)',
        background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.13), rgba(255,255,255,0))'}} />
      {/* freezer seam with frost */}
      <div style={{position: 'absolute', left: 0, right: 0, top: 168, height: 10, background: DEEP, boxShadow: '0 3px 0 rgba(255,255,255,.25)'}} />
      <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 168,
        background: `linear-gradient(180deg, ${DOOR_1}, ${DOOR_2})`}} />
      <svg width={W} height={200} style={{position: 'absolute', left: 0, top: 120}}>
        {Array.from({length: 22}, (_, i) => {
          const x = i * 52 + random(`fx${i}`) * 30;
          const h = 14 + random(`fh${i}`) * 26;
          return <path key={i} d={`M${x - 26},58 Q${x},${58 + h} ${x + 26},58 Z`} fill={CREAM} opacity={0.55} />;
        })}
        <rect x={0} y={46} width={W} height={13} fill={CREAM} opacity={0.6} />
      </svg>
      {/* handle on the right edge (decoration only) */}
      <div style={{position: 'absolute', left: 1006, top: 300, width: 44, height: 1300, borderRadius: 22,
        background: `linear-gradient(90deg, ${CREAM}, #f3d9c9 60%, #e2b9a9)`, boxShadow: `-8px 10px 0 ${DEEP}`}} />
      <div style={{position: 'absolute', left: 1006, top: 230, width: 80, height: 30, borderRadius: 15, background: '#f3d9c9',
        boxShadow: `-6px 6px 0 ${DEEP}`}} />
      <div style={{position: 'absolute', left: 1006, top: 1640, width: 80, height: 30, borderRadius: 15, background: '#f3d9c9',
        boxShadow: `-6px 6px 0 ${DEEP}`}} />
      {/* spare magnets near the bottom edge, below the caption line is fine for decoration */}
      <Magnet x={110} y={1700} size={58} />
      <Magnet x={250} y={1760} size={40} color={CREAM} />
      <Magnet x={860} y={1790} size={50} />
    </AbsoluteFill>
  );
};

const Magnet: React.FC<{x: number; y: number; size: number; color?: string; scale?: number}> =
  ({x, y, size, color = HONEY, scale = 1}) => (
    <div style={{position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: '50%',
      background: `radial-gradient(circle at 35% 30%, #fff8e6 0%, ${color} 38%, ${color === HONEY ? HONEY_D : '#e8d3bd'} 100%)`,
      boxShadow: `0 ${size * 0.12}px 0 rgba(90,10,30,.45)`, transform: `scale(${scale})`}} />
  );

/** Cold breath and honey sprinkles thrown off the packet when it bursts (kept below y ≈ 860, out of the text). */
const Burst: React.FC<{f: number; at: number; big?: boolean}> = ({f, at, big}) => {
  const k = f - at + 4;
  if (k < 0 || k > 44) return null;
  const n = big ? 14 : 9;
  return (
    <>
      <div style={{position: 'absolute', left: GX - 330, top: GY - 360, width: 660, height: 660, borderRadius: '50%',
        border: `10px solid ${CREAM}`, opacity: interpolate(k, [0, 20], [0.7, 0], clamp),
        transform: `scale(${interpolate(k, [0, 20], [0.55, 1.15], clamp)})`}} />
      {Array.from({length: n}, (_, i) => {
        const a = (i / n) * Math.PI * 2 + random(`ba${at}${i}`) * 0.5;
        const sp = 11 + random(`bs${at}${i}`) * 9;
        const d = sp * k * (1 - k / 90);
        const x = GX + Math.cos(a) * (180 + d);
        const y = GY - 60 + Math.sin(a) * (200 + d) + 0.25 * k * k;
        const s = 14 + random(`bz${at}${i}`) * 16;
        if (y < 870) return null;
        return <div key={i} style={{position: 'absolute', left: x - s / 2, top: y - s / 2, width: s, height: s * (i % 3 ? 1 : 0.45),
          borderRadius: i % 3 ? '50%' : 6, background: i % 2 ? HONEY : CREAM, transform: `rotate(${k * 9 + i * 40}deg)`,
          opacity: interpolate(k, [26, 44], [1, 0], clamp)}} />;
      })}
    </>
  );
};

/** The gift, posed by its own animation, with a soft shadow cast on the door. It jolts a little at each burst. */
const Packet: React.FC<{data: GiftData; f: number; still?: number}> = ({data, f, still}) => {
  const jolt = burstAt.reduce((s, b) => {
    const k = f - b;
    return k >= 0 && k < 16 ? s + Math.sin((k / 16) * Math.PI) * -26 : s;
  }, 0);
  const bob = Math.sin(f / 22) * 8;
  // For the ending the cone glides down a little to make room for the bot line above it (bottom stays above y 1540).
  const drop = still === undefined ? interpolate(f, [C_IN - 12, C_IN + 8], [0, 40], {...clamp, easing: Easing.inOut(Easing.cubic)}) : 0;
  return (
    <div style={{position: 'absolute', left: GX - GS / 2, top: GY - GS / 2 + bob + jolt + drop, width: GS, height: GS,
      filter: 'drop-shadow(18px 30px 0 rgba(120,10,35,.32))'}}>
      {still === undefined ? (
        <Freeze frame={pose(f)}>
          <Lottie animationData={data.gift} style={{width: GS, height: GS}} />
        </Freeze>
      ) : (
        // A one-frame cover composition cannot freeze beyond its length, so the cover starts the animation at `still`.
        <Lottie animationData={{...data.gift, ip: still}} style={{width: GS, height: GS}} />
      )}
    </div>
  );
};

/** A cream card with a honey magnet at its top. */
const Card: React.FC<{children: React.ReactNode; pad?: string; magnet?: number}> = ({children, pad = '46px 50px 44px', magnet = 0.5}) => (
  <div style={{position: 'relative', display: 'inline-block', padding: pad, borderRadius: 26, background: CREAM,
    boxShadow: `0 14px 0 rgba(110,10,35,.35)`}}>
    <div style={{position: 'absolute', left: `${magnet * 100}%`, top: -26}}><Magnet x={0} y={0} size={62} /></div>
    {children}
  </div>
);

const Pill: React.FC<{text: string; bg?: string; color?: string; size?: number}> = ({text, bg = INK, color = HONEY, size = 34}) => (
  <div style={{display: 'inline-block', padding: '11px 26px', borderRadius: 999, background: bg,
    fontFamily: BODY, fontWeight: 800, fontSize: size, letterSpacing: 1.4, color, lineHeight: 1.15, whiteSpace: 'nowrap'}}>{text}</div>
);

/** A honey marker stroke under a word. */
const Mark: React.FC<{f: number; at: number; width: number}> = ({f, at, width}) => {
  const p = interpolate(f, [at, at + 14], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  return <div style={{height: 22, width: width * p, marginTop: -6, borderRadius: 11, background: HONEY}} />;
};

const PriceCard: React.FC<{f: number; at: number}> = ({f, at}) => (
  <Card magnet={0.72}>
    <Pill text="TELEGRAM NFT SOVG‘A IJARASI" />
    <div style={{marginTop: 22, fontFamily: BODY, fontWeight: 800, fontSize: 64, color: INK, lineHeight: 1}}>Kuniga</div>
    <div style={{fontFamily: HEAD, fontWeight: 800, fontSize: 176, color: INK, lineHeight: 1.02, letterSpacing: -4, whiteSpace: 'nowrap'}}>
      750 <span style={{color: DOOR_3}}>so<Q />m</span>
    </div>
    <Mark f={f} at={at} width={640} />
  </Card>
);

// Text column: cards start at x = 60, top y ≈ 250; the packet sits below y ≈ 860.
const Col: React.FC<{top: number; left?: number; style: React.CSSProperties; children: React.ReactNode}> =
  ({top, left = 60, style, children}) => (
    <div style={{position: 'absolute', left, top, ...style}}>{children}</div>
  );

const Video: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  const f = useCurrentFrame();
  if (!gifts) return null;
  const [data] = gifts;

  return (
    <AbsoluteFill style={{background: DOOR_2, overflow: 'hidden'}}>
      <Door f={f} />
      <Packet data={data} f={f} />
      {burstAt.map((b, i) => <Burst key={b} f={f} at={b} big={i === 0 || i === 3} />)}

      {shown(f, 0, OPEN_OUT) && (
        <Col top={262} style={f < 1 ? {transform: 'rotate(-2deg)'} : slap(f, -12, -2, OPEN_OUT)}>
          <PriceCard f={f} at={-14} />
        </Col>
      )}

      {shown(f, A_IN, A_OUT) && (
        <Col top={268} style={slap(f, A_IN, 2, A_OUT)}>
          <Card magnet={0.18}>
            <div style={{fontFamily: HEAD, fontWeight: 800, fontSize: 116, color: INK, lineHeight: 1, letterSpacing: -2}}>Vice Cream</div>
            <div style={{marginTop: 26, fontFamily: BODY, fontWeight: 800, fontSize: 58, color: INK, lineHeight: 1.1}}>Bamboo belgisi —</div>
            <div style={{marginTop: 4, fontFamily: HEAD, fontWeight: 800, fontSize: 146, color: DOOR_3, lineHeight: 1.02, letterSpacing: -3,
              whiteSpace: 'nowrap'}}>atigi 0,4%</div>
            <Mark f={f} at={A_IN + 12} width={600} />
          </Card>
        </Col>
      )}

      {shown(f, B_IN, B_OUT) && (
        <Col top={268} style={slap(f, B_IN, -1.5, B_OUT)}>
          <Card magnet={0.8}>
            <div style={{fontFamily: HEAD, fontWeight: 800, fontSize: 112, color: INK, lineHeight: 1.02, letterSpacing: -2}}>
              Profilingizda<br />turadi
            </div>
            <div style={{marginTop: 30, fontFamily: HAND, fontWeight: 700, fontSize: 98, color: DOOR_3, lineHeight: 1}}>
              3 kundan 30 kungacha
            </div>
          </Card>
        </Col>
      )}

      {shown(f, P_IN) && (
        <Col top={240} style={slap(f, P_IN, -2)}><PriceCard f={f} at={P_IN + 12} /></Col>
      )}
      {shown(f, C_IN) && (
        <Col top={712} left={70} style={slap(f, C_IN, 1.5)}>
          <div style={{display: 'inline-flex', alignItems: 'center', gap: 18, padding: '12px 34px 12px 12px', borderRadius: 999,
            background: INK, boxShadow: `0 10px 0 rgba(110,10,35,.35)`}}>
            <Img src={staticFile('logo.png')} style={{width: 76, height: 76, borderRadius: '50%', background: CREAM}} />
            <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 58, color: CREAM, lineHeight: 1}}>@ArendagaGiftBot</div>
          </div>
        </Col>
      )}
      {shown(f, C_IN + 6) && (
        <Col top={828} left={92} style={{opacity: interpolate(f, [C_IN + 6, C_IN + 14], [0, 1], clamp)}}>
          <div style={{fontFamily: BODY, fontWeight: 800, fontSize: 50, color: CREAM, textShadow: `0 4px 0 ${DEEP}`}}>↑ Havola profilda</div>
        </Col>
      )}

      <Audio src={staticFile(`audio/bed_${ID}.wav`)}
        volume={(fr) => interpolate(fr, [0, 12, FRAMES - 30, FRAMES], [0, 0.3, 0.3, 0], clamp)} />
      <Sequence from={14}><Audio src={staticFile('audio/foil.wav')} volume={0.3} /></Sequence>
      <Sequence from={P_IN - 6}><Audio src={staticFile('audio/foil.wav')} volume={0.15} /></Sequence>
      <Sequence from={C_IN + 8}><Audio src={staticFile('audio/magnet.wav')} volume={0.28} /></Sequence>
    </AbsoluteFill>
  );
};

const Cover: React.FC = () => {
  useFonts();
  const gifts = useGifts([GIFT]);
  if (!gifts) return null;
  const [data] = gifts;
  return (
    <AbsoluteFill style={{background: DOOR_2, overflow: 'hidden'}}>
      <Door f={300} />
      <Packet data={data} f={200} still={110} />
      <Col top={262} style={{transform: 'rotate(-2deg)'}}><PriceCard f={100} at={0} /></Col>
    </AbsoluteFill>
  );
};

const video: CustomVideo = {id: ID, frames: FRAMES, Video, Cover};
export default video;
