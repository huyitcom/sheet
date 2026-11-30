import type { PhotoAdjustments } from './photoAdjustments';
export type { PhotoAdjustments } from './photoAdjustments';
export { DEFAULT_PHOTO_ADJUSTMENTS } from './photoAdjustments';

export type NumberingOrder = 'lab-col-bottom-up' | 'row-top-down';

export type PhotoSizePresetId = '6x9' | '9x12' | '10x15' | '13x18' | '15x21';

export type ExportSharpenMode = 'off' | 'standard' | 'high';

export type PaperRollWidthCm = 50 | 60 | 90;

export const PAPER_ROLL_WIDTH_OPTIONS: PaperRollWidthCm[] = [50, 60, 90];

export const MAX_PRINTER_WIDTH_CM: PaperRollWidthCm = 60;

export interface PhotoSizePreset {
  id: PhotoSizePresetId;
  label: string;
  shortLabel: string;
  nominalWidthCm: number;
  nominalHeightCm: number;
  cellWidthPx: number;
  cellHeightPx: number;
  defaultCols: number;
  defaultRows: number;
  colGutterPx: number;
  rowGutterPx: number;
  rightStripPx: number;
}

export const PHOTO_SIZE_PRESETS: PhotoSizePreset[] = [
  {
    id: '6x9',
    label: '6×9 cm',
    shortLabel: '6×9',
    nominalWidthCm: 9,
    nominalHeightCm: 6,
    cellWidthPx: 1063, // 9.00 cm @ 300 DPI
    cellHeightPx: 709, // 6.00 cm @ 300 DPI
    defaultCols: 6,
    defaultRows: 6, // 36 photos/sheet -> 58.40 x 36.33 cm (<= 60cm)
    colGutterPx: 70,
    rowGutterPx: 6,
    rightStripPx: 170,
  },
  {
    id: '9x12',
    label: '9×12 cm',
    shortLabel: '9×12',
    nominalWidthCm: 12,
    nominalHeightCm: 9,
    cellWidthPx: 1417, // 12.00 cm @ 300 DPI
    cellHeightPx: 1063, // 9.00 cm @ 300 DPI
    defaultCols: 4,
    defaultRows: 4, // 16 photos/sheet -> 51.46 x 36.21 cm (<= 60cm)
    colGutterPx: 80,
    rowGutterPx: 6,
    rightStripPx: 170,
  },
  {
    id: '10x15',
    label: '10×15 cm',
    shortLabel: '10×15',
    nominalWidthCm: 15,
    nominalHeightCm: 10,
    cellWidthPx: 1772, // 15.00 cm @ 300 DPI
    cellHeightPx: 1181, // 10.00 cm @ 300 DPI
    defaultCols: 3,
    defaultRows: 4, // 12 photos/sheet -> 47.80 x 40.21 cm (<= 60cm)
    colGutterPx: 80,
    rowGutterPx: 6,
    rightStripPx: 170,
  },
  {
    id: '13x18',
    label: '13×18 cm',
    shortLabel: '13×18',
    nominalWidthCm: 18,
    nominalHeightCm: 13,
    cellWidthPx: 2115, // ~17.91 cm @ 300 DPI (exact Lab reference)
    cellHeightPx: 1535, // ~13.00 cm @ 300 DPI
    defaultCols: 3,
    defaultRows: 3, // 9 photos/sheet -> 56.52 x 39.15 cm (<= 60cm)
    colGutterPx: 80,
    rowGutterPx: 6,
    rightStripPx: 170,
  },
  {
    id: '15x21',
    label: '15×21 cm',
    shortLabel: '15×21',
    nominalWidthCm: 21,
    nominalHeightCm: 15,
    cellWidthPx: 2480, // 21.00 cm @ 300 DPI
    cellHeightPx: 1772, // 15.00 cm @ 300 DPI
    defaultCols: 2,
    defaultRows: 3, // 6 photos/sheet -> 44.11 x 45.17 cm (<= 60cm)
    colGutterPx: 80,
    rowGutterPx: 6,
    rightStripPx: 170,
  },
];

export interface SheetConfig {
  presetId: PhotoSizePresetId;
  maxPaperWidthCm: PaperRollWidthCm;
  dpi: number;
  cols: number;
  rows: number;
  cellWidthPx: number;
  cellHeightPx: number;
  colGutterPx: number;
  rowGutterPx: number;
  topMarginPx: number;
  bottomMarginPx: number;
  leftMarginPx: number;
  rightStripPx: number;
  numberingOrder: NumberingOrder;
  showSlotNumbers: boolean;
  showLabSideStrip: boolean;
  autoRotatePortrait: boolean;
  clampToCover: boolean;
  labPathPrefix: string;
  exportSharpenMode?: ExportSharpenMode;
  totalOrderSheetsOverride?: number | null;
  totalOrderPcsOverride?: number | null;
}

