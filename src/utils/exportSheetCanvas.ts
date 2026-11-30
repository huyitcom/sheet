import {
  PhotoItem,
  SheetConfig,
  SheetPage,
  applyUnsharpMaskRgba,
  computeCoverTransform,
  computeProgressiveDownscaleSteps,
  computeSheetGeometry,
  formatLabSideString,
  injectJpegDpiHeader,
} from './sheetLayout';
import {
  applyPhotoAdjustmentsRgba,
  hasPhotoAdjustments,
} from './photoAdjustments';

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'sync';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

async function decodeFullResPhotoSource(photo: PhotoItem): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  close?: () => void;
}> {
  if (photo.originalFile && typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(photo.originalFile, {
        premultiplyAlpha: 'none',
        colorSpaceConversion: 'default',
      });
      return {
        source: bitmap,
        width: bitmap.width || photo.naturalWidth,
        height: bitmap.height || photo.naturalHeight,
        close: () => bitmap.close(),
      };
    } catch {
      // Fallback to HTMLImageElement below
    }
  }

  const img = await loadImage(photo.url);
  return {
    source: img,
    width: img.naturalWidth || photo.naturalWidth,
    height: img.naturalHeight || photo.naturalHeight,
  };
}

/**
 * Multi-step progressive downsampler: steps a high-resolution camera image down in ~0.62x
 * upright stages before final placement so fine details (hair, eyes, embroidery, text)
 * never suffer single-pass bilinear box-filter softness.
 */
function downsampleUprightProgressive(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): HTMLCanvasElement | CanvasImageSource {
  const targetW = Math.max(1, Math.round(dstW));
  const targetH = Math.max(1, Math.round(dstH));

  if (srcW === targetW && srcH === targetH) {
    return source;
  }

  const steps = computeProgressiveDownscaleSteps(srcW, srcH, targetW, targetH);
  let currentSource: CanvasImageSource = source;
  let currentW = srcW;
  let currentH = srcH;
  let prevCanvas: HTMLCanvasElement | null = null;

  for (const step of steps) {
    const stepCanvas = document.createElement('canvas');
    stepCanvas.width = step.width;
    stepCanvas.height = step.height;
    const stepCtx = stepCanvas.getContext('2d');
    if (!stepCtx) break;

    stepCtx.imageSmoothingEnabled = true;
    stepCtx.imageSmoothingQuality = 'high';
    stepCtx.drawImage(
      currentSource,
      0,
      0,
      currentW,
      currentH,
      0,
      0,
      step.width,
      step.height
    );

    if (prevCanvas) {
      prevCanvas.width = 1;
      prevCanvas.height = 1;
    }

    currentSource = stepCanvas;
    currentW = step.width;
    currentH = step.height;
    prevCanvas = stepCanvas;
  }

  return currentSource;
}

function getSharpenAmount(mode: SheetConfig['exportSharpenMode']): {
  amount: number;
  threshold: number;
} {
  switch (mode) {
    case 'off':
      return { amount: 0, threshold: 2 };
    case 'high':
      return { amount: 0.76, threshold: 1 };
    case 'standard':
    default:
      return { amount: 0.48, threshold: 2 };
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Không thể xuất dữ liệu ảnh từ Canvas'));
        }
      },
      format,
      quality
    );
  });
}

