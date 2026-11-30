export interface PhotoAdjustments {
  /** Basic brightness / exposure shift: -50 (tối) to +50 (sáng), default 0 */
  brightness: number;
  /** Basic contrast shift: -50 to +50, default 0 */
  contrast: number;
  /** Color temperature (Kelvin): -50 (lạnh / xanh) to +50 (ấm / vàng cam), default 0 */
  temperature: number;
  /** Color saturation: -50 to +50, default 0 */
  saturation: number;
}

export const DEFAULT_PHOTO_ADJUSTMENTS: PhotoAdjustments = {
  brightness: 0,
  contrast: 0,
  temperature: 0,
  saturation: 0,
};

export function normalizePhotoAdjustments(
  adj?: Partial<PhotoAdjustments> | null
): PhotoAdjustments {
  const clamp = (val: unknown) => {
    const n = typeof val === 'number' && Number.isFinite(val) ? val : 0;
    return Math.max(-50, Math.min(50, Math.round(n)));
  };
  return {
    brightness: clamp(adj?.brightness),
    contrast: clamp(adj?.contrast),
    temperature: clamp(adj?.temperature),
    saturation: clamp(adj?.saturation),
  };
}

export function hasPhotoAdjustments(adj?: Partial<PhotoAdjustments> | null): boolean {
  if (!adj) return false;
  return (
    (adj.brightness ?? 0) !== 0 ||
    (adj.contrast ?? 0) !== 0 ||
    (adj.temperature ?? 0) !== 0 ||
    (adj.saturation ?? 0) !== 0
  );
}

/**
 * Computes a unified 4x5 sRGB color transformation matrix (20 numbers, row-major)
 * shared identically by:
 * 1) Real-time GPU SVG `<feColorMatrix colorInterpolationFilters="sRGB" />` preview
 * 2) 300 DPI Canvas export RGBA pixel pass (`applyPhotoAdjustmentsRgba`)
 *
 * Guarantees 1:1 color fidelity between screen preview and exported lab print JPEG.
 */
export function computePhotoColorMatrix(
  rawAdj?: Partial<PhotoAdjustments> | null
): number[] {
  const { brightness, contrast, temperature, saturation } =
    normalizePhotoAdjustments(rawAdj);

  // 1. White-balance temperature gains (warm boosts R & gently G, cools B; cool reverses)
  const t = temperature / 100; // -0.5 .. +0.5
  const rTemp = 1 + t * 0.36;
  const gTemp = 1 + t * 0.06;
  const bTemp = 1 - t * 0.38;

  // 2. Rec. 709 luminance-preserving saturation matrix
  const s = 1 + (saturation / 100) * 1.0; // 0.5 .. 1.5
  const lumR = 0.2126;
  const lumG = 0.7152;
  const lumB = 0.0722;
  const invS = 1 - s;

  const sRR = lumR * invS + s;
  const sRG = lumG * invS;
  const sRB = lumB * invS;

  const sGR = lumR * invS;
  const sGG = lumG * invS + s;
  const sGB = lumB * invS;

  const sBR = lumR * invS;
  const sBG = lumG * invS;
  const sBB = lumB * invS + s;

  // 3. Brightness (exposure gain + subtle midtone lift) and Contrast around 0.5
  const bNorm = brightness / 100; // -0.5 .. +0.5
  const bGain = 1 + bNorm * 0.65;
  const bOffset = bNorm * 0.14;
  const cFactor = 1 + (contrast / 100) * 0.7;

  const gain = cFactor * bGain;
  const offset = cFactor * (bOffset - 0.5) + 0.5;

  // Combine: M_final = M_contrast_brightness * M_sat * M_temp
  const m00 = gain * sRR * rTemp;
  const m01 = gain * sRG * gTemp;
  const m02 = gain * sRB * bTemp;

  const m10 = gain * sGR * rTemp;
  const m11 = gain * sGG * gTemp;
  const m12 = gain * sGB * bTemp;

  const m20 = gain * sBR * rTemp;
  const m21 = gain * sBG * gTemp;
  const m22 = gain * sBB * bTemp;

  return [
    m00, m01, m02, 0, offset,
    m10, m11, m12, 0, offset,
    m20, m21, m22, 0, offset,
    0,   0,   0,   1, 0,
  ];
}

export function formatColorMatrixSvgValues(
  rawAdj?: Partial<PhotoAdjustments> | null
): string {
  return computePhotoColorMatrix(rawAdj)
    .map((n) => Number(n.toFixed(6)))
    .join(' ');
}

/**
 * Applies the exact sRGB color matrix to an RGBA pixel buffer in-place for 300 DPI print export.
 */
export function applyPhotoAdjustmentsRgba(
  pixels: Uint8ClampedArray,
  rawAdj?: Partial<PhotoAdjustments> | null
): Uint8ClampedArray {
  if (!hasPhotoAdjustments(rawAdj)) {
    return pixels;
  }

  const m = computePhotoColorMatrix(rawAdj);
  const m00 = m[0], m01 = m[1], m02 = m[2], o0 = m[4] * 255;
  const m10 = m[5], m11 = m[6], m12 = m[7], o1 = m[9] * 255;
  const m20 = m[10], m21 = m[11], m22 = m[12], o2 = m[14] * 255;

  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];

    pixels[i] = Math.round(m00 * r + m01 * g + m02 * b + o0);
    pixels[i + 1] = Math.round(m10 * r + m11 * g + m12 * b + o1);
    pixels[i + 2] = Math.round(m20 * r + m21 * g + m22 * b + o2);
  }

  return pixels;
}
