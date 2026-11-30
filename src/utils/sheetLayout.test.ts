import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SHEET_CONFIG,
  computeSheetGeometry,
  computeCoverTransform,
  getAutoRotationForPhoto,
  paginatePhotosIntoSheets,
  formatLabSideString,
  appendPhotosToSheets,
  replaceOrInsertPhotosAtSlot,
  swapPhotoSlots,
  injectJpegDpiHeader,
  PhotoItem,
} from './sheetLayout';

function makePhoto(id: string): PhotoItem {
  return {
    id,
    name: `${id}.jpg`,
    url: `/assets/demo/photo_1.jpg`,
    naturalWidth: 1200,
    naturalHeight: 870,
    zoom: 1,
    panX: 0,
    panY: 0,
    rotationDeg: 0,
    flipX: false,
    isAutoRotated: false,
  };
}

test('sheet geometry matches 6675x4624 lab reference sheet with 9 ordered slots', () => {
  assert.equal(DEFAULT_SHEET_CONFIG.clampToCover, true);
  const geom = computeSheetGeometry(DEFAULT_SHEET_CONFIG);
  assert.equal(geom.totalWidthPx, 6675);
  assert.equal(geom.totalHeightPx, 4624);
  assert.equal(geom.slots.length, 9);

  // Slot 1 is bottom-left (col 0, row 2)
  const slot1 = geom.slots[0];
  assert.equal(slot1.slotNumber, 1);
  assert.equal(slot1.col, 0);
  assert.equal(slot1.row, 2);
  assert.equal(slot1.x, 0);
  assert.equal(slot1.y, 3088);

  // Slot 3 is top-left (col 0, row 0)
  const slot3 = geom.slots[2];
  assert.equal(slot3.slotNumber, 3);
  assert.equal(slot3.col, 0);
  assert.equal(slot3.row, 0);
  assert.equal(slot3.x, 0);
  assert.equal(slot3.y, 6);

  // Slot 9 is top-right (col 2, row 0)
  const slot9 = geom.slots[8];
  assert.equal(slot9.slotNumber, 9);
  assert.equal(slot9.col, 2);
  assert.equal(slot9.row, 0);
  assert.equal(slot9.x, 4390);
});

test('wide image (dài quá) auto-fits height and crops left/right sides equally', () => {
  // Frame is 1800 x 1300 (aspect 1.3846). Wide 16:9 image is 1600 x 900 (aspect 1.7778)
  const res = computeCoverTransform({
    imgW: 1600,
    imgH: 900,
    frameW: 1800,
    frameH: 1300,
    zoom: 1,
    panX: 0,
    panY: 0,
  });

  assert.equal(res.cropMode, 'crop-horizontal');
  assert.ok(Math.abs(res.drawnH - 1300) < 0.01, 'Height should exactly match frameH');
  assert.ok(res.drawnW > 1800, 'Drawn width should exceed frameW');
  assert.equal(res.croppedTopMm, 0);
  assert.equal(res.croppedBottomMm, 0);
  assert.ok(res.croppedLeftMm > 0);
  assert.equal(res.croppedLeftMm, res.croppedRightMm, 'Left and right crops must be equal when centered');
  assert.equal(res.hasWhiteGap, false);
});

test('tall image (cao quá) auto-fits width and crops top/bottom sides equally', () => {
  // Frame is 1800 x 1300 (aspect 1.3846). Slightly taller 4:3 image is 1600 x 1250 (aspect 1.28)
  const res = computeCoverTransform({
    imgW: 1600,
    imgH: 1250,
    frameW: 1800,
    frameH: 1300,
    zoom: 1,
    panX: 0,
    panY: 0,
  });

  assert.equal(res.cropMode, 'crop-vertical');
  assert.ok(Math.abs(res.drawnW - 1800) < 0.01, 'Width should exactly match frameW');
  assert.ok(res.drawnH > 1300, 'Drawn height should exceed frameH');
  assert.equal(res.croppedLeftMm, 0);
  assert.equal(res.croppedRightMm, 0);
  assert.ok(res.croppedTopMm > 0);
  assert.equal(res.croppedTopMm, res.croppedBottomMm, 'Top and bottom crops must be equal when centered');
  assert.equal(res.hasWhiteGap, false);
});