export interface PhotoItem {
  id: string;
  name: string;
  url: string; // Full-resolution original URL for 300 DPI print export
  previewUrl?: string; // Lightweight 720px screen proxy (~40KB) for instant sheet switching
  thumbUrl?: string; // Tiny 160px thumbnail (~6KB) for sidebar queue list
  originalFile?: File; // Raw original File reference for on-demand 300 DPI export
  naturalWidth: number;
  naturalHeight: number;
  zoom: number; // 1.0 = default center cover-fit
  panX: number; // normalized fraction of frameW (-1.0 to +1.0, 0 = centered)
  panY: number; // normalized fraction of frameH (-1.0 to +1.0, 0 = centered)
  rotationDeg: number; // 0, -90, 90, 180
  flipX: boolean;
  isAutoRotated: boolean;
  adjustments?: PhotoAdjustments;
}

export interface SlotGeometry {
  slotNumber: number; // 1..9
  row: number; // 0 = top, 1 = middle, 2 = bottom
  col: number; // 0 = left, 1 = center, 2 = right
  x: number;
  y: number;
  width: number;
  height: number;
  labelX: number; // Red slot number X in gutter
  labelY: number; // Red slot number Y near bottom-right of cell
}

export interface SheetGeometry {
  totalWidthPx: number;
  totalHeightPx: number;
  totalWidthCm: number;
  totalHeightCm: number;
  cellWidthCm: number;
  cellHeightCm: number;
  slots: SlotGeometry[];
  rightStripX: number;
  rightStripWidth: number;
}

export interface CoverTransformResult {
  effectiveImgW: number;
  effectiveImgH: number;
  baseCoverScale: number;
  totalScale: number;
  drawnW: number;
  drawnH: number;
  rawScaledW: number;
  rawScaledH: number;
  maxCoverPanX: number;
  maxCoverPanY: number;
  appliedPanX: number;
  appliedPanY: number;
  offsetX: number;
  offsetY: number;
  cropMode: 'crop-horizontal' | 'crop-vertical' | 'exact-fit';
  cropHorizontalPct: number;
  cropVerticalPct: number;
  croppedLeftMm: number;
  croppedRightMm: number;
  croppedTopMm: number;
  croppedBottomMm: number;
  hasWhiteGap: boolean;
}

export interface SheetPage {
  sheetNumber: number; // 1-based
  totalSheets: number;
  slots: Array<{
    slotNumber: number; // 1..9 position within this sheet
    globalNumber: number; // Continuous 1-based sequence across all sheets (Sheet 1: 1..9, Sheet 2: 10..18, ...)
    geometry: SlotGeometry;
    photo: PhotoItem | null;
  }>;
}

/**
 * Exact 300 DPI geometry matching the user's 6675 x 4624 px 13x18cm 9-up Lab Roll reference sheet.
 * 3 columns x 2115px + 2 x 80px gutters + 170px right strip = 6675px
 * 6px top margin + 3 rows x 1535px + 2 x 6px row gutters + 1px bottom = 4624px
 */
export const DEFAULT_SHEET_CONFIG: SheetConfig = {
  presetId: '13x18',
  maxPaperWidthCm: 60,
  dpi: 300,
  cols: 3,
  rows: 3,
  cellWidthPx: 2115, // ~17.91 cm at 300 DPI (nominal 18cm)
  cellHeightPx: 1535, // ~13.00 cm at 300 DPI (nominal 13cm)
  colGutterPx: 80, // ~6.8 mm vertical gutter containing red index numbers
  rowGutterPx: 6, // ~0.5 mm horizontal hairline gutter
  topMarginPx: 6,
  bottomMarginPx: 1,
  leftMarginPx: 0,
  rightStripPx: 170,
  numberingOrder: 'lab-col-bottom-up',
  showSlotNumbers: true,
  showLabSideStrip: true,
  autoRotatePortrait: true,
  clampToCover: true,
  labPathPrefix: 'z/Data/2026/T10-2026/01/0005 Man Tran Photo/Chuong/ROLL/s/',
  exportSharpenMode: 'standard',
  totalOrderSheetsOverride: null,
  totalOrderPcsOverride: null,
};

export function getPhotoSizePreset(presetId: PhotoSizePresetId): PhotoSizePreset {
  return (
    PHOTO_SIZE_PRESETS.find((p) => p.id === presetId) ??
    PHOTO_SIZE_PRESETS.find((p) => p.id === '13x18')!
  );
}

/**
 * Computes the maximum number of columns that fit inside the printer's max sheet width (60 cm).
 */
export function getMaxColsForPrinterWidth(
  config: Pick<
    SheetConfig,
    'cellWidthPx' | 'colGutterPx' | 'leftMarginPx' | 'rightStripPx' | 'dpi'
  >,
  maxWidthCm: number = MAX_PRINTER_WIDTH_CM
): number {
  const maxPx = Math.floor((maxWidthCm / 2.54) * config.dpi);
  const fixedMargins = config.leftMarginPx + config.rightStripPx;
  const availablePx = maxPx - fixedMargins;
  if (availablePx < config.cellWidthPx) {
    return 1;
  }
  const maxCols = Math.floor(
    (availablePx + config.colGutterPx) / (config.cellWidthPx + config.colGutterPx)
  );
  return Math.max(1, maxCols);
}

/**
 * Ensures any SheetConfig update never exceeds the selected paper roll width (50, 60, or 90 cm).
 */
