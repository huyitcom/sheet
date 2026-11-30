import React, { useRef, useState } from 'react';
import {
  Maximize2,
  RotateCcw,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Upload,
  FlipHorizontal,
  ArrowLeftRight,
} from 'lucide-react';
import {
  PhotoItem,
  SlotGeometry,
  SheetConfig,
  computeCoverTransform,
} from '../utils/sheetLayout';
import {
  formatColorMatrixSvgValues,
  hasPhotoAdjustments,
} from '../utils/photoAdjustments';

interface InteractivePhotoSlotProps {
  sheetIndex: number;
  slotNumber: number;
  globalSlotIndex: number;
  geometry: SlotGeometry;
  photo: PhotoItem | null;
  config: SheetConfig;
  previewScale: number;
  isSelected: boolean;
  showGridGuides: boolean;
  onSelect: () => void;
  onUpdatePhoto: (photoId: string, patch: Partial<PhotoItem>) => void;
  onResetFitCenter: (photoId: string) => void;
  onDropFilesIntoSlot: (globalSlotIndex: number, files: FileList) => void;
  onSwapSlots: (sourceGlobalIndex: number, targetGlobalIndex: number) => void;
}

export const InteractivePhotoSlot: React.FC<InteractivePhotoSlotProps> = React.memo(({
  slotNumber,
  globalSlotIndex,
  geometry,
  photo,
  config,
  previewScale,
  isSelected,
  showGridGuides,
  onSelect,
  onUpdatePhoto,
  onResetFitCenter,
  onDropFilesIntoSlot,
  onSwapSlots,
}) => {
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [isDraggingPan, setIsDraggingPan] = useState(false);
  const [livePan, setLivePan] = useState<{ panX: number; panY: number } | null>(null);
  const [isDragOverSlot, setIsDragOverSlot] = useState(false);

  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    startPanX: number;
    startPanY: number;
    latestPanX: number;
    latestPanY: number;
  } | null>(null);

  const slotLeftPx = geometry.x * previewScale;
  const slotTopPx = geometry.y * previewScale;
  const slotWidthPx = geometry.width * previewScale;
  const slotHeightPx = geometry.height * previewScale;

  const activePanX = livePan ? livePan.panX : photo?.panX ?? 0;
  const activePanY = livePan ? livePan.panY : photo?.panY ?? 0;

  const transform = photo
    ? computeCoverTransform({
        imgW: photo.naturalWidth,
        imgH: photo.naturalHeight,
        frameW: geometry.width,
        frameH: geometry.height,
        rotationDeg: photo.rotationDeg,
        zoom: photo.zoom,
        panX: activePanX,
        panY: activePanY,
        clampToCover: config.clampToCover,
        dpi: config.dpi,
      })
    : null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    onSelect();
    if (!photo) return;
    // Ignore clicks on buttons or draggable swap handle
    if ((e.target as HTMLElement).closest('button, [data-drag-handle="true"]')) {
      return;
    }

    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingPan(true);
    setLivePan({ panX: photo.panX, panY: photo.panY });
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startPanX: photo.panX,
      startPanY: photo.panY,
      latestPanX: photo.panX,
      latestPanY: photo.panY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingPan || !dragStartRef.current || !photo) return;
    const dxScreen = e.clientX - dragStartRef.current.clientX;
    const dyScreen = e.clientY - dragStartRef.current.clientY;

    const deltaPanX = dxScreen / Math.max(1, slotWidthPx);
    const deltaPanY = dyScreen / Math.max(1, slotHeightPx);

    let nextPanX = dragStartRef.current.startPanX + deltaPanX;
    let nextPanY = dragStartRef.current.startPanY + deltaPanY;

    if (Math.abs(nextPanX) < 0.012) nextPanX = 0;
    if (Math.abs(nextPanY) < 0.012) nextPanY = 0;

    if (config.clampToCover && transform) {
      nextPanX = Math.max(-transform.maxCoverPanX, Math.min(transform.maxCoverPanX, nextPanX));
      nextPanY = Math.max(-transform.maxCoverPanY, Math.min(transform.maxCoverPanY, nextPanY));
    } else {
      nextPanX = Math.max(-0.9, Math.min(0.9, nextPanX));
      nextPanY = Math.max(-0.9, Math.min(0.9, nextPanY));
    }

    const roundedX = Number(nextPanX.toFixed(4));
    const roundedY = Number(nextPanY.toFixed(4));
    dragStartRef.current.latestPanX = roundedX;
    dragStartRef.current.latestPanY = roundedY;
    setLivePan({ panX: roundedX, panY: roundedY });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingPan) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture already released
    }
    if (photo && dragStartRef.current) {
      onUpdatePhoto(photo.id, {
        panX: dragStartRef.current.latestPanX,
        panY: dragStartRef.current.latestPanY,
      });
    }
    setIsDraggingPan(false);
    setLivePan(null);
    dragStartRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!photo) return;
    e.preventDefault();
    e.stopPropagation();
    onSelect();

    const step = e.deltaY < 0 ? 0.08 : -0.08;
    const nextZoom = Number(Math.max(0.4, Math.min(4.0, photo.zoom + step)).toFixed(2));
    onUpdatePhoto(photo.id, { zoom: nextZoom });
  };

  // Drag & Drop handlers for dropping image files or swapping photos directly into this frame
  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragOverSlot) {
      setIsDragOverSlot(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOverSlot(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOverSlot(false);
    onSelect();

    // Case 1: User dragged image file(s) from their computer directly into this frame
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onDropFilesIntoSlot(globalSlotIndex, e.dataTransfer.files);
      return;
    }

    // Case 2: User dragged a photo from the left sidebar or another frame on the sheet into this frame
    const rawSourceSlot = e.dataTransfer.getData('application/x-labsheet-slot');
    if (rawSourceSlot !== '') {
      const sourceGlobalIdx = Number(rawSourceSlot);
      if (!Number.isNaN(sourceGlobalIdx) && sourceGlobalIdx !== globalSlotIndex) {
        onSwapSlots(sourceGlobalIdx, globalSlotIndex);
      }
    }
  };

  const displayNumber = globalSlotIndex + 1;

  const isDefaultFit =
    photo &&
    Math.abs(photo.zoom - 1) < 0.005 &&
    Math.abs(activePanX) < 0.005 &&
    Math.abs(activePanY) < 0.005;

  const gutterFontPx =
    displayNumber >= 100
      ? Math.min(34, config.colGutterPx * 0.45)
      : displayNumber >= 10
      ? Math.min(44, config.colGutterPx * 0.56)
      : Math.min(52, config.colGutterPx * 0.65);

  const isCompactSlot = slotWidthPx < 175;
  const isTinySlot = slotWidthPx < 120;

  return (
    <>
      <div
        role="region"
        aria-label={`Khung ảnh số ${displayNumber}`}
        data-testid={`sheet-slot-${slotNumber}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onDoubleClick={() => {
          if (photo) onResetFitCenter(photo.id);
        }}
        style={{
          position: 'absolute',
          left: `${slotLeftPx}px`,
          top: `${slotTopPx}px`,
          width: `${slotWidthPx}px`,
          height: `${slotHeightPx}px`,
        }}
        className={`group overflow-hidden select-none transition-shadow ${
          photo ? (isDraggingPan ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-pointer'
        } ${
          isDragOverSlot
            ? 'ring-4 ring-blue-600 z-30'
            : isSelected
            ? 'ring-2 ring-blue-600 z-20'
            : 'hover:ring-1 hover:ring-blue-400/80 z-10'
        }`}
      >
        {/* Hidden file input for replacing or filling this specific slot */}
        <input
          ref={replaceInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onDropFilesIntoSlot(globalSlotIndex, e.target.files);
              e.target.value = '';
            }
          }}
        />

        {photo && transform ? (
          <div className="relative w-full h-full bg-slate-100 overflow-hidden">
            {hasPhotoAdjustments(photo.adjustments) && (
              <svg
                width="0"
                height="0"
                aria-hidden="true"
                className="absolute w-0 h-0 pointer-events-none"
              >
                <defs>
                  <filter
                    id={`photo-adj-${globalSlotIndex}`}
                    colorInterpolationFilters="sRGB"
                  >
                    <feColorMatrix
                      type="matrix"
                      values={formatColorMatrixSvgValues(photo.adjustments)}
                    />
                  </filter>
                </defs>
              </svg>
            )}
            <img
              src={photo.previewUrl || photo.url}
              alt={photo.name}
              decoding="async"
              referrerPolicy="no-referrer"
              draggable={false}
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: `${transform.rawScaledW * previewScale}px`,
                height: `${transform.rawScaledH * previewScale}px`,
                maxWidth: 'none',
                maxHeight: 'none',
                transform: `translate(-50%, -50%) translate(${
                  transform.offsetX * previewScale
                }px, ${transform.offsetY * previewScale}px) rotate(${
                  photo.rotationDeg
                }deg) scaleX(${photo.flipX ? -1 : 1})`,
                transformOrigin: 'center center',
                filter: hasPhotoAdjustments(photo.adjustments)
                  ? `url(#photo-adj-${globalSlotIndex})`
                  : undefined,
                willChange: isDraggingPan ? 'transform' : 'auto',
              }}
              className="pointer-events-none select-none"
            />

            {/* Rule-of-thirds & center alignment crosshair when dragging or enabled */}
            {(isDraggingPan || showGridGuides) && (
              <div className="absolute inset-0 pointer-events-none">
                <div className="w-full h-full grid grid-cols-3 grid-rows-3">
                  <div className="border-r border-b border-white/40" />
                  <div className="border-r border-b border-white/40" />
                  <div className="border-b border-white/40" />
                  <div className="border-r border-b border-white/40" />
                  <div className="border-r border-b border-white/40" />
                  <div className="border-b border-white/40" />
                  <div className="border-r border-white/40" />
                  <div className="border-r border-white/40" />
                  <div />
                </div>
                <div
                  className={`absolute left-1/2 top-0 bottom-0 w-px -translate-x-1/2 ${
                    Math.abs(photo.panX) < 0.005 ? 'bg-emerald-400/90' : 'bg-white/30'
                  }`}
                />
                <div
                  className={`absolute top-1/2 left-0 right-0 h-px -translate-y-1/2 ${
                    Math.abs(photo.panY) < 0.005 ? 'bg-emerald-400/90' : 'bg-white/30'
                  }`}
                />
              </div>
            )}

            {/* Top bar: Slot Info + Drag-to-Swap handle */}
            <div
              className={`absolute top-1 left-1 right-1 flex items-center justify-between gap-1 transition-opacity duration-150 ${
                isSelected || isDraggingPan ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
              }`}
            >
              <span className="px-1.5 py-0.5 text-[10px] font-medium bg-black/70 text-white rounded backdrop-blur-xs tabular-nums whitespace-nowrap pointer-events-none">
                {isTinySlot ? `#${displayNumber}` : `#${displayNumber} · ${Math.round(photo.zoom * 100)}%`}
              </span>

              <div className="flex items-center gap-1">
                {transform.hasWhiteGap && !isCompactSlot && (
                  <span className="px-1.5 py-0.5 text-[10px] font-medium bg-amber-600/95 text-white rounded whitespace-nowrap pointer-events-none">
                    Hở mép
                  </span>
                )}

                {/* Draggable handle to drag this frame's photo onto another frame to swap */}
                <div
                  data-drag-handle="true"
                  draggable={true}
                  title="Kéo nút này thả sang khung khác để đổi vị trí 2 ảnh"
                  aria-label={`Kéo đổi vị trí khung ${displayNumber}`}
                  onDragStart={(e) => {
                    e.stopPropagation();
                    e.dataTransfer.setData(
                      'application/x-labsheet-slot',
                      String(globalSlotIndex)
                    );
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  className="flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium bg-black/75 hover:bg-blue-600 text-white rounded cursor-grab active:cursor-grabbing backdrop-blur-xs whitespace-nowrap"
                >
                  <ArrowLeftRight className="w-3 h-3" />
                  {!isCompactSlot && <span>Kéo đổi ô</span>}
                </div>
              </div>
            </div>

            {/* Bottom floating mini-toolbar on hover or selection */}
            <div
              className={`absolute bottom-1 left-1 right-1 flex items-center justify-between gap-1 transition-opacity duration-150 ${
                isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
              }`}
            >
              <div className="flex items-center gap-0.5 bg-black/75 text-white rounded p-0.5 backdrop-blur-xs">
                <button
                  type="button"
                  aria-label={`Thu nhỏ khung ${displayNumber}`}
                  title="Thu nhỏ"
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdatePhoto(photo.id, {
                      zoom: Number(Math.max(0.4, photo.zoom - 0.1).toFixed(2)),
                    });
                  }}
                  className="p-0.5 sm:p-1 hover:bg-white/20 rounded transition-colors"
                >
                  <ZoomOut className={isCompactSlot ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
                </button>
                <button
                  type="button"
                  aria-label={`Phóng to khung ${displayNumber}`}
                  title="Phóng to"
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdatePhoto(photo.id, {
                      zoom: Number(Math.min(4.0, photo.zoom + 0.1).toFixed(2)),
                    });
                  }}
                  className="p-0.5 sm:p-1 hover:bg-white/20 rounded transition-colors"
                >
                  <ZoomIn className={isCompactSlot ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
                </button>
                <button
                  type="button"
                  aria-label={`Xoay trái khung ${displayNumber}`}
                  title="Xoay trái 90°"
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdatePhoto(photo.id, {
                      rotationDeg: photo.rotationDeg - 90,
                      isAutoRotated: false,
                    });
                  }}
                  className="p-0.5 sm:p-1 hover:bg-white/20 rounded transition-colors"
                >
                  <RotateCcw className={isCompactSlot ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
                </button>
                {!isTinySlot && (
                  <>
                    <button
                      type="button"
                      aria-label={`Xoay phải khung ${displayNumber}`}
                      title="Xoay phải 90°"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdatePhoto(photo.id, {
                          rotationDeg: photo.rotationDeg + 90,
                          isAutoRotated: false,
                        });
                      }}
                      className="p-0.5 sm:p-1 hover:bg-white/20 rounded transition-colors"
                    >
                      <RotateCw className={isCompactSlot ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Lật ngang khung ${displayNumber}`}
                      title="Lật ngang"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdatePhoto(photo.id, { flipX: !photo.flipX });
                      }}
                      className="p-0.5 sm:p-1 hover:bg-white/20 rounded transition-colors"
                    >
                      <FlipHorizontal className={isCompactSlot ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
                    </button>
                  </>
                )}
              </div>

              <button
                type="button"
                aria-label={`Căn giữa mặc định khung ${displayNumber}`}
                title="Tự động Fit giữa khung (Crop đều 2 bên hoặc trên/dưới)"
                onClick={(e) => {
                  e.stopPropagation();
                  onResetFitCenter(photo.id);
                }}
                className={`flex items-center gap-1 px-1.5 py-1 text-[10px] font-medium rounded backdrop-blur-xs transition-colors whitespace-nowrap ${
                  isDefaultFit
                    ? 'bg-black/65 text-white/80 hover:bg-black/80'
                    : 'bg-blue-600 text-white hover:bg-blue-500 shadow-xs'
                }`}
              >
                <Maximize2 className="w-3 h-3" />
                {!isCompactSlot && <span>Fit giữa</span>}
              </button>
            </div>
          </div>
        ) : (
          /* Empty slot dropzone */
          <div
            onClick={() => replaceInputRef.current?.click()}
            className="w-full h-full bg-slate-50 border border-dashed border-slate-300 hover:border-blue-500 hover:bg-blue-50/40 flex flex-col items-center justify-center gap-0.5 text-slate-400 hover:text-blue-600 transition-colors p-1 text-center"
          >
            <Upload className={isCompactSlot ? 'w-3.5 h-3.5' : 'w-5 h-5'} />
            <span className={isCompactSlot ? 'text-[10px] font-semibold' : 'text-xs font-semibold'}>
              {isCompactSlot ? `#${displayNumber}` : `Khung #${displayNumber} trống`}
            </span>
            {!isCompactSlot && (
              <span className="text-[11px] text-slate-400">
                Kéo thả ảnh trực tiếp vào đây hoặc bấm để chọn
              </span>
            )}
          </div>
        )}

        {/* Drag-over overlay when dropping a file or swapping a photo directly into this frame */}
        {isDragOverSlot && (
          <div className="absolute inset-0 bg-blue-600/35 backdrop-blur-[1px] border-2 border-blue-600 flex items-center justify-center p-3 text-center pointer-events-none z-40">
            <div className="bg-slate-900/90 text-white px-3 py-1.5 rounded-lg shadow-md text-xs font-semibold">
              Thả ảnh vào Khung #{displayNumber} để thay đổi
            </div>
          </div>
        )}
      </div>

      {/* Red continuous sequence number in the vertical gutter right next to the bottom-right corner of the cell */}
      {config.showSlotNumbers && (
        <div
          aria-hidden="true"
          data-testid={`slot-gutter-num-${slotNumber}`}
          style={{
            position: 'absolute',
            left: `${(geometry.x + geometry.width) * previewScale}px`,
            top: `${(geometry.y + geometry.height) * previewScale}px`,
            width: `${Math.max(config.colGutterPx, 50) * previewScale}px`,
            transform: 'translateY(-100%)',
            fontSize: `${Math.max(
              displayNumber >= 100 ? 5.5 : displayNumber >= 10 ? 6.5 : 7.5,
              gutterFontPx * previewScale
            ).toFixed(2)}px`,
            lineHeight: 1.05,
          }}
          className="font-semibold text-red-600 text-center select-none pointer-events-none tabular-nums tracking-tighter z-20"
        >
          {displayNumber}
        </div>
      )}
    </>
  );
});