test('portrait image auto-rotates -90 degrees and cover-fits the landscape 13x18 frame', () => {
  const rot = getAutoRotationForPhoto(1000, 1500, 2115, 1535, true);
  assert.equal(rot, -90);

  const res = computeCoverTransform({
    imgW: 1000,
    imgH: 1500,
    frameW: 2115,
    frameH: 1535,
    rotationDeg: rot,
  });

  // After -90 deg rotation, effective dimensions are 1500 x 1000 (aspect 1.5 > 1.3778)
  assert.equal(res.effectiveImgW, 1500);
  assert.equal(res.effectiveImgH, 1000);
  assert.equal(res.cropMode, 'crop-horizontal');
  assert.equal(res.hasWhiteGap, false);
});

test('pan and zoom shift crop offsets properly', () => {
  const res = computeCoverTransform({
    imgW: 2115,
    imgH: 1535,
    frameW: 2115,
    frameH: 1535,
    zoom: 1.5,
    panX: 0.1,
    panY: -0.1,
  });

  assert.equal(res.offsetX, 211.5);
  assert.equal(res.offsetY, -153.5);
  assert.equal(res.hasWhiteGap, false);
});

test('paginatePhotosIntoSheets and appendPhotosToSheets create a new sheet for every 9 photos', () => {
  const initial9 = Array.from({ length: 9 }, (_, i) => makePhoto(`p-${i + 1}`));
  const more11 = Array.from({ length: 11 }, (_, i) => makePhoto(`extra-${i + 1}`));

  const appended = appendPhotosToSheets(initial9, more11, 9);
  // 9 + 11 = 20 photos -> ceil(20 / 9) = 3 sheets (27 slots total)
  assert.equal(appended.totalSheets, 3);
  assert.equal(appended.slots.length, 27);
  assert.equal(appended.firstInsertedGlobalIndex, 9);

  const sheets = paginatePhotosIntoSheets(appended.slots, DEFAULT_SHEET_CONFIG);
  assert.equal(sheets.length, 3);
  assert.equal(sheets[0].slots.filter((s) => s.photo !== null).length, 9);
  assert.equal(sheets[1].slots.filter((s) => s.photo !== null).length, 9);
  assert.equal(sheets[2].slots.filter((s) => s.photo !== null).length, 2);

  const label = formatLabSideString(DEFAULT_SHEET_CONFIG, 1, sheets.length, 20);
  assert.ok(label.includes('sheet 1/3 (20 pcs)'));
});

test('replaceOrInsertPhotosAtSlot and swapPhotoSlots allow direct drag-and-drop into any frame', () => {
  const initial = Array.from({ length: 9 }, (_, i) => makePhoto(`p-${i + 1}`));

  // Drag-and-drop a replacement photo directly into frame #5 (index 4)
  const replacement = makePhoto('replaced-slot-5');
  const afterReplace = replaceOrInsertPhotosAtSlot(initial, 4, [replacement], 9);
  assert.equal(afterReplace[4]?.id, 'replaced-slot-5');
  assert.equal(afterReplace[0]?.id, 'p-1');

  // Drag photo from frame #1 (index 0) and drop onto frame #5 (index 4) to swap them
  const afterSwap = swapPhotoSlots(afterReplace, 0, 4, 9);
  assert.equal(afterSwap[0]?.id, 'replaced-slot-5');
  assert.equal(afterSwap[4]?.id, 'p-1');
});

