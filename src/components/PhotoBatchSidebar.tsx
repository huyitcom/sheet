import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Upload,
  Trash2,
  FilePlus2,
  Loader2,
  Images,
  X,
} from 'lucide-react';
import { PhotoItem, SheetConfig } from '../utils/sheetLayout';

interface PhotoBatchSidebarProps {
  slots: Array<PhotoItem | null>;
  totalSheets: number;
  config: SheetConfig;
  activeSheetIndex: number;
  selectedSlotNumber: number;
  uploadProgress?: { done: number; total: number } | null;
  onUploadFiles: (files: FileList) => void;
  onSelectPhotoSlot: (sheetIndex: number, slotNumber: number) => void;
  onSwapSlots: (sourceGlobalIndex: number, targetGlobalIndex: number) => void;
  onRemoveSlotPhoto: (globalIndex: number) => void;
  onAddEmptySheet: () => void;
  onClearAll: () => void;
}

export const PhotoBatchSidebar: React.FC<PhotoBatchSidebarProps> = React.memo(({
  slots,
  totalSheets,
  config,
  activeSheetIndex,
  selectedSlotNumber,
  uploadProgress,
  onUploadFiles,
  onSelectPhotoSlot,
  onSwapSlots,
  onRemoveSlotPhoto,
  onAddEmptySheet,
  onClearAll,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const fileDragDepthRef = useRef<number>(0);
  const [isExternalFileDragOver, setIsExternalFileDragOver] = useState<boolean>(false);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [filterMode, setFilterMode] = useState<'all' | 'active-sheet'>('all');
  const slotsPerSheet = config.cols * config.rows;

  const filledPhotosCount = useMemo(
    () => slots.filter((p): p is PhotoItem => p !== null).length,
    [slots]
  );

  const activeSheetStartIdx = activeSheetIndex * slotsPerSheet;
  const activeSheetEndIdx = activeSheetStartIdx + slotsPerSheet;

  const activeSheetFilledCount = useMemo(() => {
    let count = 0;
    for (let i = activeSheetStartIdx; i < activeSheetEndIdx && i < slots.length; i++) {
      if (slots[i] !== null) count++;
    }
    return count;
  }, [slots, activeSheetStartIdx, activeSheetEndIdx]);

  const pendingUploadCount = uploadProgress
    ? Math.max(0, uploadProgress.total - uploadProgress.done)
    : 0;

  const visibleSkeletonCount =
    pendingUploadCount > 0 &&
    (filterMode === 'all' || activeSheetFilledCount < slotsPerSheet)
      ? Math.min(pendingUploadCount, 6)
      : 0;

  const visibleEntries = useMemo(() => {
    const entries: Array<{ photo: PhotoItem; globalIndex: number }> = [];
    if (filterMode === 'active-sheet') {
      for (let i = activeSheetStartIdx; i < activeSheetEndIdx && i < slots.length; i++) {
        const p = slots[i];
        if (p) entries.push({ photo: p, globalIndex: i });
      }
    } else {
      for (let i = 0; i < slots.length; i++) {
        const p = slots[i];
        if (p) entries.push({ photo: p, globalIndex: i });
      }
    }
    return entries;
  }, [slots, filterMode, activeSheetStartIdx, activeSheetEndIdx]);

  const isExternalFileDrag = (dataTransfer: DataTransfer | null): boolean => {
    if (!dataTransfer) return false;
    const types = Array.from(dataTransfer.types || []);
    return types.includes('Files') && !types.includes('application/x-labsheet-slot');
  };

  useEffect(() => {
    const resetDragState = () => {
      fileDragDepthRef.current = 0;
      setIsExternalFileDragOver(false);
    };
    window.addEventListener('drop', resetDragState);
    window.addEventListener('dragend', resetDragState);
    return () => {
      window.removeEventListener('drop', resetDragState);
      window.removeEventListener('dragend', resetDragState);
    };
  }, []);

  const handleAsideDragEnter = (e: React.DragEvent<HTMLElement>) => {
    if (!isExternalFileDrag(e.dataTransfer)) return;
    e.preventDefault();
    fileDragDepthRef.current += 1;
    setIsExternalFileDragOver(true);
  };

  const handleAsideDragOver = (e: React.DragEvent<HTMLElement>) => {
    if (!isExternalFileDrag(e.dataTransfer)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!isExternalFileDragOver) {
      setIsExternalFileDragOver(true);
    }
  };

  const handleAsideDragLeave = (e: React.DragEvent<HTMLElement>) => {
    if (!isExternalFileDrag(e.dataTransfer)) return;
    e.preventDefault();
    fileDragDepthRef.current = Math.max(0, fileDragDepthRef.current - 1);
    if (fileDragDepthRef.current === 0) {
      setIsExternalFileDragOver(false);
    }
  };

  const handleAsideDrop = (e: React.DragEvent<HTMLElement>) => {
    const hasFiles = e.dataTransfer?.files && e.dataTransfer.files.length > 0;
    fileDragDepthRef.current = 0;
    setIsExternalFileDragOver(false);
    if (!hasFiles) return;
    e.preventDefault();
    e.stopPropagation();
    onUploadFiles(e.dataTransfer.files);
  };

  return (
    <aside
      aria-label="Thư viện ảnh và tải ảnh lên"
      onDragEnter={handleAsideDragEnter}
      onDragOver={handleAsideDragOver}
      onDragLeave={handleAsideDragLeave}
      onDrop={handleAsideDrop}
      className="w-76 shrink-0 bg-white border-r border-slate-200 dark:bg-slate-900 dark:border-slate-800 flex flex-col h-full overflow-hidden transition-colors duration-150"
    >
      {/* Upload Dropzone Header */}
      <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
        <div
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-3 text-center cursor-pointer transition-colors ${
            isExternalFileDragOver
              ? 'border-blue-600 bg-blue-50 dark:border-blue-400 dark:bg-blue-950/70'
              : 'border-blue-300 hover:border-blue-600 bg-blue-50/40 hover:bg-blue-50/80 dark:border-blue-800 dark:hover:border-blue-500 dark:bg-blue-950/30 dark:hover:bg-blue-950/55'
          }`}
        >
          <Upload className="w-5 h-5 text-blue-600 dark:text-blue-400 mx-auto mb-1" />
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Tải hàng trăm ảnh ({slotsPerSheet} ảnh / 1 Sheet)
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
            Chọn nhiều ảnh hoặc kéo thả trực tiếp vào Thư viện hoặc từng khung trên Sheet
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            aria-label="Tải ảnh lên hệ thống"
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onUploadFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
        </div>

        {/* Non-blocking Batch Upload Progress Bar */}
        {uploadProgress && (
          <div
            role="status"
            className="p-2 rounded-lg bg-blue-50 border border-blue-200 dark:bg-blue-950/50 dark:border-blue-800 space-y-1.5"
          >
            <div className="flex items-center justify-between text-[11px] font-semibold text-blue-900 dark:text-blue-200">
              <span className="flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 dark:text-blue-400" />
                <span>Đang nạp ảnh...</span>
              </span>
              <span className="tabular-nums">
                {uploadProgress.done}/{uploadProgress.total} ảnh
              </span>
            </div>
            <div className="w-full h-1.5 bg-blue-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 dark:bg-blue-500 transition-all duration-150"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((uploadProgress.done / Math.max(1, uploadProgress.total)) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Batch Quick Actions */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onAddEmptySheet}
            title={`Tạo thêm 1 Sheet trống (${slotsPerSheet} khung)`}
            className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 dark:text-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5 shrink-0" />
            <span>+ Thêm tờ trống</span>
          </button>

          {filledPhotosCount > 0 && (
            <button
              type="button"
              aria-label="Xóa toàn bộ ảnh"
              title="Xóa tất cả ảnh"
              onClick={onClearAll}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-red-600 hover:bg-red-50 border border-red-200 dark:text-red-400 dark:hover:bg-red-950/60 dark:border-red-900/80 rounded-lg transition-colors shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa hết</span>
            </button>
          )}
        </div>
      </div>

      {/* Photo Gallery Header & Filter */}
      <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 dark:bg-slate-900/70 dark:border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300">
        <div className="flex items-center gap-1.5 min-w-0">
          <Images className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
          <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">Thư viện</span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
            ({filledPhotosCount})
          </span>
        </div>

        {/* View filter */}
        <div className="inline-flex rounded-md bg-slate-200/80 dark:bg-slate-800 p-0.5 text-[11px] font-medium shrink-0">
          <button
            type="button"
            onClick={() => setFilterMode('active-sheet')}
            className={`px-2 py-0.5 rounded transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
              filterMode === 'active-sheet'
                ? 'bg-white text-slate-900 shadow-2xs font-semibold dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Tờ {activeSheetIndex + 1} ({activeSheetFilledCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-2 py-0.5 rounded transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
              filterMode === 'all'
                ? 'bg-white text-slate-900 shadow-2xs font-semibold dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            Tất cả
          </button>
        </div>
      </div>

      {/* Simple Visual Photo Gallery Grid (also a full dropzone for OS image files) */}
      <div
        data-testid="photo-gallery-dropzone"
        className="relative flex-1 overflow-y-auto p-3"
      >
        {isExternalFileDragOver && (
          <div className="absolute inset-2 z-30 rounded-xl border-2 border-dashed border-blue-500 bg-blue-50/95 dark:bg-blue-950/90 backdrop-blur-[1px] flex flex-col items-center justify-center gap-2 p-4 text-center pointer-events-none">
            <Upload className="w-7 h-7 text-blue-600 dark:text-blue-400" />
            <p className="text-xs font-semibold text-blue-900 dark:text-blue-100">
              Thả ảnh vào đây để thêm vào Thư viện
            </p>
            <p className="text-[11px] text-blue-700 dark:text-blue-300">
              Tự động xếp vào các khung trống trên Sheet
            </p>
          </div>
        )}

        {filledPhotosCount === 0 && visibleSkeletonCount === 0 ? (
          <div className="h-full min-h-[220px] flex flex-col items-center justify-center py-8 px-3 text-center space-y-3 rounded-xl border border-dashed border-transparent hover:border-slate-300 dark:hover:border-slate-700 transition-colors">
            <Images className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Chưa có ảnh nào. Kéo thả ảnh trực tiếp vào đây, hoặc vào từng khung trên Sheet.
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 dark:text-blue-300 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 dark:border dark:border-blue-800/80 rounded-lg transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Chọn ảnh từ máy tính</span>
            </button>
          </div>
        ) : visibleEntries.length === 0 && visibleSkeletonCount === 0 ? (
          <div className="py-8 px-3 text-center space-y-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tờ {activeSheetIndex + 1} hiện đang trống.
            </p>
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Xem toàn bộ {filledPhotosCount} ảnh
            </button>
          </div>
        ) : (
          <div
            role="list"
            aria-label="Lưới thư viện ảnh"
            className="grid grid-cols-3 gap-2"
          >
            {visibleEntries.map(({ photo, globalIndex }, entryIdx) => {
              const sheetIdx = Math.floor(globalIndex / slotsPerSheet);
              const slotNum = (globalIndex % slotsPerSheet) + 1;
              const isSelected =
                sheetIdx === activeSheetIndex && slotNum === selectedSlotNumber;
              const isDragTarget = dragOverIndex === globalIndex;

              return (
                <div
                  key={`${photo.id}-${globalIndex}`}
                  role="listitem"
                  draggable={true}
                  onDragStart={(e) => {
                    e.dataTransfer.setData(
                      'application/x-labsheet-slot',
                      String(globalIndex)
                    );
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={(e) => {
                    if (isExternalFileDrag(e.dataTransfer)) return;
                    e.preventDefault();
                    if (dragOverIndex !== globalIndex) {
                      setDragOverIndex(globalIndex);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverIndex === globalIndex) {
                      setDragOverIndex(null);
                    }
                  }}
                  onDrop={(e) => {
                    setDragOverIndex(null);
                    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                      return; // Let external file drops bubble to handleAsideDrop
                    }
                    e.preventDefault();
                    e.stopPropagation();
                    const rawSource = e.dataTransfer.getData('application/x-labsheet-slot');
                    if (rawSource !== '') {
                      const sourceIdx = Number(rawSource);
                      if (!Number.isNaN(sourceIdx) && sourceIdx !== globalIndex) {
                        onSwapSlots(sourceIdx, globalIndex);
                      }
                    }
                  }}
                  onClick={() => onSelectPhotoSlot(sheetIdx, slotNum)}
                  title={`${photo.name} (Tờ ${sheetIdx + 1} · #${globalIndex + 1}) — Kéo thả để đổi khung`}
                  className={`group relative aspect-square rounded-lg p-1.5 flex items-center justify-center bg-slate-100/90 dark:bg-slate-800/90 cursor-grab active:cursor-grabbing transition-all ${
                    isDragTarget
                      ? 'ring-2 ring-blue-500 scale-95 bg-blue-50 dark:bg-blue-950/60'
                      : isSelected
                      ? 'ring-2 ring-blue-600 ring-offset-1 dark:ring-offset-slate-900 bg-blue-50/70 dark:bg-blue-950/50 shadow-xs'
                      : 'border border-slate-200 hover:border-blue-400 hover:bg-slate-50 dark:border-slate-700 dark:hover:border-blue-500 dark:hover:bg-slate-800'
                  }`}
                >
                  {/* Lightweight 160px Thumbnail displaying true portrait/landscape orientation */}
                  <img
                    src={photo.thumbUrl || photo.previewUrl || photo.url}
                    alt={photo.name}
                    loading={entryIdx < 24 ? 'eager' : 'lazy'}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    draggable={false}
                    className="max-w-full max-h-full w-auto h-auto object-contain rounded-[3px] shadow-2xs select-none pointer-events-none"
                  />

                  {/* Compact Continuous Sequence Indicator (#1, #2, ..., #10, #11...) */}
                  <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-slate-900/75 text-white text-[10px] font-mono font-semibold leading-none tabular-nums pointer-events-none">
                    #{globalIndex + 1}
                  </span>

                  {/* Simple Delete Button */}
                  <button
                    type="button"
                    aria-label={`Xóa ${photo.name}`}
                    title="Xóa ảnh này"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveSlotPhoto(globalIndex);
                    }}
                    className="absolute top-1 right-1 w-5 h-5 rounded-md bg-slate-900/65 hover:bg-red-600 text-white flex items-center justify-center opacity-80 group-hover:opacity-100 transition-colors shadow-xs"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              );
            })}

            {visibleSkeletonCount > 0 &&
              Array.from({ length: visibleSkeletonCount }).map((_, idx) => (
                <div
                  key={`loading-thumb-${idx}`}
                  data-testid="photo-thumb-skeleton"
                  aria-label="Đang tạo ảnh thu nhỏ"
                  className="aspect-square rounded-lg border border-dashed border-blue-200 dark:border-blue-800/80 bg-slate-100/80 dark:bg-slate-800/70 flex flex-col items-center justify-center gap-1 animate-pulse"
                >
                  <Loader2 className="w-4 h-4 text-blue-500/80 dark:text-blue-400/80 animate-spin" />
                </div>
              ))}
          </div>
        )}
      </div>
    </aside>
  );
});


