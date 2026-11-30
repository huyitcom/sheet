import { PhotoItem, SheetConfig, getAutoRotationForPhoto } from './sheetLayout';

const PREVIEW_MAX_DIM = 1200; // Crisp on Retina displays while keeping RAM footprint tiny (~95KB/photo)
const THUMB_MAX_DIM = 160; // Tiny thumbnail for sidebar queue items

function renderScaledBlobUrl(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  maxDim: number,
  quality: number
): Promise<string> {
  return new Promise((resolve) => {
    const scale = Math.min(1, maxDim / Math.max(1, srcW, srcH));
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      resolve('');
      return;
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, targetW, targetH);

    canvas.toBlob(
      (blob) => {
        // Release canvas backing store immediately
        canvas.width = 1;
        canvas.height = 1;
        if (blob) {
          resolve(URL.createObjectURL(blob));
        } else {
          resolve('');
        }
      },
      'image/jpeg',
      quality
    );
  });
}

/**
 * Generates a 3-tier PhotoItem from a raw File:
 * 1. originalFile / url: Full-resolution camera image kept strictly for 300 DPI print export
 * 2. previewUrl: Lightweight 1200px screen proxy (~95KB) so switching sheets with 100+ photos is instant (<5ms)
 * 3. thumbUrl: Tiny 160px thumbnail (~6KB) for the left sidebar queue
 */
export async function createPhotoItemFromFile(
  file: File,
  index: number,
  config: SheetConfig
): Promise<PhotoItem> {
  const originalUrl = URL.createObjectURL(file);
  const uniqueId = `upload-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`;

  // Fast path: createImageBitmap decodes off the main UI thread in modern browsers
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      const natW = bitmap.width || 1600;
      const natH = bitmap.height || 1200;

      const [previewUrl, thumbUrl] = await Promise.all([
        renderScaledBlobUrl(bitmap, natW, natH, PREVIEW_MAX_DIM, 0.9),
        renderScaledBlobUrl(bitmap, natW, natH, THUMB_MAX_DIM, 0.78),
      ]);

      // Critical: immediately free the 20-45MP decoded RGBA texture from RAM/VRAM!
      bitmap.close();

      const rot = getAutoRotationForPhoto(
        natW,
        natH,
        config.cellWidthPx,
        config.cellHeightPx,
        config.autoRotatePortrait
      );

      return {
        id: uniqueId,
        name: file.name,
        url: originalUrl,
        previewUrl: previewUrl || originalUrl,
        thumbUrl: thumbUrl || previewUrl || originalUrl,
        originalFile: file,
        naturalWidth: natW,
        naturalHeight: natH,
        zoom: 1,
        panX: 0,
        panY: 0,
        rotationDeg: rot,
        flipX: false,
        isAutoRotated: rot !== 0,
      };
    } catch {
      // Fallback to HTMLImageElement below if createImageBitmap fails on exotic formats
    }
  }

  // Fallback path via HTMLImageElement
  return new Promise<PhotoItem>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = async () => {
      const natW = img.naturalWidth || 1600;
      const natH = img.naturalHeight || 1200;
      const [previewUrl, thumbUrl] = await Promise.all([
        renderScaledBlobUrl(img, natW, natH, PREVIEW_MAX_DIM, 0.82),
        renderScaledBlobUrl(img, natW, natH, THUMB_MAX_DIM, 0.72),
      ]);
      const rot = getAutoRotationForPhoto(
        natW,
        natH,
        config.cellWidthPx,
        config.cellHeightPx,
        config.autoRotatePortrait
      );
      resolve({
        id: uniqueId,
        name: file.name,
        url: originalUrl,
        previewUrl: previewUrl || originalUrl,
        thumbUrl: thumbUrl || previewUrl || originalUrl,
        originalFile: file,
        naturalWidth: natW,
        naturalHeight: natH,
        zoom: 1,
        panX: 0,
        panY: 0,
        rotationDeg: rot,
        flipX: false,
        isAutoRotated: rot !== 0,
      });
    };
    img.onerror = () => {
      resolve({
        id: uniqueId,
        name: file.name,
        url: originalUrl,
        previewUrl: originalUrl,
        thumbUrl: originalUrl,
        originalFile: file,
        naturalWidth: 1600,
        naturalHeight: 1200,
        zoom: 1,
        panX: 0,
        panY: 0,
        rotationDeg: 0,
        flipX: false,
        isAutoRotated: false,
      });
    };
    img.src = originalUrl;
  });
}

const IMAGE_FILE_EXT_RE = /\.(jpe?g|png|webp|gif|bmp|avif|tif|tiff)$/i;

export function isImageFile(file: File): boolean {
  return file.type.startsWith('image/') || IMAGE_FILE_EXT_RE.test(file.name);
}

/**
 * Processes a large FileList (e.g., 27 to 200+ high-res photos) in non-blocking micro-batches
 * of 4 photos at a time, yielding back to the browser UI thread between chunks so the app
 * never freezes during import.
 */
export async function processFilesInMicroBatches(params: {
  fileList: FileList | File[];
  config: SheetConfig;
  batchSize?: number;
  onProgress?: (processedCount: number, totalCount: number) => void;
}): Promise<PhotoItem[]> {
  const { fileList, config, batchSize = 4, onProgress } = params;
  const files = Array.from(fileList).filter(isImageFile);
  if (files.length === 0) return [];

  const results: PhotoItem[] = [];
  const total = files.length;

  for (let i = 0; i < total; i += batchSize) {
    const slice = files.slice(i, i + batchSize);
    const chunkItems = await Promise.all(
      slice.map((file, idx) => createPhotoItemFromFile(file, i + idx, config))
    );
    results.push(...chunkItems);
    onProgress?.(results.length, total);

    // Yield to browser UI thread so progress bar & interactions remain smooth at 60fps
    if (i + batchSize < total) {
      await new Promise((r) => setTimeout(r, 12));
    }
  }

  return results;
}

/**
 * Releases Blob ObjectURLs when a photo is removed or cleared to prevent memory leaks.
 */
export function revokePhotoItemUrls(photo: PhotoItem | null | undefined): void {
  if (!photo) return;
  const urls = new Set([photo.url, photo.previewUrl, photo.thumbUrl]);
  for (const u of urls) {
    if (u && u.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(u);
      } catch {
        // Ignore
      }
    }
  }
}