test('injectJpegDpiHeader embeds 300 Pixels/Inch into JFIF APP0, EXIF APP1, and Photoshop APP13 8BIM 0x03ED', () => {
  // Simulate a 72 DPI canvas JPEG header (SOI + 18-byte APP0 with 72 DPI + fake image body)
  const raw72DpiJpeg = new Uint8Array([
    0xff, 0xd8,
    0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00,
    0xff, 0xdb, 0x00, 0x04, 0x00, 0x01,
    0xff, 0xd9,
  ]);

  const stamped = injectJpegDpiHeader(raw72DpiJpeg, 300);

  // Check SOI
  assert.equal(stamped[0], 0xff);
  assert.equal(stamped[1], 0xd8);

  // Check JFIF APP0 has units = 1 (Pixels/Inch) and Xdensity = Ydensity = 300 (0x012C)
  assert.equal(stamped[2], 0xff);
  assert.equal(stamped[3], 0xe0);
  assert.equal(stamped[13], 1);
  assert.equal((stamped[14] << 8) | stamped[15], 300);
  assert.equal((stamped[16] << 8) | stamped[17], 300);

  // Check EXIF APP1 starts at byte 20 (2 + 18)
  assert.equal(stamped[20], 0xff);
  assert.equal(stamped[21], 0xe1);

  // Check Photoshop APP13 (8BIM 0x03ED) starts at byte 96 (20 + 76)
  assert.equal(stamped[96], 0xff);
  assert.equal(stamped[97], 0xed);
  // Check 8BIM 0x03ED hRes = 300 (0x012C) at offset 96 + 4 + 14 + 12 = 126
  assert.equal((stamped[126] << 8) | stamped[127], 300);
  assert.equal((stamped[134] << 8) | stamped[135], 300);
});

test('120+ photo batch paginates into 14 sheets and preserves 3-tier proxy URLs', () => {
  const batch120: PhotoItem[] = Array.from({ length: 120 }, (_, i) => ({
    ...makePhoto(`batch-${i + 1}`),
    previewUrl: `blob:preview-${i + 1}`,
    thumbUrl: `blob:thumb-${i + 1}`,
  }));

  const appended = appendPhotosToSheets([], batch120, 9);
  // 120 / 9 = 13.33 -> 14 sheets (126 slots)
  assert.equal(appended.totalSheets, 14);
  assert.equal(appended.slots.length, 126);

  const sheets = paginatePhotosIntoSheets(appended.slots, DEFAULT_SHEET_CONFIG);
  assert.equal(sheets.length, 14);
  assert.equal(sheets[13].slots.filter((s) => s.photo !== null).length, 3);
  assert.equal(sheets[12].slots[0].photo?.previewUrl, 'blob:preview-109');
  assert.equal(sheets[12].slots[0].photo?.thumbUrl, 'blob:thumb-109');

  // Verify continuous sequence numbering across sheets: Sheet 1 (1..9), Sheet 2 (10..18), Sheet 14 (118..126)
  assert.deepEqual(
    sheets[0].slots.map((s) => s.globalNumber),
    [1, 2, 3, 4, 5, 6, 7, 8, 9]
  );
  assert.deepEqual(
    sheets[1].slots.map((s) => s.globalNumber),
    [10, 11, 12, 13, 14, 15, 16, 17, 18]
  );
  assert.deepEqual(
    sheets[13].slots.map((s) => s.globalNumber),
    [118, 119, 120, 121, 122, 123, 124, 125, 126]
  );
});

