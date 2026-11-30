/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Grid,
  Maximize2,
  Upload,
  Check,
  Loader2,
  Layers,
  Moon,
  Sun,
} from 'lucide-react';
import {
  DEFAULT_SHEET_CONFIG,
  PHOTO_SIZE_PRESETS,
  PaperRollWidthCm,
  PhotoAdjustments,
  PhotoItem,
  PhotoSizePresetId,
  SheetConfig,
  appendPhotosToSheets,
  applyPaperRollWidth,
  applyPhotoSizePreset,
  computeCoverTransform,
  computeSheetGeometry,
  enforceMaxSheetWidth,
  formatLabSideString,
  getAutoRotationForPhoto,
  getPhotoSizePreset,
  normalizeSlotArray,
  paginatePhotosIntoSheets,
  reflowSlotsForSheetSize,
  replaceOrInsertPhotosAtSlot,
  swapPhotoSlots,
} from './utils/sheetLayout';
import { renderSheetToDataUrl } from './utils/exportSheetCanvas';
import {
  isImageFile,
  processFilesProgressively,
  revokePhotoItemUrls,
} from './utils/imageProxy';
import { InteractivePhotoSlot } from './components/InteractivePhotoSlot';
import { PhotoBatchSidebar } from './components/PhotoBatchSidebar';
import { FrameInspectorSidebar } from './components/FrameInspectorSidebar';

