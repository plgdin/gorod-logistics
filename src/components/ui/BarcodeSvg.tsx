import React from 'react';

// Standard Code 39 encoding table (bars and spaces, 1 = wide, 0 = narrow, alternating bar/space starting with bar)
const CODE39_MAP: Record<string, string> = {
  '0': '000110100',
  '1': '100100001',
  '2': '001100001',
  '3': '101100000',
  '4': '000110001',
  '5': '100110000',
  '6': '001110000',
  '7': '000100101',
  '8': '100100100',
  '9': '001100100',
  A: '100001001',
  B: '001001001',
  C: '101001000',
  D: '000011001',
  E: '100011000',
  F: '001011000',
  G: '000001101',
  H: '100001100',
  I: '001001100',
  J: '000011100',
  K: '100000011',
  L: '001000011',
  M: '101000010',
  N: '000010011',
  O: '100010010',
  P: '001010010',
  Q: '000000111',
  R: '100000110',
  S: '001000110',
  T: '000010110',
  U: '110000001',
  V: '011000001',
  W: '111000000',
  X: '010010001',
  Y: '110010000',
  Z: '011010000',
  '-': '010000101',
  '.': '110000100',
  ' ': '011000100',
  '$': '010101000',
  '/': '010100010',
  '+': '010001010',
  '%': '000101010',
  '*': '010010100',
};

interface BarcodeSvgProps {
  value: string;
  height?: number;
  className?: string;
  showLabel?: boolean;
}

export function sanitizeCode39Value(input: string): string {
  return input
    .trim()
    .toUpperCase()
    .split('')
    .filter((ch) => ch !== '*' && Boolean(CODE39_MAP[ch]))
    .join('');
}

/**
 * Renders a real scannable Code 39 SVG barcode for master refs, package barcodes, outpasses & visitor passes.
 */
export const BarcodeSvg: React.FC<BarcodeSvgProps> = ({
  value,
  height = 44,
  className = '',
  showLabel = true,
}) => {
  const clean = sanitizeCode39Value(value);
  if (!clean) return null;

  const full = `*${clean}*`;
  const narrow = 1.6;
  const wide = 4;
  const gap = 1.6;

  let x = 8;
  const bars: Array<{ x: number; width: number }> = [];

  for (let i = 0; i < full.length; i++) {
    const pattern = CODE39_MAP[full[i]];
    if (!pattern) continue;
    for (let j = 0; j < pattern.length; j++) {
      const w = pattern[j] === '1' ? wide : narrow;
      if (j % 2 === 0) {
        bars.push({ x, width: w });
      }
      x += w;
    }
    if (i < full.length - 1) {
      x += gap;
    }
  }

  const totalWidth = Math.ceil(x + 8);
  const labelHeight = showLabel ? 16 : 0;

  return (
    <svg
      role="img"
      aria-label={`Barcode ${clean}`}
      viewBox={`0 0 ${totalWidth} ${height + labelHeight}`}
      className={`max-w-full bg-white ${className}`}
      style={{ height: height + labelHeight }}
    >
      <rect x={0} y={0} width={totalWidth} height={height + labelHeight} fill="#FFFFFF" />
      {bars.map((bar, idx) => (
        <rect
          key={idx}
          x={bar.x}
          y={4}
          width={bar.width}
          height={Math.max(12, height - 6)}
          fill="#111111"
        />
      ))}
      {showLabel && (
        <text
          x={totalWidth / 2}
          y={height + 11}
          textAnchor="middle"
          fontSize="10"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fontWeight="600"
          fill="#191919"
        >
          {clean}
        </text>
      )}
    </svg>
  );
};