export function enforceMaxSheetWidth(
  config: SheetConfig,
  maxWidthCm: number = config.maxPaperWidthCm ?? MAX_PRINTER_WIDTH_CM
): SheetConfig {
  const maxCols = getMaxColsForPrinterWidth(config, maxWidthCm);
  const safeCols = Math.max(1, Math.min(config.cols, maxCols));
  const safeRows = Math.max(1, Math.min(config.rows, 10));
  return {
    ...config,
    cols: safeCols,
    rows: safeRows,
  };
}

/**
 * Computes the optimal column count for a photo preset given the selected paper roll width.
 */
export function getOptimalColsForPreset(
  preset: PhotoSizePreset,
  maxWidthCm: PaperRollWidthCm,
  dpi: number = 300,
  leftMarginPx: number = 0
): number {
  return getMaxColsForPrinterWidth(
    {
      cellWidthPx: preset.cellWidthPx,
      colGutterPx: preset.colGutterPx,
      leftMarginPx,
      rightStripPx: preset.rightStripPx,
      dpi,
    },
    maxWidthCm
  );
}

/**
 * Applies a photo size preset (6x9, 9x12, 10x15, 13x18, 15x21 cm) while preserving the
 * user's selected paper roll width (50, 60, or 90 cm) and packing optimal columns within it.
 */
export function applyPhotoSizePreset(
  currentConfig: SheetConfig,
  presetId: PhotoSizePresetId
): SheetConfig {
  const preset = getPhotoSizePreset(presetId);
  const paperWidthCm = currentConfig.maxPaperWidthCm ?? MAX_PRINTER_WIDTH_CM;
  const optimalCols = getOptimalColsForPreset(
    preset,
    paperWidthCm,
    currentConfig.dpi,
    currentConfig.leftMarginPx
  );
  return enforceMaxSheetWidth(
    {
      ...currentConfig,
      presetId: preset.id,
      maxPaperWidthCm: paperWidthCm,
      cellWidthPx: preset.cellWidthPx,
      cellHeightPx: preset.cellHeightPx,
      cols: optimalCols,
      rows: preset.defaultRows,
      colGutterPx: preset.colGutterPx,
      rowGutterPx: preset.rowGutterPx,
      rightStripPx: preset.rightStripPx,
    },
    paperWidthCm
  );
}

/**
 * Switches the printer paper roll width (50, 60, or 90 cm) and automatically updates
 * the grid column count to fit optimally within the chosen roll width.
 */
export function applyPaperRollWidth(
  currentConfig: SheetConfig,
  paperWidthCm: PaperRollWidthCm
): SheetConfig {
  const nextBase: SheetConfig = {
    ...currentConfig,
    maxPaperWidthCm: paperWidthCm,
  };
  const maxCols = getMaxColsForPrinterWidth(nextBase, paperWidthCm);
  return enforceMaxSheetWidth(
    {
      ...nextBase,
      cols: maxCols,
    },
    paperWidthCm
  );
}

/**
 * Reflows existing photos cleanly when the user switches photo size or grid dimensions
 * (e.g., 9 photos/sheet -> 12, 16, 36, or 6 photos/sheet) without losing any uploaded photos.
 */
export function reflowSlotsForSheetSize(
  currentSlots: Array<PhotoItem | null>,
  newSlotsPerSheet: number,
  minSheets: number = 1
): Array<PhotoItem | null> {
  const filledOnly = currentSlots.filter((p): p is PhotoItem => p !== null);
  return normalizeSlotArray(filledOnly, newSlotsPerSheet, minSheets);
}

export function pxToCm(px: number, dpi: number = 300): number {
  return (px / dpi) * 2.54;
}

export function pxToMm(px: number, dpi: number = 300): number {
  return (px / dpi) * 25.4;
}

/**
 * Determines default rotation for an uploaded image.
 * In a 13x18cm 9-up landscape roll sheet (where each frame is 18cm wide x 13cm high),
 * vertical portrait photos (height > width) are rotated -90 deg counter-clockwise by default
 * so their long edge fits the 18cm horizontal side of the frame (matching slots 2, 3, 6 in the reference sheet).
 */
export function getAutoRotationForPhoto(
  naturalWidth: number,
  naturalHeight: number,
  frameWidth: number = 2115,
  frameHeight: number = 1535,
  autoRotatePortrait: boolean = true
): number {
  if (!autoRotatePortrait) return 0;
  const isImagePortrait = naturalHeight > naturalWidth;
  const isFrameLandscape = frameWidth >= frameHeight;
  if (isImagePortrait && isFrameLandscape) {
    return -90;
  }
  return 0;
}

/**
 * Maps a (row, col) position in the 3x3 grid to its 1..9 slot number.
 * - 'lab-col-bottom-up' (matches reference image):
 *   Col 0: Bottom=1, Middle=2, Top=3
 *   Col 1: Bottom=4, Middle=5, Top=6
 *   Col 2: Bottom=7, Middle=8, Top=9
 * - 'row-top-down':
 *   Row 0: 1, 2, 3
 *   Row 1: 4, 5, 6
 *   Row 2: 7, 8, 9
 */