export default function App() {
  const [config, setConfig] = useState<SheetConfig>(DEFAULT_SHEET_CONFIG);
  const [slots, setSlots] = useState<Array<PhotoItem | null>>(() =>
    Array.from(
      { length: DEFAULT_SHEET_CONFIG.cols * DEFAULT_SHEET_CONFIG.rows },
      () => null
    )
  );
  const [minSheetsCount, setMinSheetsCount] = useState<number>(1);
  const [activeSheetIndex, setActiveSheetIndex] = useState<number>(0);
  const [selectedSlotNumber, setSelectedSlotNumber] = useState<number>(1);
  const [inspectorTab, setInspectorTab] = useState<'frame' | 'lab'>('frame');
  const [showGridGuides, setShowGridGuides] = useState<boolean>(false);
  const [viewportZoomMultiplier, setViewportZoomMultiplier] = useState<number>(1);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('huydat-prosheet-theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode);
    try {
      window.localStorage.setItem('huydat-prosheet-theme', isDarkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [isDarkMode]);

  // Prevent browser from opening dropped image files in a new tab if dropped outside a specific dropzone
  useEffect(() => {
    const preventFileNav = (e: DragEvent) => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
        e.preventDefault();
      }
    };
    window.addEventListener('dragover', preventFileNav);
    window.addEventListener('drop', preventFileNav);
    return () => {
      window.removeEventListener('dragover', preventFileNav);
      window.removeEventListener('drop', preventFileNav);
    };
  }, []);

  const canvasViewportRef = useRef<HTMLDivElement>(null);
  const quickUploadInputRef = useRef<HTMLInputElement>(null);
  const configRef = useRef<SheetConfig>(config);
  configRef.current = config;
  const clearGenerationRef = useRef<number>(0);
  const activeUploadJobsRef = useRef<number>(0);
  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({
    width: 820,
    height: 580,
  });

  const slotsPerSheet = config.cols * config.rows;
  const activePreset = useMemo(() => getPhotoSizePreset(config.presetId), [config.presetId]);

  useEffect(() => {
    const el = canvasViewportRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 100 && rect.height > 100) {
        setContainerSize({
          width: Math.max(320, rect.width - 40),
          height: Math.max(260, rect.height - 40),
        });
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    window.addEventListener('resize', updateSize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  const sheetGeometry = useMemo(() => computeSheetGeometry(config), [config]);
  const sheets = useMemo(
    () => paginatePhotosIntoSheets(slots, config, minSheetsCount),
    [slots, config, minSheetsCount]
  );

  const totalFilledPhotos = useMemo(
    () => slots.filter((p): p is PhotoItem => p !== null).length,
    [slots]
  );

  const safeSheetIndex = Math.min(activeSheetIndex, Math.max(0, sheets.length - 1));
  const currentSheet = sheets[safeSheetIndex] ?? sheets[0];

  // Background pre-warm of adjacent sheets' lightweight 720px preview proxies (~40KB each)
  // so clicking between Sheet 1, Sheet 2, ... Sheet 15 is 0ms instantaneous.
  useEffect(() => {
    const neighborIndices = [safeSheetIndex - 1, safeSheetIndex + 1, safeSheetIndex + 2];
    for (const idx of neighborIndices) {
      const page = sheets[idx];
      if (!page) continue;
      for (const s of page.slots) {
        const src = s.photo?.previewUrl || s.photo?.url;
        if (src) {
          const preloader = new Image();
          preloader.decoding = 'async';
          preloader.src = src;
        }
      }
    }
  }, [safeSheetIndex, sheets]);

  const baseFitScale = useMemo(() => {
    const scaleW = containerSize.width / sheetGeometry.totalWidthPx;
    const scaleH = containerSize.height / sheetGeometry.totalHeightPx;
    return Math.max(0.05, Math.min(scaleW, scaleH));
  }, [containerSize, sheetGeometry]);

  const previewScale = baseFitScale * viewportZoomMultiplier;

  const selectedSlotItem = useMemo(() => {
    return (
      currentSheet.slots.find((s) => s.slotNumber === selectedSlotNumber) ??
      currentSheet.slots[0]
    );
  }, [currentSheet, selectedSlotNumber]);

  const selectedGlobalSlotIndex =
    safeSheetIndex * slotsPerSheet + (selectedSlotItem.slotNumber - 1);

  const showToast = (msg: string) => {
    setExportNotice(msg);
    setTimeout(() => {
      setExportNotice((curr) => (curr === msg ? null : curr));
    }, 5000);
  };

  // Batch upload with progressive per-photo streaming:
  // Each photo displays its thumbnail in the gallery and on the Sheet immediately as soon as it finishes decoding.
  const handleUploadFiles = async (fileList: FileList) => {
    const imageFiles = Array.from(fileList).filter(isImageFile);
    if (imageFiles.length === 0) return;

    const myGeneration = clearGenerationRef.current;
    activeUploadJobsRef.current += 1;
    setUploadProgress((prev) =>
      prev
        ? { done: prev.done, total: prev.total + imageFiles.length }
        : { done: 0, total: imageFiles.length }
    );

    let insertedCount = 0;
    let latestTotalSheets = 1;

    try {
      await processFilesProgressively({
        fileList: imageFiles,
        getConfig: () => configRef.current,
        concurrency: 3,
        isCancelled: () => clearGenerationRef.current !== myGeneration,
        onItemReady: (item, itemIndex) => {
          if (clearGenerationRef.current !== myGeneration) {
            revokePhotoItemUrls(item);
            return;
          }
          insertedCount += 1;
          setUploadProgress((prev) =>
            prev
              ? { done: Math.min(prev.total, prev.done + 1), total: prev.total }
              : null
          );
          setSlots((prev) => {
            const curSlotsPerSheet =
              configRef.current.cols * configRef.current.rows;
            const res = appendPhotosToSheets(prev, [item], curSlotsPerSheet);
            latestTotalSheets = res.totalSheets;
            if (itemIndex === 0) {
              const targetSheet = Math.floor(
                res.firstInsertedGlobalIndex / curSlotsPerSheet
              );
              const targetSlot =
                (res.firstInsertedGlobalIndex % curSlotsPerSheet) + 1;
              queueMicrotask(() => {
                setActiveSheetIndex(targetSheet);
                setSelectedSlotNumber(targetSlot);
              });
            }
            return res.slots;
          });
        },
      });
    } finally {
      if (clearGenerationRef.current === myGeneration) {
        activeUploadJobsRef.current = Math.max(
          0,
          activeUploadJobsRef.current - 1
        );
        if (activeUploadJobsRef.current === 0) {
          setUploadProgress(null);
        }
        if (insertedCount > 0) {
          showToast(
            `Đã nạp & nén Smart Proxy ${insertedCount} ảnh (Tổng ${latestTotalSheets} Sheet · Chuyển tờ tức thì, xuất in giữ nguyên 300 DPI).`
          );
        }
      }
    }
  };

  // Direct drop or file replacement into a specific frame (#1..#N) on the sheet with progressive streaming
  const handleDropFilesIntoSlot = async (globalSlotIndex: number, fileList: FileList) => {
    const imageFiles = Array.from(fileList).filter(isImageFile);
    if (imageFiles.length === 0) return;

    const myGeneration = clearGenerationRef.current;
    activeUploadJobsRef.current += 1;
    setUploadProgress((prev) =>
      prev
        ? { done: prev.done, total: prev.total + imageFiles.length }
        : { done: 0, total: imageFiles.length }
    );

    let insertedCount = 0;
    let firstPhotoName = '';
    let latestTotalSheets = 1;

    try {
      await processFilesProgressively({
        fileList: imageFiles,
        getConfig: () => configRef.current,
        concurrency: 3,
        isCancelled: () => clearGenerationRef.current !== myGeneration,
        onItemReady: (item, itemIndex) => {
          if (clearGenerationRef.current !== myGeneration) {
            revokePhotoItemUrls(item);
            return;
          }
          insertedCount += 1;
          setUploadProgress((prev) =>
            prev
              ? { done: Math.min(prev.total, prev.done + 1), total: prev.total }
              : null
          );
          if (itemIndex === 0) {
            firstPhotoName = item.name;
          }
          setSlots((prev) => {
            const curSlotsPerSheet =
              configRef.current.cols * configRef.current.rows;
            if (itemIndex === 0) {
              const oldPhoto = prev[globalSlotIndex];
              if (oldPhoto) {
                queueMicrotask(() => revokePhotoItemUrls(oldPhoto));
              }
              const updated = replaceOrInsertPhotosAtSlot(
                prev,
                globalSlotIndex,
                [item],
                curSlotsPerSheet
              );
              latestTotalSheets = Math.max(
                1,
                Math.ceil(updated.length / curSlotsPerSheet)
              );
              const targetSheet = Math.floor(globalSlotIndex / curSlotsPerSheet);
              const targetSlot = (globalSlotIndex % curSlotsPerSheet) + 1;
              queueMicrotask(() => {
                setActiveSheetIndex(targetSheet);
                setSelectedSlotNumber(targetSlot);
              });
              return updated;
            }
            const res = appendPhotosToSheets(prev, [item], curSlotsPerSheet);
            latestTotalSheets = res.totalSheets;
            return res.slots;
          });
        },
      });
    } finally {
      if (clearGenerationRef.current === myGeneration) {
        activeUploadJobsRef.current = Math.max(
          0,
          activeUploadJobsRef.current - 1
        );
        if (activeUploadJobsRef.current === 0) {
          setUploadProgress(null);
        }
        if (insertedCount > 0) {
          const curSlotsPerSheet =
            configRef.current.cols * configRef.current.rows;
          const targetSheet = Math.floor(globalSlotIndex / curSlotsPerSheet);
          const targetSlot = (globalSlotIndex % curSlotsPerSheet) + 1;
          if (insertedCount === 1) {
            showToast(
              `Đã thay ảnh "${firstPhotoName}" vào Tờ ${targetSheet + 1} · Khung #${targetSlot}.`
            );
          } else {
            showToast(
              `Đã chèn ${insertedCount} ảnh bắt đầu từ Khung #${targetSlot} (Tổng ${latestTotalSheets} Sheet).`
            );
          }
        }
      }
    }
  };

  // Swap two frames when dragging a photo onto another frame in the sheet
  const handleSwapSlots = React.useCallback(
    (sourceGlobalIndex: number, targetGlobalIndex: number) => {
      if (sourceGlobalIndex === targetGlobalIndex) return;
      setSlots((prev) => {
        const updated = swapPhotoSlots(
          prev,
          sourceGlobalIndex,
          targetGlobalIndex,
          slotsPerSheet
        );
        const targetSheet = Math.floor(targetGlobalIndex / slotsPerSheet);
        const targetSlot = (targetGlobalIndex % slotsPerSheet) + 1;
        setActiveSheetIndex(targetSheet);
        setSelectedSlotNumber(targetSlot);
        showToast(
          `Đã đổi ảnh sang Tờ ${targetSheet + 1} · Khung #${targetSlot}.`
        );
        return updated;
      });
    },
    [slotsPerSheet]
  );

  const handleRemoveSlotPhoto = React.useCallback(
    (globalIndex: number) => {
      setSlots((prev) => {
        const copy = [...prev];
        if (globalIndex >= 0 && globalIndex < copy.length) {
          revokePhotoItemUrls(copy[globalIndex]);
          copy[globalIndex] = null;
        }
        return normalizeSlotArray(copy, slotsPerSheet, minSheetsCount);
      });
    },
    [slotsPerSheet, minSheetsCount]
  );

  const handleUpdatePhoto = React.useCallback(
    (photoId: string, patch: Partial<PhotoItem>) => {
      setSlots((prev) =>
        prev.map((p) => (p && p.id === photoId ? { ...p, ...patch } : p))
      );
    },
    []
  );

  const handleApplyAdjustmentsToSheet = React.useCallback(
    (adjustments: PhotoAdjustments) => {
      const sheetStart = safeSheetIndex * slotsPerSheet;
      const sheetEnd = sheetStart + slotsPerSheet;
      setSlots((prev) =>
        prev.map((p, idx) =>
          p && idx >= sheetStart && idx < sheetEnd
            ? { ...p, adjustments: { ...adjustments } }
            : p
        )
      );
      showToast(
        `Đã áp dụng thông số sáng & nhiệt độ màu cho toàn bộ ảnh trên Tờ ${safeSheetIndex + 1}.`
      );
    },
    [safeSheetIndex, slotsPerSheet]
  );

  const handleResetFitCenter = React.useCallback(
    (photoId: string) => {
      setSlots((prev) =>
        prev.map((p) => {
          if (!p || p.id !== photoId) return p;
          const rot = getAutoRotationForPhoto(
            p.naturalWidth,
            p.naturalHeight,
            config.cellWidthPx,
            config.cellHeightPx,
            config.autoRotatePortrait
          );
          return {
            ...p,
            zoom: 1,
            panX: 0,
            panY: 0,
            rotationDeg: rot,
            isAutoRotated: rot !== 0,
          };
        })
      );
    },
    [config.cellWidthPx, config.cellHeightPx, config.autoRotatePortrait]
  );

  const handleSnapToCoverBounds = (photoId: string) => {
    setSlots((prev) =>
      prev.map((p) => {
        if (!p || p.id !== photoId) return p;
        const nextZoom = Math.max(1, p.zoom);
        const t = computeCoverTransform({
          imgW: p.naturalWidth,
          imgH: p.naturalHeight,
          frameW: config.cellWidthPx,
          frameH: config.cellHeightPx,
          rotationDeg: p.rotationDeg,
          zoom: nextZoom,
          panX: p.panX,
          panY: p.panY,
          clampToCover: true,
          dpi: config.dpi,
        });
        return {
          ...p,
          zoom: nextZoom,
          panX: Number(t.appliedPanX.toFixed(4)),
          panY: Number(t.appliedPanY.toFixed(4)),
        };
      })
    );
  };

  const handleResetAllPhotosFit = () => {
    setSlots((prev) =>
      prev.map((p) => {
        if (!p) return null;
        const rot = getAutoRotationForPhoto(
          p.naturalWidth,
          p.naturalHeight,
          config.cellWidthPx,
          config.cellHeightPx,
          config.autoRotatePortrait
        );
        return {
          ...p,
          zoom: 1,
          panX: 0,
          panY: 0,
          rotationDeg: rot,
          flipX: false,
          isAutoRotated: rot !== 0,
        };
      })
    );
    showToast(
      `Đã căn giữa mặc định (Fit & Crop chuẩn ${activePreset.label}) cho toàn bộ ảnh.`
    );
  };

  const handleSelectPreset = (presetId: PhotoSizePresetId) => {
    const nextConfig = applyPhotoSizePreset(config, presetId);
    const nextSlotsPerSheet = nextConfig.cols * nextConfig.rows;
    const nextGeom = computeSheetGeometry(nextConfig);
    const preset = getPhotoSizePreset(presetId);

    setConfig(nextConfig);
    setMinSheetsCount(1);
    setSlots((prev) => reflowSlotsForSheetSize(prev, nextSlotsPerSheet, 1));
    setActiveSheetIndex(0);
    setSelectedSlotNumber(1);
    showToast(
      `Khổ ảnh ${preset.label} (${nextConfig.cols}×${nextConfig.rows} = ${nextSlotsPerSheet} ảnh/tờ · Sheet ${nextGeom.totalWidthCm} × ${nextGeom.totalHeightCm} cm ≤ ${nextConfig.maxPaperWidthCm} cm).`
    );
  };

  const handleSelectPaperWidth = (paperWidthCm: PaperRollWidthCm) => {
    const nextConfig = applyPaperRollWidth(config, paperWidthCm);
    const nextSlotsPerSheet = nextConfig.cols * nextConfig.rows;
    const nextGeom = computeSheetGeometry(nextConfig);

    setConfig(nextConfig);
    setMinSheetsCount(1);
    setSlots((prev) => reflowSlotsForSheetSize(prev, nextSlotsPerSheet, 1));
    setActiveSheetIndex(0);
    setSelectedSlotNumber(1);
    showToast(
      `Đã chọn khổ giấy ${paperWidthCm} cm (${nextConfig.cols}×${nextConfig.rows} = ${nextSlotsPerSheet} ảnh/tờ · Sheet ${nextGeom.totalWidthCm} × ${nextGeom.totalHeightCm} cm).`
    );
  };

  const handleUpdateConfig = (patch: Partial<SheetConfig>) => {
    const prevConfig = config;
    const merged: SheetConfig = { ...prevConfig, ...patch };
    const next = enforceMaxSheetWidth(merged, merged.maxPaperWidthCm);
    const prevCapacity = prevConfig.cols * prevConfig.rows;
    const nextCapacity = next.cols * next.rows;
    const shouldRecomputeRotation =
      typeof patch.autoRotatePortrait === 'boolean' &&
      patch.autoRotatePortrait !== prevConfig.autoRotatePortrait;

    setConfig(next);

    if (nextCapacity !== prevCapacity || shouldRecomputeRotation) {
      setSlots((currSlots) => {
        const rotated = shouldRecomputeRotation
          ? currSlots.map((p) => {
              if (!p) return null;
              const rot = getAutoRotationForPhoto(
                p.naturalWidth,
                p.naturalHeight,
                next.cellWidthPx,
                next.cellHeightPx,
                next.autoRotatePortrait
              );
              return {
                ...p,
                rotationDeg: rot,
                isAutoRotated: rot !== 0,
              };
            })
          : currSlots;

        if (nextCapacity !== prevCapacity) {
          return reflowSlotsForSheetSize(rotated, nextCapacity, 1);
        }
        return rotated;
      });

      if (nextCapacity !== prevCapacity) {
        setMinSheetsCount(1);
        setActiveSheetIndex(0);
        setSelectedSlotNumber((curr) => Math.min(curr, nextCapacity));
      }
    }
  };

  const handleResetConfig = () => {
    const defaultCapacity = DEFAULT_SHEET_CONFIG.cols * DEFAULT_SHEET_CONFIG.rows;
    setConfig(DEFAULT_SHEET_CONFIG);
    setMinSheetsCount(1);
    setSlots((prev) => reflowSlotsForSheetSize(prev, defaultCapacity, 1));
    setActiveSheetIndex(0);
    setSelectedSlotNumber(1);
    showToast('Đã khôi phục cấu hình gốc 13×18 cm (3×3 · 56.52 × 39.15 cm).');
  };

  const handleAddEmptySheet = () => {
    const nextCount = sheets.length + 1;
    setMinSheetsCount(nextCount);
    setSlots((prev) => normalizeSlotArray(prev, slotsPerSheet, nextCount));
    setActiveSheetIndex(nextCount - 1);
    setSelectedSlotNumber(1);
    showToast(
      `Đã tạo Tờ ${nextCount} trống (${slotsPerSheet} khung) — kéo ảnh thả trực tiếp vào khung.`
    );
  };

  const handleExportCurrentSheet = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const { downloadUrl, width, height, dpi, widthCm, heightCm } =
        await renderSheetToDataUrl({
          page: currentSheet,
          config,
          totalPhotosCount: totalFilledPhotos,
          scaleFactor: 1.0, // Full 100% Native 300 DPI: 6675 x 4624 px (56.52 x 39.15 cm, 88.3M)
          format: 'image/jpeg',
          quality: 1.0, // 100% Maximum JPEG Quality (4:4:4 full chroma, zero red-channel subsampling)
        });

      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `Sheet_${config.presetId}cm_To_${currentSheet.sheetNumber}_${width}x${height}_${dpi}dpi.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 15000);

      showToast(
        `Đã xuất Tờ ${currentSheet.sheetNumber}/${currentSheet.totalSheets} (${activePreset.label}): ${width} × ${height} px (${widthCm} × ${heightCm} cm · ${dpi} DPI · Rõ nét 100%).`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Có lỗi khi xuất file in.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportAllSheets = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      let lastDims = {
        width: sheetGeometry.totalWidthPx,
        height: sheetGeometry.totalHeightPx,
        widthCm: sheetGeometry.totalWidthCm,
        heightCm: sheetGeometry.totalHeightCm,
      };
      for (let i = 0; i < sheets.length; i++) {
        const page = sheets[i];
        setExportNotice(`Đang kết xuất 300 DPI: Tờ ${page.sheetNumber}/${sheets.length}...`);
        // Yield to UI before rendering each native 300 DPI sheet
        await new Promise((r) => setTimeout(r, 20));
        const { downloadUrl, width, height, dpi, widthCm, heightCm } = await renderSheetToDataUrl({
          page,
          config,
          totalPhotosCount: totalFilledPhotos,
          scaleFactor: 1.0, // Full 100% Native 300 DPI
          format: 'image/jpeg',
          quality: 1.0, // 100% Maximum JPEG Quality (4:4:4 full chroma)
        });
        lastDims = { width, height, widthCm, heightCm };
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.download = `Sheet_${config.presetId}cm_To_${page.sheetNumber}_tr_${page.totalSheets}_${width}x${height}_${dpi}dpi.jpg`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(downloadUrl), 15000);
      }
      showToast(
        `Đã xuất cả ${sheets.length} Sheet (${activePreset.label}) ở chuẩn gốc ${lastDims.width} × ${lastDims.height} px (${lastDims.widthCm} × ${lastDims.heightCm} cm · ${config.dpi} DPI).`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Có lỗi khi xuất file in.');
    } finally {
      setIsExporting(false);
    }
  };

  const labSideImprintText = formatLabSideString(
    config,
    currentSheet.sheetNumber,
    currentSheet.totalSheets,
    totalFilledPhotos
  );

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-150">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-8 px-6 py-3 bg-white border-b border-slate-200 dark:bg-slate-900 dark:border-slate-800 shrink-0 transition-colors duration-150">
        {/* Stylized Brand Wordmark */}
        <a
          href="#workspace"
          aria-label="HUY DAT prosheet"
          onClick={(e) => {
            e.preventDefault();
            setInspectorTab('frame');
          }}
          className="group inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
        >
          {/* Minimalist Photo-Sheet Emblem */}
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
            className="shrink-0 transition-transform duration-200 group-hover:scale-105"
          >
            <rect
              x="1.5"
              y="1.5"
              width="25"
              height="25"
              rx="6.5"
              className="fill-slate-900 dark:fill-slate-100"
            />
            <rect
              x="6"
              y="6"
              width="7"
              height="7"
              rx="1.75"
              className="fill-white dark:fill-slate-900"
            />
            <rect
              x="15"
              y="6"
              width="7"
              height="7"
              rx="1.75"
              className="fill-blue-500 dark:fill-blue-600"
            />
            <rect
              x="6"
              y="15"
              width="7"
              height="7"
              rx="1.75"
              className="fill-white/45 dark:fill-slate-900/45"
            />
            <rect
              x="15"
              y="15"
              width="7"
              height="7"
              rx="1.75"
              className="fill-white dark:fill-slate-900"
            />
          </svg>

          <span className="inline-flex items-baseline gap-2">
            <span className="font-brand text-[18px] font-extrabold tracking-[0.04em] leading-none text-slate-900 dark:text-white">
              HUY DAT
            </span>
            <span
              aria-hidden="true"
              className="inline-block w-[1.5px] h-3.5 bg-slate-300 dark:bg-slate-700 -skew-x-12 self-center"
            />
            <span className="text-[14px] leading-none tracking-[0.03em]">
              <span className="font-bold text-blue-600 dark:text-blue-400">pro</span>
              <span className="font-light tracking-[0.07em] text-slate-600 dark:text-slate-300">
                sheet
              </span>
            </span>
          </span>
        </a>

        {/* Theme Switcher & Export CTA Actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsDarkMode((prev) => !prev)}
            aria-pressed={isDarkMode}
            aria-label={isDarkMode ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
            title={isDarkMode ? 'Chuyển sang giao diện sáng (Light Mode)' : 'Chuyển sang giao diện tối (Dark Mode)'}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 dark:text-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isDarkMode ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span>Sáng</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-slate-600" />
                <span>Tối</span>
              </>
            )}
          </button>

          {sheets.length > 1 && (
            <button
              type="button"
              onClick={handleExportAllSheets}
              disabled={isExporting}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 dark:text-emerald-300 dark:bg-emerald-950/70 dark:hover:bg-emerald-900/70 dark:border-emerald-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Xuất {sheets.length} Tờ</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportCurrentSheet}
            disabled={isExporting}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:text-slate-950 dark:bg-slate-100 dark:hover:bg-white disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
          >
            {isExporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>Xuất tờ này</span>
          </button>
        </div>
      </header>

      {/* Main 3-Column Studio Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar: Photo Upload & Batch Queue */}
        <PhotoBatchSidebar
          slots={slots}
          totalSheets={sheets.length}
          config={config}
          activeSheetIndex={safeSheetIndex}
          selectedSlotNumber={selectedSlotNumber}
          uploadProgress={uploadProgress}
          onUploadFiles={handleUploadFiles}
          onSelectPhotoSlot={(sheetIdx, slotNum) => {
            setActiveSheetIndex(sheetIdx);
            setSelectedSlotNumber(slotNum);
            setInspectorTab('frame');
          }}
          onSwapSlots={handleSwapSlots}
          onRemoveSlotPhoto={handleRemoveSlotPhoto}
          onAddEmptySheet={handleAddEmptySheet}
          onClearAll={() => {
            clearGenerationRef.current += 1;
            activeUploadJobsRef.current = 0;
            setUploadProgress(null);
            slots.forEach((p) => revokePhotoItemUrls(p));
            setMinSheetsCount(1);
            setSlots(Array.from({ length: slotsPerSheet }, () => null));
            setActiveSheetIndex(0);
            setSelectedSlotNumber(1);
          }}
        />

        {/* Center Interactive 13x18cm Sheet Workspace */}
        <main className="flex-1 flex flex-col min-w-0 bg-slate-100/90 dark:bg-slate-950 overflow-hidden transition-colors duration-150">
          {/* Workspace Sub-Toolbar */}
          <div className="px-4 py-2 bg-white border-b border-slate-200 dark:bg-slate-900 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 transition-colors duration-150">
            {/* Sheet Pagination Combobox & Prev/Next Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label="Sheet trước"
                title="Chuyển về tờ trước"
                disabled={safeSheetIndex === 0}
                onClick={() => setActiveSheetIndex((i) => Math.max(0, i - 1))}
                className="p-1.5 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 dark:bg-slate-800 dark:border-slate-700 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 shrink-0 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <select
                aria-label="Chuyển nhanh đến Sheet"
                value={String(safeSheetIndex)}
                onChange={(e) => setActiveSheetIndex(Number(e.target.value))}
                className="px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white dark:bg-slate-800 dark:text-slate-100 dark:border dark:border-slate-700 rounded-lg tabular-nums shrink-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {sheets.map((page, idx) => {
                  const countInPage = page.slots.filter((s) => s.photo !== null).length;
                  return (
                    <option key={page.sheetNumber} value={String(idx)}>
                      Tờ {page.sheetNumber}/{sheets.length} ({countInPage}/{slotsPerSheet} ảnh)
                    </option>
                  );
                })}
              </select>

              <button
                type="button"
                aria-label="Sheet tiếp theo"
                title="Chuyển sang tờ tiếp theo"
                disabled={safeSheetIndex >= sheets.length - 1}
                onClick={() =>
                  setActiveSheetIndex((i) => Math.min(sheets.length - 1, i + 1))
                }
                className="p-1.5 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 dark:bg-slate-800 dark:border-slate-700 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 shrink-0 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Canvas Tools */}
            <div className="flex items-center gap-1.5 shrink-0">
              {/* Quick Photo Print Size Selector */}
              <select
                aria-label="Chọn khổ ảnh in trên Sheet"
                title={`Khổ ảnh đang chọn: ${activePreset.label} · Tờ Sheet ${sheetGeometry.totalWidthCm} × ${sheetGeometry.totalHeightCm} cm (khổ giấy ${config.maxPaperWidthCm} cm)`}
                value={config.presetId}
                onChange={(e) =>
                  handleSelectPreset(e.target.value as PhotoSizePresetId)
                }
                className="px-2 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200/80 border border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none cursor-pointer tabular-nums"
              >
                {PHOTO_SIZE_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => quickUploadInputRef.current?.click()}
                title="Tải thêm ảnh lên Sheet"
                className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 dark:text-blue-300 dark:bg-blue-950/70 dark:hover:bg-blue-900/70 dark:border dark:border-blue-800/80 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>+ Ảnh</span>
              </button>
              <input
                ref={quickUploadInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    handleUploadFiles(e.target.files);
                    e.target.value = '';
                  }
                }}
              />

              <button
                type="button"
                onClick={() => setShowGridGuides((g) => !g)}
                className={`inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  showGridGuides
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:text-white dark:border-blue-500'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-700'
                }`}
              >
                <Grid className="w-3.5 h-3.5" />
                <span>Lưới 1/3</span>
              </button>

              <button
                type="button"
                onClick={handleResetAllPhotosFit}
                title={`Căn giữa mặc định cho cả ${slotsPerSheet} ô trên tờ`}
                className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 dark:text-slate-200 dark:bg-slate-800 dark:border-slate-700 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Fit tất cả</span>
              </button>

              <select
                aria-label="Tỉ lệ thu phóng màn hình dàn trang"
                value={String(viewportZoomMultiplier)}
                onChange={(e) => setViewportZoomMultiplier(Number(e.target.value))}
                className="px-1.5 py-1.5 text-xs font-mono bg-white border border-slate-200 dark:bg-slate-800 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <option value="0.85">85%</option>
                <option value="1">100%</option>
                <option value="1.2">120%</option>
              </select>
            </div>
          </div>

          {/* Interactive 13x18cm 9-Up Print Sheet Canvas Area */}
          <div
            ref={canvasViewportRef}
            className="flex-1 overflow-auto flex items-center justify-center p-4"
          >
            <div
              data-testid="lab-print-sheet"
              style={{
                position: 'relative',
                width: `${sheetGeometry.totalWidthPx * previewScale}px`,
                height: `${sheetGeometry.totalHeightPx * previewScale}px`,
              }}
              className="bg-white shadow-md border border-slate-300 dark:border-slate-700 dark:shadow-2xl dark:shadow-black/50 shrink-0 transition-shadow duration-150 overflow-hidden"
            >
              {/* Render all 9 photo frames (18x13cm each) */}
              {currentSheet.slots.map((slotItem) => {
                const globalSlotIndex =
                  safeSheetIndex * slotsPerSheet + (slotItem.slotNumber - 1);
                return (
                  <InteractivePhotoSlot
                    key={`${safeSheetIndex}-${slotItem.slotNumber}`}
                    sheetIndex={safeSheetIndex}
                    slotNumber={slotItem.slotNumber}
                    globalSlotIndex={globalSlotIndex}
                    geometry={slotItem.geometry}
                    photo={slotItem.photo}
                    config={config}
                    previewScale={previewScale}
                    isSelected={selectedSlotNumber === slotItem.slotNumber}
                    showGridGuides={showGridGuides}
                    onSelect={() => {
                      setSelectedSlotNumber(slotItem.slotNumber);
                    }}
                    onUpdatePhoto={handleUpdatePhoto}
                    onResetFitCenter={handleResetFitCenter}
                    onDropFilesIntoSlot={handleDropFilesIntoSlot}
                    onSwapSlots={handleSwapSlots}
                  />
                );
              })}

              {/* Vertical Red Lab Imprint String on Right Strip (anchored at bottom-right, reading bottom-to-top) */}
              {config.showLabSideStrip && (
                <div
                  aria-label="Thông tin cuộn in Lab"
                  style={{
                    position: 'absolute',
                    left: `${(sheetGeometry.totalWidthPx - 16) * previewScale}px`,
                    bottom: `${14 * previewScale}px`,
                    transform: 'rotate(-90deg)',
                    transformOrigin: '0 100%',
                    fontSize: `${Math.max(9, Math.round(52 * previewScale))}px`,
                    lineHeight: 1,
                  }}
                  className="font-medium text-red-600 whitespace-nowrap select-none pointer-events-none tabular-nums"
                >
                  {labSideImprintText}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Guidance & Export Notification Bar */}
          <div className="px-4 py-2 bg-white border-t border-slate-200 dark:bg-slate-900 dark:border-slate-800 flex items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-400 shrink-0 transition-colors duration-150">
            <div className="flex items-center gap-2 truncate">
              <span>
                <strong className="text-slate-800 dark:text-slate-200">Thao tác nhanh:</strong> Kéo ảnh từ danh sách trái (hoặc từ máy tính) thả trực tiếp vào khung bất kỳ để thay đổi · Kéo nút <strong className="text-slate-800 dark:text-slate-200">"Kéo đổi ô"</strong> để hoán đổi 2 khung · Kéo trong lòng ảnh để căn chỉnh crop.
              </span>
            </div>

            {exportNotice && (
              <div
                role="status"
                className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium whitespace-nowrap shrink-0"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{exportNotice}</span>
              </div>
            )}
          </div>
        </main>

        {/* Right Sidebar: Frame Pan/Zoom/Crop Inspector & Lab Config */}
        <FrameInspectorSidebar
          activeTab={inspectorTab}
          onTabChange={setInspectorTab}
          selectedSlotNumber={selectedSlotItem.slotNumber}
          selectedGlobalSlotIndex={selectedGlobalSlotIndex}
          selectedSlotGeometry={selectedSlotItem.geometry}
          selectedPhoto={selectedSlotItem.photo}
          config={config}
          onUpdatePhoto={handleUpdatePhoto}
          onApplyAdjustmentsToSheet={handleApplyAdjustmentsToSheet}
          onResetFitCenter={handleResetFitCenter}
          onSnapToCoverBounds={handleSnapToCoverBounds}
          onReplaceSlotFiles={handleDropFilesIntoSlot}
          onSelectPreset={handleSelectPreset}
          onSelectPaperWidth={handleSelectPaperWidth}
          onUpdateConfig={handleUpdateConfig}
          onResetConfig={handleResetConfig}
          onResetAllPhotosFit={handleResetAllPhotosFit}
        />
      </div>
    </div>
  );
}