test('all 5 photo size presets (6x9, 9x12, 10x15, 13x18, 15x21 cm) strictly fit within 60cm max printer width', async () => {
  const {
    PHOTO_SIZE_PRESETS,
    MAX_PRINTER_WIDTH_CM,
    applyPhotoSizePreset,
    enforceMaxSheetWidth,
    getMaxColsForPrinterWidth,
    reflowSlotsForSheetSize,
  } = await import('./sheetLayout');

  assert.equal(MAX_PRINTER_WIDTH_CM, 60);
  assert.deepEqual(
    PHOTO_SIZE_PRESETS.map((p) => p.id),
    ['6x9', '9x12', '10x15', '13x18', '15x21']
  );

  for (const preset of PHOTO_SIZE_PRESETS) {
    const cfg = applyPhotoSizePreset(DEFAULT_SHEET_CONFIG, preset.id);
    const geom = computeSheetGeometry(cfg);
    assert.ok(
      geom.totalWidthCm <= MAX_PRINTER_WIDTH_CM,
      `Preset ${preset.id} width ${geom.totalWidthCm}cm must be <= ${MAX_PRINTER_WIDTH_CM}cm`
    );
    assert.equal(geom.slots.length, preset.defaultCols * preset.defaultRows);
  }

  // Attempting to set 3 columns for 15x21cm (~65cm wide) must clamp strictly to 2 columns (<= 60cm)
  const cfg15x21 = applyPhotoSizePreset(DEFAULT_SHEET_CONFIG, '15x21');
  assert.equal(getMaxColsForPrinterWidth(cfg15x21, 60), 2);
  const clamped = enforceMaxSheetWidth({ ...cfg15x21, cols: 4 }, 60);
  assert.equal(clamped.cols, 2);
  assert.ok(computeSheetGeometry(clamped).totalWidthCm <= 60);

  // Reflowing 14 photos from 13x18 (9/sheet) -> 15x21 (6/sheet) -> 6x9 (36/sheet) preserves every photo
  const photos14 = Array.from({ length: 14 }, (_, i) => makePhoto(`reflow-${i + 1}`));
  const as6PerSheet = reflowSlotsForSheetSize(photos14, 6, 1);
  assert.equal(as6PerSheet.length, 18); // 3 sheets of 6
  assert.equal(as6PerSheet.filter((p) => p !== null).length, 14);

  const as36PerSheet = reflowSlotsForSheetSize(as6PerSheet, 36, 1);
  assert.equal(as36PerSheet.length, 36); // 1 sheet of 36
  assert.equal(as36PerSheet.filter((p) => p !== null).length, 14);
  assert.equal(as36PerSheet[0]?.id, 'reflow-1');
  assert.equal(as36PerSheet[13]?.id, 'reflow-14');
});

test('progressive downscale steps and 300 DPI Unsharp Mask enhance edge sharpness without adding noise to flat regions', async () => {
  const {
    computeProgressiveDownscaleSteps,
    applyUnsharpMaskRgba,
  } = await import('./sheetLayout');

  // 6000x4000 camera original downscaled to 1063x709 (6x9cm @ 300 DPI) uses multi-step progressive halving
  const steps = computeProgressiveDownscaleSteps(6000, 4000, 1063, 709);
  assert.ok(steps.length >= 3, 'Should take multiple progressive steps from 6000px to 1063px');
  assert.deepEqual(steps[steps.length - 1], { width: 1063, height: 709 });

  // Create a 5x5 RGBA buffer with a vertical edge at x = 2 (left side = 80, right side = 180)
  const width = 5;
  const height = 5;
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const val = x < 2 ? 80 : 180;
      pixels[idx] = val;
      pixels[idx + 1] = val;
      pixels[idx + 2] = val;
      pixels[idx + 3] = 255;
    }
  }

  applyUnsharpMaskRgba(pixels, width, height, 0.5, 2);

  // At row y=2, x=1 (dark side of edge) should become darker (< 80) and x=2 (bright side of edge) should become brighter (> 180), boosting acutance
  const darkEdgeIdx = (2 * width + 1) * 4;
  const brightEdgeIdx = (2 * width + 2) * 4;
  const flatRightIdx = (2 * width + 3) * 4;
  assert.ok(pixels[darkEdgeIdx] < 80, 'Dark side of edge should sharpen darker');
  assert.ok(pixels[brightEdgeIdx] > 180, 'Bright side of edge should sharpen brighter');
  assert.equal(pixels[flatRightIdx], 180, 'Flat region away from edge must stay untouched');
});