export function getSlotNumberForGridCell(
  row: number,
  col: number,
  rows: number = 3,
  cols: number = 3,
  order: NumberingOrder = 'lab-col-bottom-up'
): number {
  if (order === 'lab-col-bottom-up') {
    const indexFromBottom = rows - 1 - row; // row 2 -> 0, row 1 -> 1, row 0 -> 2
    return col * rows + indexFromBottom + 1;
  }
  return row * cols + col + 1;
}

/**
 * Computes full pixel geometry for all 9 frames and gutters on a sheet.
 */
export function computeSheetGeometry(config: SheetConfig = DEFAULT_SHEET_CONFIG): SheetGeometry {
  const {
    dpi,
    cols,
    rows,
    cellWidthPx,
    cellHeightPx,
    colGutterPx,
    rowGutterPx,
    topMarginPx,
    bottomMarginPx,
    leftMarginPx,
    rightStripPx,
    numberingOrder,
  } = config;

  const totalWidthPx =
    leftMarginPx + cols * cellWidthPx + Math.max(0, cols - 1) * colGutterPx + rightStripPx;
  const totalHeightPx =
    topMarginPx + rows * cellHeightPx + Math.max(0, rows - 1) * rowGutterPx + bottomMarginPx;

  const slots: SlotGeometry[] = [];

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const slotNumber = getSlotNumberForGridCell(row, col, rows, cols, numberingOrder);
      const x = leftMarginPx + col * (cellWidthPx + colGutterPx);
      const y = topMarginPx + row * (cellHeightPx + rowGutterPx);

      // Red slot number sits in the vertical gutter immediately to the right of the cell, near the bottom corner
      const labelX = x + cellWidthPx + 8;
      const labelY = y + cellHeightPx - 10;

      slots.push({
        slotNumber,
        row,
        col,
        x,
        y,
        width: cellWidthPx,
        height: cellHeightPx,
        labelX,
        labelY,
      });
    }
  }

  // Sort slots by slotNumber 1..9 so slot[0] is Slot #1, etc.
  slots.sort((a, b) => a.slotNumber - b.slotNumber);

  const rightStripX = leftMarginPx + cols * cellWidthPx + Math.max(0, cols - 1) * colGutterPx;

  return {
    totalWidthPx,
    totalHeightPx,
    totalWidthCm: Number(pxToCm(totalWidthPx, dpi).toFixed(2)),
    totalHeightCm: Number(pxToCm(totalHeightPx, dpi).toFixed(2)),
    cellWidthCm: Number(pxToCm(cellWidthPx, dpi).toFixed(2)),
    cellHeightCm: Number(pxToCm(cellHeightPx, dpi).toFixed(2)),
    slots,
    rightStripX,
    rightStripWidth: rightStripPx,
  };
}

/**
 * Core center cover-fit and interactive pan/zoom math for a single photo inside a 13x18cm cell.
 * Guarantees:
 * - By default (zoom=1, panX=0, panY=0), the image is centered and scaled to cover the frame:
 *   - If image aspect ratio > frame aspect ratio ("dài quá"), height matches frame height and left/right sides are cropped equally ("crop 2 bên").
 *   - If image aspect ratio < frame aspect ratio ("cao quá"), width matches frame width and top/bottom sides are cropped equally ("crop trên dưới").
 * - Users can freely pan (panX, panY) and zoom (zoom) while getting accurate crop metrics.
 */