export async function renderSheetToDataUrl(params: {
  page: SheetPage;
  config: SheetConfig;
  totalPhotosCount: number;
  scaleFactor?: number; // Default 1.0 = full 100% native 300 DPI (6675 x 4624 px, 56.52 x 39.15 cm, 88.3M)
  format?: 'image/jpeg' | 'image/png';
  quality?: number; // Default 1.0 = JPEG 100% 4:4:4 full chroma (zero red-channel subsampling blur)
}): Promise<{
  downloadUrl: string;
  width: number;
  height: number;
  dpi: number;
  widthCm: number;
  heightCm: number;
}> {
  const {
    page,
    config,
    totalPhotosCount,
    scaleFactor = 1.0,
    format = 'image/jpeg',
    quality = 1.0,
  } = params;

  const geom = computeSheetGeometry(config);
  const outW = Math.round(geom.totalWidthPx * scaleFactor);
  const outH = Math.round(geom.totalHeightPx * scaleFactor);

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;

  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    throw new Error('Không thể khởi tạo bộ vẽ Canvas 2D');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Scale coordinate space so we draw using native 300 DPI pixel coordinates (6675 x 4624)
  ctx.save();
  ctx.scale(scaleFactor, scaleFactor);

  // 1. Pure white Lab paper background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, geom.totalWidthPx, geom.totalHeightPx);

  const { amount: sharpenAmount, threshold: sharpenThreshold } = getSharpenAmount(
    config.exportSharpenMode
  );

  // 2. Render each photo slot via progressive upright downsampling + integer-aligned cell buffer + Unsharp Mask
  for (const slotItem of page.slots) {
    const { geometry: slot, photo, globalNumber } = slotItem;

    if (photo) {
      let decoded: Awaited<ReturnType<typeof decodeFullResPhotoSource>> | null = null;
      try {
        decoded = await decodeFullResPhotoSource(photo);
        const transform = computeCoverTransform({
          imgW: decoded.width,
          imgH: decoded.height,
          frameW: slot.width,
          frameH: slot.height,
          rotationDeg: photo.rotationDeg,
          zoom: photo.zoom,
          panX: photo.panX,
          panY: photo.panY,
          clampToCover: config.clampToCover,
          dpi: config.dpi,
        });

        const targetRawW = Math.max(1, Math.round(transform.rawScaledW));
        const targetRawH = Math.max(1, Math.round(transform.rawScaledH));

        // Step 2a: Progressive upright downsample to exact integer targetRawW x targetRawH
        const resampledSource = downsampleUprightProgressive(
          decoded.source,
          decoded.width,
          decoded.height,
          targetRawW,
          targetRawH
        );

        // Step 2b: Composite into an integer-aligned slot buffer (slot.width x slot.height)
        // Avoiding 0.5px fractional offsets on odd-dimensioned cells (e.g. 2115 x 1535)
        const hasColorAdj = hasPhotoAdjustments(photo.adjustments);
        const needsPixelPass = hasColorAdj || sharpenAmount > 0;
        const slotCanvas = document.createElement('canvas');
        slotCanvas.width = slot.width;
        slotCanvas.height = slot.height;
        const slotCtx = slotCanvas.getContext('2d', { willReadFrequently: needsPixelPass });

        if (slotCtx) {
          slotCtx.imageSmoothingEnabled = true;
          slotCtx.imageSmoothingQuality = 'high';
          slotCtx.fillStyle = '#FFFFFF';
          slotCtx.fillRect(0, 0, slot.width, slot.height);

          const normRot = ((photo.rotationDeg % 360) + 360) % 360;
          const isQuarterTurn = normRot === 90 || normRot === 270;
          const drawnW = isQuarterTurn ? targetRawH : targetRawW;
          const drawnH = isQuarterTurn ? targetRawW : targetRawH;

          // Compute exact integer top-left position of the rotated bounding box inside the cell
          const boxLeft = Math.round((slot.width - drawnW) / 2 + transform.offsetX);
          const boxTop = Math.round((slot.height - drawnH) / 2 + transform.offsetY);

          slotCtx.save();
          // Translate to the rotated bounding box origin using exact integer coordinates
          slotCtx.translate(boxLeft, boxTop);
          if (normRot === 90) {
            slotCtx.translate(drawnW, 0);
            slotCtx.rotate(Math.PI / 2);
          } else if (normRot === 180) {
            slotCtx.translate(drawnW, drawnH);
            slotCtx.rotate(Math.PI);
          } else if (normRot === 270) {
            slotCtx.translate(0, drawnH);
            slotCtx.rotate(-Math.PI / 2);
          } else if (normRot !== 0) {
            slotCtx.translate(drawnW / 2, drawnH / 2);
            slotCtx.rotate((photo.rotationDeg * Math.PI) / 180);
            slotCtx.translate(-targetRawW / 2, -targetRawH / 2);
          }

          if (photo.flipX) {
            slotCtx.translate(targetRawW, 0);
            slotCtx.scale(-1, 1);
          }

          slotCtx.drawImage(resampledSource, 0, 0, targetRawW, targetRawH);
          slotCtx.restore();

          // Release intermediate resampled canvas if one was allocated
          if (resampledSource instanceof HTMLCanvasElement) {
            resampledSource.width = 1;
            resampledSource.height = 1;
          }

          // Step 2c: Apply basic sRGB light/color adjustments + 300 DPI Lab Print Unsharp Mask
          if (needsPixelPass) {
            const imgData = slotCtx.getImageData(0, 0, slot.width, slot.height);
            if (hasColorAdj) {
              applyPhotoAdjustmentsRgba(imgData.data, photo.adjustments);
            }
            if (sharpenAmount > 0) {
              applyUnsharpMaskRgba(
                imgData.data,
                slot.width,
                slot.height,
                sharpenAmount,
                sharpenThreshold
              );
            }
            slotCtx.putImageData(imgData, 0, 0);
          }

          // Blit adjusted & sharpened cell buffer onto main sheet at exact integer (slot.x, slot.y)
          ctx.drawImage(slotCanvas, slot.x, slot.y);
          slotCanvas.width = 1;
          slotCanvas.height = 1;
        }
      } catch {
        ctx.save();
        ctx.fillStyle = '#F1F5F9';
        ctx.fillRect(slot.x, slot.y, slot.width, slot.height);
        ctx.restore();
      } finally {
        decoded?.close?.();
      }
    } else {
      // Empty slot stays clean white on exported print sheet
      ctx.save();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(slot.x, slot.y, slot.width, slot.height);
      ctx.restore();
    }

    // 3. Draw red continuous sequence number (1..N across sheets) in vertical gutter
    if (config.showSlotNumbers) {
      const gutterWidth = Math.max(config.colGutterPx, 50);
      const numFontSize =
        globalNumber >= 100
          ? Math.min(34, Math.round(gutterWidth * 0.45))
          : globalNumber >= 10
          ? Math.min(46, Math.round(gutterWidth * 0.58))
          : Math.min(54, Math.round(gutterWidth * 0.68));
      const centerX = slot.x + slot.width + gutterWidth / 2;
      ctx.save();
      ctx.fillStyle = '#DC2626';
      ctx.font = `600 ${numFontSize}px "Plus Jakarta Sans", Arial, sans-serif`;
      ctx.textBaseline = 'bottom';
      ctx.textAlign = 'center';
      ctx.fillText(String(globalNumber), centerX, slot.labelY);
      ctx.restore();
    }
  }

  // 4. Draw vertical red Lab imprint strip along the right edge (rotated -90 deg bottom-to-top)
  if (config.showLabSideStrip) {
    const labText = formatLabSideString(
      config,
      page.sheetNumber,
      page.totalSheets,
      totalPhotosCount
    );
    ctx.save();
    const stripRightEdgeX = geom.totalWidthPx - 22;
    const stripBottomEdgeY = geom.totalHeightPx - 14;
    ctx.translate(stripRightEdgeX, stripBottomEdgeY);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#DC2626';
    ctx.font = '500 54px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textBaseline = 'bottom';
    ctx.textAlign = 'left';
    ctx.fillText(labText, 0, 0);
    ctx.restore();
  }

  ctx.restore();

  const rawBlob = await canvasToBlob(canvas, format, quality);
  // Immediately release 6675x4624 (~123MB) canvas backing store so multi-sheet batch export stays lightweight
  canvas.width = 1;
  canvas.height = 1;

  if (format === 'image/jpeg') {
    const rawBuffer = await rawBlob.arrayBuffer();
    const rawBytes = new Uint8Array(rawBuffer);
    const stampedBytes = injectJpegDpiHeader(rawBytes, config.dpi);
    const stampedBlob = new Blob([stampedBytes as unknown as BlobPart], {
      type: 'image/jpeg',
    });
    const downloadUrl = URL.createObjectURL(stampedBlob);
    return {
      downloadUrl,
      width: outW,
      height: outH,
      dpi: config.dpi,
      widthCm: geom.totalWidthCm,
      heightCm: geom.totalHeightCm,
    };
  }

  const downloadUrl = URL.createObjectURL(rawBlob);
  return {
    downloadUrl,
    width: outW,
    height: outH,
    dpi: config.dpi,
    widthCm: geom.totalWidthCm,
    heightCm: geom.totalHeightCm,
  };
}
