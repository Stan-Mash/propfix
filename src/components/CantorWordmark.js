import React from 'react';
import Svg, {
  G, Path, Rect, Circle,
} from 'react-native-svg';

const EMERALD = '#0D6E4F';
const GOLD    = '#D4A017';

export default function CantorWordmark({
  light = false,
  compact = false,
  width,
}) {
  const color  = light ? '#FFFFFF' : EMERALD;
  const ground = light ? '#071A16' : '#F8FAFC';
  const vbWidth  = compact ? 320 : 520;
  const vbHeight = compact ? 72  : 114;
  const resolvedWidth = width || (compact ? 160 : 220);
  const resolvedHeight = resolvedWidth * (vbHeight / vbWidth);

  return (
    <Svg
      viewBox={`0 0 ${vbWidth} ${vbHeight}`}
      width={resolvedWidth}
      height={resolvedHeight}
      accessibilityLabel="Cantor"
      accessibilityRole="image"
    >
      {/* ── C: open-end wrench head ── */}
      <G>
        <Path
          d={`M${compact?44:70} ${compact?15:24}A${compact?22:36} ${compact?22:36} 0 1 0 ${compact?44:70} ${compact?57:90}L${compact?36:58} ${compact?48:77}a${compact?12:20} ${compact?12:20} 0 1 1 0-${compact?26:40}Z`}
          fill={color}
          fillRule="evenodd"
        />
        <Path
          d={compact
            ? "m36 21 14-11 6 7-14 11ZM36 51l14 11 6-7-14-11Z"
            : "m58 33 22-18 10 12-23 18ZM58 81l22 18 10-12-23-18Z"}
          fill={color}
        />
        <Path
          d={compact ? "m44 18 7-5M44 54l7 5" : "m72 29 10-8M72 85l10 8"}
          fill="none"
          stroke={GOLD}
          strokeWidth={compact ? 2 : 3.5}
        />
      </G>

      {/* ── A: home silhouette ── */}
      <G>
        <Path
          d={compact
            ? "m57 34 23-22 23 22v24h-12V46h-22v14H57Z"
            : "m91 54 37-36 38 36v40h-20V69h-36v25H91Z"}
          fill={color}
        />
        <Path
          d={compact ? "M74 58V47h11v11" : "M119 94V75h18v19"}
          fill={ground}
        />
        <Rect
          x={compact ? 93 : 151}
          y={compact ? 37 : 60}
          width={compact ? 4 : 7}
          height={compact ? 4 : 7}
          rx={1}
          fill={GOLD}
        />
        <Path
          d={compact ? "M91 19V11h6v14" : "M148 30V18h10v22"}
          fill={GOLD}
        />
      </G>

      {/* ── N: riveted diagonal truss ── */}
      <G fill={color}>
        <Rect x={compact?110:181} y={compact?14:22} width={compact?9:15} height={compact?44:72} rx={1} />
        <Rect x={compact?141:232} y={compact?14:22} width={compact?9:15} height={compact?44:72} rx={1} />
        <Path
          d={compact
            ? "m116 14 35 44h-11l-29-37V14Z"
            : "m190 22 57 72h-19l-47-59V22Z"}
        />
        <Circle cx={compact?115:189} cy={compact?18:30} r={compact?2:3} fill={GOLD} />
        <Circle cx={compact?146:239} cy={compact?53:86} r={compact?2:3} fill={GOLD} />
      </G>

      {/* ── T: load-bearing post + spirit level ── */}
      <G>
        <Path d={compact ? "M172 22h9v35h-9z" : "M283 36h15v58h-15z"} fill={color} />
        <Path d={compact ? "m169 57 8-5 8 5Z" : "m278 94 13-9 13 9Z"} fill={color} />
        {/* Level bar */}
        <Rect
          x={compact ? 155 : 253}
          y={compact ? 12 : 20}
          width={compact ? 47 : 76}
          height={compact ? 9 : 15}
          rx={compact ? 1.5 : 2.5}
          fill={GOLD}
        />
        {/* Bubble window */}
        <Rect
          x={compact ? 172 : 280}
          y={compact ? 14 : 23.5}
          width={compact ? 13 : 22}
          height={compact ? 5 : 8}
          rx={compact ? 2.5 : 4}
          fill={ground}
        />
        {/* Bubble */}
        <Circle
          cx={compact ? 178 : 291}
          cy={compact ? 16.5 : 27.5}
          r={compact ? 1.5 : 2.5}
          fill={GOLD}
        />
        <Circle cx={compact?159:262} cy={compact?16.5:27.5} r={compact?1.5:2} fill={ground} />
        <Circle cx={compact?198:320} cy={compact?16.5:27.5} r={compact?1.5:2} fill={ground} />
      </G>

      {/* ── O: measuring reel ── */}
      <G>
        <Circle
          cx={compact ? 236 : 371}
          cy={compact ? 36 : 58}
          r={compact ? 18 : 29}
          fill="none"
          stroke={color}
          strokeWidth={compact ? 9 : 15}
        />
        <Circle cx={compact?236:371} cy={compact?36:58} r={compact?2.5:4} fill={GOLD} />
        <Path
          d={compact
            ? "M236 14v6M245 16l-2 5M252 21l-4 4"
            : "M371 22v10M385 25l-4 9M396 34l-7 7"}
          stroke={GOLD}
          strokeWidth={compact ? 2 : 3}
        />
        <Path
          d={compact ? "M250 48h13v5h-16Z" : "M392 76h21v9h-26Z"}
          fill={GOLD}
        />
      </G>

      {/* ── R: scaffold ladder stem ── */}
      <G>
        {/* Ladder rails */}
        <Path
          d={compact
            ? "M268 14v44M277 14v44"
            : "M429 23v71M443 23v71"}
          stroke={color}
          strokeWidth={compact ? 4 : 6}
          strokeLinecap="square"
        />
        {/* Rungs */}
        <Path
          d={compact
            ? "M268 21h9M268 29h9M268 37h9M268 45h9M268 53h9"
            : "M429 35h14M429 48h14M429 61h14M429 74h14M429 87h14"}
          stroke={GOLD}
          strokeWidth={compact ? 2 : 3.5}
        />
        {/* R bowl */}
        <Path
          d={compact
            ? "M274 18h16c14 0 21 6 21 15s-7 15-21 15h-14M296 48l21 10"
            : "M440 29h25c22 0 34 10 34 25s-12 25-34 25h-22M467 78l34 16"}
          fill="none"
          stroke={color}
          strokeLinecap="square"
          strokeLinejoin="round"
          strokeWidth={compact ? 9 : 14}
        />
        <Circle
          cx={compact ? 296 : 466}
          cy={compact ? 48 : 78}
          r={compact ? 2.5 : 4}
          fill={GOLD}
        />
      </G>
    </Svg>
  );
}