test('basic photo adjustments (brightness, contrast, temperature, saturation) compute exact sRGB matrix and RGBA pixel transforms', async () => {
  const {
    DEFAULT_PHOTO_ADJUSTMENTS,
    applyPhotoAdjustmentsRgba,
    computePhotoColorMatrix,
    formatColorMatrixSvgValues,
    hasPhotoAdjustments,
  } = await import('./photoAdjustments');

  // 1. Default adjustments are an exact identity no-op
  assert.equal(hasPhotoAdjustments(DEFAULT_PHOTO_ADJUSTMENTS), false);
  const idMatrix = computePhotoColorMatrix(DEFAULT_PHOTO_ADJUSTMENTS);
  assert.equal(idMatrix.length, 20);
  assert.equal(idMatrix[0], 1);
  assert.equal(idMatrix[6], 1);
  assert.equal(idMatrix[12], 1);
  assert.equal(idMatrix[4], 0);
  assert.equal(formatColorMatrixSvgValues(DEFAULT_PHOTO_ADJUSTMENTS).split(' ').length, 20);

  // 2. Brightness shifts mid-gray up/down smoothly
  const brightPx = new Uint8ClampedArray([128, 128, 128, 255]);
  applyPhotoAdjustmentsRgba(brightPx, { brightness: 30, contrast: 0, temperature: 0, saturation: 0 });
  assert.ok(brightPx[0] > 150 && brightPx[1] > 150 && brightPx[2] > 150, 'Positive brightness should lighten mid-gray');

  const darkPx = new Uint8ClampedArray([128, 128, 128, 255]);
  applyPhotoAdjustmentsRgba(darkPx, { brightness: -30, contrast: 0, temperature: 0, saturation: 0 });
  assert.ok(darkPx[0] < 105 && darkPx[1] < 105 && darkPx[2] < 105, 'Negative brightness should darken mid-gray');

  // 3. Temperature shifts neutral gray warm (+ -> R > B) and cool (- -> B > R)
  const warmPx = new Uint8ClampedArray([128, 128, 128, 255]);
  applyPhotoAdjustmentsRgba(warmPx, { brightness: 0, contrast: 0, temperature: 40, saturation: 0 });
  assert.ok(warmPx[0] > 128 && warmPx[2] < 128 && warmPx[0] > warmPx[2], 'Warm temperature should boost Red and reduce Blue');

  const coolPx = new Uint8ClampedArray([128, 128, 128, 255]);
  applyPhotoAdjustmentsRgba(coolPx, { brightness: 0, contrast: 0, temperature: -40, saturation: 0 });
  assert.ok(coolPx[2] > 128 && coolPx[0] < 128 && coolPx[2] > coolPx[0], 'Cool temperature should boost Blue and reduce Red');

  // 4. Contrast expands distance from mid-gray
  const contrastPx = new Uint8ClampedArray([80, 80, 80, 255, 180, 180, 180, 255]);
  applyPhotoAdjustmentsRgba(contrastPx, { brightness: 0, contrast: 40, temperature: 0, saturation: 0 });
  assert.ok(contrastPx[0] < 80, 'Positive contrast should darken shadows');
  assert.ok(contrastPx[4] > 180, 'Positive contrast should brighten highlights');

  // 5. Saturation modulates color separation
  const desatPx = new Uint8ClampedArray([220, 60, 60, 255]);
  applyPhotoAdjustmentsRgba(desatPx, { brightness: 0, contrast: 0, temperature: 0, saturation: -50 });
  assert.ok(desatPx[0] - desatPx[1] < 160, 'Negative saturation should move vivid red closer to gray');
  assert.equal(desatPx[3], 255, 'Alpha channel must remain preserved');
});