export function computeCoverTransform(params: {
  imgW: number;
  imgH: number;
  frameW: number;
  frameH: number;
  rotationDeg?: number;
  zoom?: number;
  panX?: number;
  panY?: number;
  clampToCover?: boolean;
  dpi?: number;
}): CoverTransformResult {
  const {
    imgW,
    imgH,
    frameW,
    frameH,
    rotationDeg = 0,
    zoom = 1,
    panX = 0,
    panY = 0,
    clampToCover = false,
    dpi = 300,
  } = params;

  const safeImgW = Math.max(1, imgW);
  const safeImgH = Math.max(1, imgH);
  const safeFrameW = Math.max(1, frameW);
  const safeFrameH = Math.max(1, frameH);
  const safeZoom = Math.max(0.25, Math.min(5, zoom));

  const normRot = ((rotationDeg % 360) + 360) % 360;
  const isQuarterTurn = normRot === 90 || normRot === 270;

  const effectiveImgW = isQuarterTurn ? safeImgH : safeImgW;
  const effectiveImgH = isQuarterTurn ? safeImgW : safeImgH;

  const scaleX = safeFrameW / effectiveImgW;
  const scaleY = safeFrameH / effectiveImgH;

  // Base cover scale fills the entire frame with no blank margins
  const baseCoverScale = Math.max(scaleX, scaleY);
  const totalScale = baseCoverScale * safeZoom;

  const drawnW = effectiveImgW * totalScale;
  const drawnH = effectiveImgH * totalScale;

  const rawScaledW = safeImgW * totalScale;
  const rawScaledH = safeImgH * totalScale;

  // Determine whether the default cover fit crops left/right ("crop 2 bên") or top/bottom ("crop trên dưới")
  const imgAspect = effectiveImgW / effectiveImgH;
  const frameAspect = safeFrameW / safeFrameH;
  const epsilon = 0.002;

  let cropMode: 'crop-horizontal' | 'crop-vertical' | 'exact-fit' = 'exact-fit';
  if (imgAspect > frameAspect + epsilon) {
    cropMode = 'crop-horizontal'; // dài quá -> crop 2 bên
  } else if (imgAspect < frameAspect - epsilon) {
    cropMode = 'crop-vertical'; // cao quá -> crop trên dưới
  }

  // Max normalized pan before exposing white margin inside the frame
  const maxCoverPanX = Math.max(0, (drawnW - safeFrameW) / (2 * safeFrameW));
  const maxCoverPanY = Math.max(0, (drawnH - safeFrameH) / (2 * safeFrameH));

  let appliedPanX = panX;
  let appliedPanY = panY;

  if (clampToCover) {
    appliedPanX = Math.max(-maxCoverPanX, Math.min(maxCoverPanX, panX));
    appliedPanY = Math.max(-maxCoverPanY, Math.min(maxCoverPanY, panY));
  } else {
    // Allow free dragging up/down/left/right up to 90% of frame size
    appliedPanX = Math.max(-0.9, Math.min(0.9, panX));
    appliedPanY = Math.max(-0.9, Math.min(0.9, panY));
  }

  const offsetX = appliedPanX * safeFrameW;
  const offsetY = appliedPanY * safeFrameH;

  // Calculate overhang / cropped edges in frame pixels
  const leftOverhangPx = (drawnW - safeFrameW) / 2 - offsetX;
  const rightOverhangPx = (drawnW - safeFrameW) / 2 + offsetX;
  const topOverhangPx = (drawnH - safeFrameH) / 2 - offsetY;
  const bottomOverhangPx = (drawnH - safeFrameH) / 2 + offsetY;

  const hasWhiteGap =
    leftOverhangPx < -0.5 ||
    rightOverhangPx < -0.5 ||
    topOverhangPx < -0.5 ||
    bottomOverhangPx < -0.5;

  const cropHorizontalPct =
    drawnW > safeFrameW ? Number((((drawnW - safeFrameW) / drawnW) * 100).toFixed(1)) : 0;
  const cropVerticalPct =
    drawnH > safeFrameH ? Number((((drawnH - safeFrameH) / drawnH) * 100).toFixed(1)) : 0;

  return {
    effectiveImgW,
    effectiveImgH,
    baseCoverScale,
    totalScale,
    drawnW,
    drawnH,
    rawScaledW,
    rawScaledH,
    maxCoverPanX,
    maxCoverPanY,
    appliedPanX,
    appliedPanY,
    offsetX,
    offsetY,
    cropMode,
    cropHorizontalPct,
    cropVerticalPct,
    croppedLeftMm: Number(Math.max(0, pxToMm(leftOverhangPx, dpi)).toFixed(1)),
    croppedRightMm: Number(Math.max(0, pxToMm(rightOverhangPx, dpi)).toFixed(1)),
    croppedTopMm: Number(Math.max(0, pxToMm(topOverhangPx, dpi)).toFixed(1)),
    croppedBottomMm: Number(Math.max(0, pxToMm(bottomOverhangPx, dpi)).toFixed(1)),
    hasWhiteGap,
  };
}

/**
 * Normalizes a slot list so its length is always at least 1 sheet (9 slots)
 * and trims trailing completely-empty sheets (keeping at least 1 sheet).
 */
export function normalizeSlotArray(
  slots: Array<PhotoItem | null>,
  slotsPerSheet: number = 9,
  minSheets: number = 1
): Array<PhotoItem | null> {
  const result = [...slots];
  const minLength = Math.max(1, minSheets) * slotsPerSheet;

  while (result.length < minLength || result.length % slotsPerSheet !== 0) {
    result.push(null);
  }

  // Trim trailing empty sheets beyond minLength
  while (result.length > minLength) {
    const lastSheetStart = result.length - slotsPerSheet;
    const lastSheetHasPhoto = result
      .slice(lastSheetStart, result.length)
      .some((item) => item !== null);
    if (!lastSheetHasPhoto) {
      result.splice(lastSheetStart, slotsPerSheet);
    } else {
      break;
    }
  }

  return result;
}

/**
 * Appends one or many uploaded photos into slots.
 * Fills any existing empty (null) slots first, then appends remaining photos,
 * automatically creating a new 9-photo sheet for every 9 photos.
 */
export function appendPhotosToSheets(
  currentSlots: Array<PhotoItem | null>,
  newPhotos: PhotoItem[],
  slotsPerSheet: number = 9
): {
  slots: Array<PhotoItem | null>;
  firstInsertedGlobalIndex: number;
  totalSheets: number;
} {
  if (newPhotos.length === 0) {
    const normalized = normalizeSlotArray(currentSlots, slotsPerSheet);
    return {
      slots: normalized,
      firstInsertedGlobalIndex: 0,
      totalSheets: Math.max(1, Math.ceil(normalized.length / slotsPerSheet)),
    };
  }

  const next = [...currentSlots];
  let firstInsertedGlobalIndex = -1;

  for (const photo of newPhotos) {
    const emptyIdx = next.findIndex((item) => item === null);
    if (emptyIdx !== -1) {
      next[emptyIdx] = photo;
      if (firstInsertedGlobalIndex === -1) {
        firstInsertedGlobalIndex = emptyIdx;
      }
    } else {
      if (firstInsertedGlobalIndex === -1) {
        firstInsertedGlobalIndex = next.length;
      }
      next.push(photo);
    }
  }

  const normalized = normalizeSlotArray(next, slotsPerSheet);
  return {
    slots: normalized,
    firstInsertedGlobalIndex: Math.max(0, firstInsertedGlobalIndex),
    totalSheets: Math.max(1, Math.ceil(normalized.length / slotsPerSheet)),
  };
}

