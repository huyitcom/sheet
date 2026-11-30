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

export interface OrderedStreamingPoolOptions<TInput, TResult> {
  items: TInput[];
  concurrency?: number;
  worker: (item: TInput, index: number) => Promise<TResult>;
  isCancelled?: () => boolean;
  onProgress?: (completedCount: number, totalCount: number) => void;
  onItemReady?: (result: TResult, index: number) => void;
  onCancelledResult?: (result: TResult) => void;
  yieldBetweenEmitsMs?: number;
}

/**
 * Processes an array of inputs with bounded concurrency while streaming each completed
 * result immediately via `onItemReady` in exact input order — so UI thumbnails appear
 * one-by-one as soon as each photo finishes decoding instead of waiting for the entire batch.
 */
export async function runOrderedStreamingPool<TInput, TResult>(
  options: OrderedStreamingPoolOptions<TInput, TResult>
): Promise<TResult[]> {
  const {
    items,
    concurrency = 3,
    worker,
    isCancelled,
    onProgress,
    onItemReady,
    onCancelledResult,
    yieldBetweenEmitsMs = 0,
  } = options;

  const total = items.length;
  if (total === 0) return [];

  const maxWorkers = Math.max(1, Math.min(concurrency, total));
  const readyBuffer = new Map<number, TResult>();
  const emittedResults: TResult[] = [];
  let nextToSchedule = 0;
  let nextToEmit = 0;
  let completedCount = 0;
  let flushChain: Promise<void> = Promise.resolve();

  const enqueueFlush = () => {
    flushChain = flushChain.then(async () => {
      while (readyBuffer.has(nextToEmit)) {
        const result = readyBuffer.get(nextToEmit)!;
        readyBuffer.delete(nextToEmit);

        if (isCancelled?.()) {
          onCancelledResult?.(result);
          nextToEmit += 1;
          continue;
        }

        const currentIndex = nextToEmit;
        nextToEmit += 1;
        emittedResults.push(result);
        onItemReady?.(result, currentIndex);

        // Yield to the browser event loop so React paints each thumbnail immediately
        if (yieldBetweenEmitsMs >= 0 && nextToEmit < total) {
          await new Promise<void>((r) => setTimeout(r, yieldBetweenEmitsMs));
        }
      }
    });
  };

  const runWorker = async () => {
    while (true) {
      if (isCancelled?.()) return;
      const idx = nextToSchedule;
      if (idx >= total) return;
      nextToSchedule += 1;

      const result = await worker(items[idx], idx);

      if (isCancelled?.()) {
        onCancelledResult?.(result);
        continue;
      }

      completedCount += 1;
      onProgress?.(completedCount, total);
      readyBuffer.set(idx, result);
      enqueueFlush();
    }
  };

  await Promise.all(Array.from({ length: maxWorkers }, () => runWorker()));
  await flushChain;

  // Clean up any buffered items left behind if cancelled mid-flight
  if (readyBuffer.size > 0) {
    for (const leftover of readyBuffer.values()) {
      onCancelledResult?.(leftover);
    }
    readyBuffer.clear();
  }

  return emittedResults;
}

/**
 * Streams uploaded image files progressively: decodes with bounded concurrency (default 3)
 * and emits each PhotoItem via `onItemReady` immediately as soon as its thumbnail & preview
 * proxy are ready so thumbnails appear one by one while the rest of the batch loads.
 */
export async function processFilesProgressively(params: {
  fileList: FileList | File[];
  getConfig: () => SheetConfig;
  concurrency?: number;
  isCancelled?: () => boolean;
  onProgress?: (processedCount: number, totalCount: number) => void;
  onItemReady?: (item: PhotoItem, index: number) => void;
}): Promise<PhotoItem[]> {
  const {
    fileList,
    getConfig,
    concurrency = 3,
    isCancelled,
    onProgress,
    onItemReady,
  } = params;
  const files = Array.from(fileList).filter(isImageFile);
  if (files.length === 0) return [];

  return runOrderedStreamingPool<File, PhotoItem>({
    items: files,
    concurrency,
    worker: (file, idx) => createPhotoItemFromFile(file, idx, getConfig()),
    isCancelled,
    onProgress,
    onItemReady,
    onCancelledResult: (item) => revokePhotoItemUrls(item),
    yieldBetweenEmitsMs: 0,
  });
}

/**
 * Processes a large FileList (e.g., 27 to 200+ high-res photos) in non-blocking micro-batches
 * while streaming progress updates.
 */
export async function processFilesInMicroBatches(params: {
  fileList: FileList | File[];
  config: SheetConfig;
  batchSize?: number;
  onProgress?: (processedCount: number, totalCount: number) => void;
  onItemReady?: (item: PhotoItem, index: number) => void;
}): Promise<PhotoItem[]> {
  const { fileList, config, batchSize = 3, onProgress, onItemReady } = params;
  return processFilesProgressively({
    fileList,
    getConfig: () => config,
    concurrency: batchSize,
    onProgress,
    onItemReady,
  });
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