test('runOrderedStreamingPool emits each finished thumbnail progressively in order before batch completes and handles cancellation', async () => {
  const { runOrderedStreamingPool } = await import('./imageProxy');

  // 1. Progressive streaming + order preservation even when later items finish faster
  const delaysMs = [15, 35, 5, 25, 10];
  let activeWorkers = 0;
  let peakWorkers = 0;
  const emittedEvents: Array<{ value: string; index: number; finishedSoFar: number }> = [];
  let completedWorkers = 0;

  const finalResults = await runOrderedStreamingPool<number, string>({
    items: delaysMs,
    concurrency: 3,
    yieldBetweenEmitsMs: 0,
    worker: async (delay, idx) => {
      activeWorkers += 1;
      peakWorkers = Math.max(peakWorkers, activeWorkers);
      await new Promise((r) => setTimeout(r, delay));
      activeWorkers -= 1;
      completedWorkers += 1;
      return `photo-${idx + 1}`;
    },
    onItemReady: (val, idx) => {
      emittedEvents.push({ value: val, index: idx, finishedSoFar: completedWorkers });
    },
  });

  assert.ok(peakWorkers <= 3, `Concurrency must not exceed 3 (was ${peakWorkers})`);
  assert.deepEqual(finalResults, ['photo-1', 'photo-2', 'photo-3', 'photo-4', 'photo-5']);
  assert.deepEqual(
    emittedEvents.map((e) => e.value),
    ['photo-1', 'photo-2', 'photo-3', 'photo-4', 'photo-5'],
    'Emitted thumbnails must preserve exact input order'
  );
  // First photo must emit BEFORE all 5 photos have finished decoding
  assert.ok(
    emittedEvents[0].finishedSoFar < delaysMs.length,
    `First thumbnail should appear before full batch completes (emitted when ${emittedEvents[0].finishedSoFar}/${delaysMs.length} finished)`
  );

  // 2. Cancellation mid-flight stops scheduling remaining items and calls onCancelledResult for in-flight items
  let cancelled = false;
  const emittedBeforeCancel: string[] = [];
  const revokedAfterCancel: string[] = [];
  let startedCount = 0;

  await runOrderedStreamingPool<number, string>({
    items: [1, 2, 3, 4, 5, 6],
    concurrency: 2,
    yieldBetweenEmitsMs: 0,
    isCancelled: () => cancelled,
    worker: async (num) => {
      startedCount += 1;
      await new Promise((r) => setTimeout(r, num === 1 ? 5 : 25));
      return `cancel-photo-${num}`;
    },
    onItemReady: (val) => {
      emittedBeforeCancel.push(val);
      cancelled = true;
    },
    onCancelledResult: (val) => {
      revokedAfterCancel.push(val);
    },
  });

  assert.deepEqual(emittedBeforeCancel, ['cancel-photo-1']);
  assert.ok(startedCount < 6, 'Cancelled pool must stop scheduling remaining files');
  assert.ok(revokedAfterCancel.length >= 1, 'In-flight items completing after cancel must be cleaned up');
});

test('paper roll width options (50, 60, 90 cm) pack optimal columns across all 5 photo presets without exceeding roll width', async () => {
  const {
    PAPER_ROLL_WIDTH_OPTIONS,
    PHOTO_SIZE_PRESETS,
    applyPaperRollWidth,
    applyPhotoSizePreset,
  } = await import('./sheetLayout');

  assert.deepEqual(PAPER_ROLL_WIDTH_OPTIONS, [50, 60, 90]);
  assert.equal(DEFAULT_SHEET_CONFIG.maxPaperWidthCm, 60);

  // Verify every preset on every paper roll width fits strictly within the roll width
  for (const rollWidth of PAPER_ROLL_WIDTH_OPTIONS) {
    for (const preset of PHOTO_SIZE_PRESETS) {
      const cfg = applyPhotoSizePreset(
        { ...DEFAULT_SHEET_CONFIG, maxPaperWidthCm: rollWidth },
        preset.id
      );
      const geom = computeSheetGeometry(cfg);
      assert.equal(cfg.maxPaperWidthCm, rollWidth);
      assert.ok(
        geom.totalWidthCm <= rollWidth,
        `Preset ${preset.id} on ${rollWidth}cm roll produced ${geom.totalWidthCm}cm (> ${rollWidth}cm)`
      );
    }
  }

  // Switching 13x18cm between 50, 60, and 90 cm rolls adjusts columns cleanly (2, 3, 4 cols)
  const on50 = applyPaperRollWidth(DEFAULT_SHEET_CONFIG, 50);
  assert.equal(on50.cols, 2);
  assert.ok(computeSheetGeometry(on50).totalWidthCm <= 50);

  const on90 = applyPaperRollWidth(on50, 90);
  assert.equal(on90.cols, 4);
  assert.ok(computeSheetGeometry(on90).totalWidthCm > 60);
  assert.ok(computeSheetGeometry(on90).totalWidthCm <= 90);

  const backTo60 = applyPaperRollWidth(on90, 60);
  assert.equal(backTo60.cols, 3);
  assert.equal(computeSheetGeometry(backTo60).totalWidthCm, 56.52);
});