/**
 * Replaces the photo in a specific target slot (or inserts multiple dropped photos starting at that slot).
 * Used when the user drags an image file from their computer or drags a photo onto a specific frame in the sheet.
 */
export function replaceOrInsertPhotosAtSlot(
  currentSlots: Array<PhotoItem | null>,
  targetGlobalIndex: number,
  newPhotos: PhotoItem[],
  slotsPerSheet: number = 9
): Array<PhotoItem | null> {
  if (newPhotos.length === 0 || targetGlobalIndex < 0) {
    return normalizeSlotArray(currentSlots, slotsPerSheet);
  }

  const next = [...currentSlots];
  while (next.length <= targetGlobalIndex) {
    next.push(null);
  }

  // First photo directly replaces the target frame
  next[targetGlobalIndex] = newPhotos[0];

  // If the user dropped multiple files onto a single frame, place the rest into subsequent empty slots or new sheets
  if (newPhotos.length > 1) {
    const remaining = newPhotos.slice(1);
    return appendPhotosToSheets(next, remaining, slotsPerSheet).slots;
  }

  return normalizeSlotArray(next, slotsPerSheet);
}

/**
 * Swaps two frames in the sheet (or across sheets) when dragging a photo from one frame/list item to another frame.
 */
export function swapPhotoSlots(
  currentSlots: Array<PhotoItem | null>,
  sourceGlobalIndex: number,
  targetGlobalIndex: number,
  slotsPerSheet: number = 9
): Array<PhotoItem | null> {
  if (
    sourceGlobalIndex < 0 ||
    targetGlobalIndex < 0 ||
    sourceGlobalIndex === targetGlobalIndex
  ) {
    return normalizeSlotArray(currentSlots, slotsPerSheet);
  }

  const maxIdx = Math.max(sourceGlobalIndex, targetGlobalIndex);
  const next = [...currentSlots];
  while (next.length <= maxIdx) {
    next.push(null);
  }

  const temp = next[sourceGlobalIndex] ?? null;
  next[sourceGlobalIndex] = next[targetGlobalIndex] ?? null;
  next[targetGlobalIndex] = temp;

  return normalizeSlotArray(next, slotsPerSheet);
}

/**
 * Automatically groups uploaded photos into 9-photo sheets.
 */
export function paginatePhotosIntoSheets(
  photos: Array<PhotoItem | null>,
  config: SheetConfig = DEFAULT_SHEET_CONFIG,
  minSheets: number = 1
): SheetPage[] {
  const geometry = computeSheetGeometry(config);
  const slotsPerSheet = config.cols * config.rows;
  const normalized = normalizeSlotArray(photos, slotsPerSheet, minSheets);
  const totalSheets = Math.max(1, Math.ceil(normalized.length / slotsPerSheet));
  const pages: SheetPage[] = [];

  for (let s = 0; s < totalSheets; s++) {
    const sheetPhotos = normalized.slice(s * slotsPerSheet, (s + 1) * slotsPerSheet);
    const slots = geometry.slots.map((slotGeom, idx) => ({
      slotNumber: slotGeom.slotNumber,
      globalNumber: s * slotsPerSheet + slotGeom.slotNumber,
      geometry: slotGeom,
      photo: sheetPhotos[idx] ?? null,
    }));

    pages.push({
      sheetNumber: s + 1,
      totalSheets,
      slots,
    });
  }

  return pages;
}

/**
 * Formats the vertical red Lab imprint text along the right edge of the sheet:
 * e.g. "z/Data/2026/T10-2026/01/0005 Man Tran Photo/Chuong/ROLL/s/ sheet 1/13 (120 pcs)"
 */
export function formatLabSideString(
  config: SheetConfig,
  sheetNumber: number,
  computedTotalSheets: number,
  computedTotalPhotos: number
): string {
  const prefix = config.labPathPrefix.trim();
  const displaySheets =
    config.totalOrderSheetsOverride && config.totalOrderSheetsOverride > 0
      ? config.totalOrderSheetsOverride
      : computedTotalSheets;
  const displayPcs =
    config.totalOrderPcsOverride && config.totalOrderPcsOverride > 0
      ? config.totalOrderPcsOverride
      : computedTotalPhotos;
  return `${prefix} sheet ${sheetNumber}/${displaySheets} (${displayPcs} pcs)`;
}

/**
 * Embeds exact DPI resolution metadata (e.g. 300 Pixels/Inch) into a JPEG binary buffer
 * using JFIF APP0, EXIF APP1, and Photoshop APP13 (8BIM 0x03ED ResolutionInfo) headers
 * so Adobe Photoshop, Lightroom, and Lab printers open the exported 6675 x 4624 px file
 * at 56.52 x 39.15 cm @ 300 Pixels/Inch (88.3M).
 */
export function injectJpegDpiHeader(
  jpegBytes: Uint8Array,
  dpi: number = 300
): Uint8Array {
  if (jpegBytes.length < 4 || jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) {
    return jpegBytes;
  }

  const safeDpi = Math.max(72, Math.min(2400, Math.round(dpi)));
  const hi = (safeDpi >> 8) & 0xff;
  const lo = safeDpi & 0xff;

  // 1. 18-byte JFIF APP0 segment with units = 1 (Pixels/Inch) and X/Y density = dpi
  const app0 = new Uint8Array([
    0xff, 0xe0, // APP0 marker
    0x00, 0x10, // Length = 16
    0x4a, 0x46, 0x49, 0x46, 0x00, // "JFIF\0"
    0x01, 0x01, // Version 1.1
    0x01, // Units: 1 = Pixels/Inch
    hi, lo, // Xdensity = 300
    hi, lo, // Ydensity = 300
    0x00, 0x00, // No thumbnail
  ]);

  // 2. 76-byte EXIF APP1 segment with XResolution, YResolution = dpi/1 and ResolutionUnit = 2 (Inches)
  const app1 = new Uint8Array([
    0xff, 0xe1, // APP1 marker
    0x00, 0x4a, // Length = 74 bytes
    0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // "Exif\0\0"
    // TIFF Header (offset 0)
    0x4d, 0x4d, // "MM" Big-Endian
    0x00, 0x2a, // 42
    0x00, 0x00, 0x00, 0x08, // IFD0 offset = 8
    // IFD0 (offset 8): 3 entries
    0x00, 0x03,
    // Entry 1: XResolution (0x011A), RATIONAL (5), count 1, offset 50 (0x32)
    0x01, 0x1a, 0x00, 0x05, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x32,
    // Entry 2: YResolution (0x011B), RATIONAL (5), count 1, offset 58 (0x3A)
    0x01, 0x1b, 0x00, 0x05, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x3a,
    // Entry 3: ResolutionUnit (0x0128), SHORT (3), count 1, value 2 (Inches)
    0x01, 0x28, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, 0x02, 0x00, 0x00,
    // Next IFD offset = 0 (offset 46)
    0x00, 0x00, 0x00, 0x00,
    // XResolution RATIONAL value (offset 50)
    0x00, 0x00, hi, lo, 0x00, 0x00, 0x00, 0x01,
    // YResolution RATIONAL value (offset 58)
    0x00, 0x00, hi, lo, 0x00, 0x00, 0x00, 0x01,
  ]);

  // 3. 46-byte Photoshop 3.0 APP13 (8BIM 0x03ED ResolutionInfo) segment
  // Matches the exact 8BIM 0x03ED block from the reference Photoshop file
  const app13 = new Uint8Array([
    0xff, 0xed, // APP13 marker
    0x00, 0x2c, // Length = 44 bytes (2 + 14 + 28)
    // "Photoshop 3.0\0" (14 bytes)
    0x50, 0x68, 0x6f, 0x74, 0x6f, 0x73, 0x68, 0x6f, 0x70, 0x20, 0x33, 0x2e, 0x30, 0x00,
    // "8BIM" (4 bytes)
    0x38, 0x42, 0x49, 0x4d,
    // Resource ID 0x03ED (1005 = ResolutionInfo)
    0x03, 0xed,
    // Empty Pascal string padded to 2 bytes
    0x00, 0x00,
    // Data length = 16 bytes (0x00000010)
    0x00, 0x00, 0x00, 0x10,
    // hRes (fixed-point 16.16 = dpi.0), hResUnit = 1 (Pixels/Inch), widthUnit = 1
    hi, lo, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01,
    // vRes (fixed-point 16.16 = dpi.0), vResUnit = 1 (Pixels/Inch), heightUnit = 1
    hi, lo, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01,
  ]);

  // Skip existing initial APP0 (FF E0) segment from canvas encoder if present right after SOI
  let bodyOffset = 2;
  if (
    jpegBytes.length > 4 &&
    jpegBytes[2] === 0xff &&
    jpegBytes[3] === 0xe0
  ) {
    const segLen = (jpegBytes[4] << 8) | jpegBytes[5];
    if (2 + 2 + segLen <= jpegBytes.length) {
      bodyOffset = 2 + 2 + segLen;
    }
  }

  const remainingLen = jpegBytes.length - bodyOffset;
  const headersLen = app0.length + app1.length + app13.length;
  const output = new Uint8Array(2 + headersLen + remainingLen);

  // SOI
  output[0] = 0xff;
  output[1] = 0xd8;
  // APP0 (300 DPI JFIF)
  output.set(app0, 2);
  // APP1 (300 DPI EXIF)
  output.set(app1, 2 + app0.length);
  // APP13 (300 DPI Photoshop 8BIM 0x03ED)
  output.set(app13, 2 + app0.length + app1.length);
  // Rest of JPEG stream
  output.set(jpegBytes.subarray(bodyOffset), 2 + headersLen);

  return output;
}

/**
 * Computes intermediate integer dimensions for multi-step progressive downsampling
 * (each step reduces dimensions by ~0.58x-0.65x until reaching target dstW x dstH).
 * Avoids single-step HTML5 Canvas bilinear box-sampling softness when downscaling
 * high-megapixel camera originals (e.g. 6000x4000 -> 2115x1535 or 1063x709).
 */
export function computeProgressiveDownscaleSteps(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): Array<{ width: number; height: number }> {
  const targetW = Math.max(1, Math.round(dstW));
  const targetH = Math.max(1, Math.round(dstH));
  const steps: Array<{ width: number; height: number }> = [];

  let curW = Math.max(1, Math.round(srcW));
  let curH = Math.max(1, Math.round(srcH));

  // Step down gradually by 0.62x whenever current size is > 1.55x target size
  while (curW > targetW * 1.55 && curH > targetH * 1.55 && steps.length < 5) {
    curW = Math.max(targetW, Math.round(curW * 0.62));
    curH = Math.max(targetH, Math.round(curH * 0.62));
    if (curW === targetW && curH === targetH) break;
    steps.push({ width: curW, height: curH });
  }

  steps.push({ width: targetW, height: targetH });
  return steps;
}

/**
 * Applies a fast, separable 3x3 Gaussian Unsharp Mask (USM) to an RGBA pixel buffer
 * to restore micro-contrast (eyes, hair, fabric embroidery, fine text) after downsampling
 * to 300 DPI print cells — matching Photoshop's "Bicubic Sharper (reduction)" and Lab print sharpening.
 *
 * Uses a noise threshold (default 2 levels) and halo clamp (maxDelta = 26) so smooth skin and
 * wall backgrounds remain clean while genuine edges become crisp.
 */
export function applyUnsharpMaskRgba(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  amount: number = 0.48,
  threshold: number = 2
): Uint8ClampedArray {
  if (amount <= 0 || width < 3 || height < 3) {
    return pixels;
  }

  const totalPixels = width * height;
  const rChan = new Uint8Array(totalPixels);
  const gChan = new Uint8Array(totalPixels);
  const bChan = new Uint8Array(totalPixels);

  for (let i = 0, p = 0; i < totalPixels; i++, p += 4) {
    rChan[i] = pixels[p];
    gChan[i] = pixels[p + 1];
    bChan[i] = pixels[p + 2];
  }

  // Temporary horizontal blur buffers (1D kernel [1, 2, 1] / 4)
  const hR = new Uint8Array(totalPixels);
  const hG = new Uint8Array(totalPixels);
  const hB = new Uint8Array(totalPixels);

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    hR[rowOffset] = rChan[rowOffset];
    hG[rowOffset] = gChan[rowOffset];
    hB[rowOffset] = bChan[rowOffset];

    const lastIdx = rowOffset + width - 1;
    hR[lastIdx] = rChan[lastIdx];
    hG[lastIdx] = gChan[lastIdx];
    hB[lastIdx] = bChan[lastIdx];

    for (let x = 1; x < width - 1; x++) {
      const idx = rowOffset + x;
      hR[idx] = (rChan[idx - 1] + (rChan[idx] << 1) + rChan[idx + 1] + 2) >> 2;
      hG[idx] = (gChan[idx - 1] + (gChan[idx] << 1) + gChan[idx + 1] + 2) >> 2;
      hB[idx] = (bChan[idx - 1] + (bChan[idx] << 1) + bChan[idx + 1] + 2) >> 2;
    }
  }

  // Fixed-point multiplier (scale by 256) for fast integer arithmetic
  const amountFP = Math.round(amount * 256);
  const maxBoost = 28; // Prevent overshoot halo artifacts on high-contrast borders

  // Vertical blur pass (1D kernel [1, 2, 1] / 4) + Unsharp Mask combination
  for (let y = 1; y < height - 1; y++) {
    const rowOffset = y * width;
    const prevRow = rowOffset - width;
    const nextRow = rowOffset + width;

    for (let x = 1; x < width - 1; x++) {
      const idx = rowOffset + x;
      const p = idx << 2;

      const blurR = (hR[prevRow + x] + (hR[idx] << 1) + hR[nextRow + x] + 2) >> 2;
      const blurG = (hG[prevRow + x] + (hG[idx] << 1) + hG[nextRow + x] + 2) >> 2;
      const blurB = (hB[prevRow + x] + (hB[idx] << 1) + hB[nextRow + x] + 2) >> 2;

      const origR = rChan[idx];
      const origG = gChan[idx];
      const origB = bChan[idx];

      const diffR = origR - blurR;
      const diffG = origG - blurG;
      const diffB = origB - blurB;

      // Luminance-weighted edge magnitude check against noise threshold
      const absLumDiff = Math.abs(diffR * 77 + diffG * 150 + diffB * 29) >> 8;
      if (absLumDiff >= threshold) {
        const boostR = Math.max(-maxBoost, Math.min(maxBoost, (diffR * amountFP) >> 8));
        const boostG = Math.max(-maxBoost, Math.min(maxBoost, (diffG * amountFP) >> 8));
        const boostB = Math.max(-maxBoost, Math.min(maxBoost, (diffB * amountFP) >> 8));

        pixels[p] = origR + boostR;
        pixels[p + 1] = origG + boostG;
        pixels[p + 2] = origB + boostB;
      }
    }
  }

  return pixels;
}
