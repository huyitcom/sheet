import React from 'react';
import {
  Maximize2,
  RotateCcw,
  RotateCw,
  FlipHorizontal,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Crosshair,
  Sliders,
  Crop,
  RefreshCw,
  Sun,
  Contrast,
  Thermometer,
  Droplets,
  CopyCheck,
} from 'lucide-react';
import {
  PhotoAdjustments,
  PhotoItem,
  PhotoSizePresetId,
  PHOTO_SIZE_PRESETS,
  PaperRollWidthCm,
  PAPER_ROLL_WIDTH_OPTIONS,
  MAX_PRINTER_WIDTH_CM,
  SheetConfig,
  SlotGeometry,
  computeCoverTransform,
  computeSheetGeometry,
  getMaxColsForPrinterWidth,
  getOptimalColsForPreset,
  getPhotoSizePreset,
  DEFAULT_SHEET_CONFIG,
  pxToMm,
} from '../utils/sheetLayout';
import {
  DEFAULT_PHOTO_ADJUSTMENTS,
  hasPhotoAdjustments,
  normalizePhotoAdjustments,
} from '../utils/photoAdjustments';

interface FrameInspectorSidebarProps {
  activeTab: 'frame' | 'lab';
  onTabChange: (tab: 'frame' | 'lab') => void;
  selectedSlotNumber: number;
  selectedGlobalSlotIndex: number;
  selectedSlotGeometry: SlotGeometry;
  selectedPhoto: PhotoItem | null;
  config: SheetConfig;
  onSelectPreset: (presetId: PhotoSizePresetId) => void;
  onSelectPaperWidth: (paperWidthCm: PaperRollWidthCm) => void;
  onUpdatePhoto: (photoId: string, patch: Partial<PhotoItem>) => void;
  onApplyAdjustmentsToSheet: (adjustments: PhotoAdjustments) => void;
  onResetFitCenter: (photoId: string) => void;
  onSnapToCoverBounds: (photoId: string) => void;
  onReplaceSlotFiles: (globalSlotIndex: number, files: FileList) => void;
  onUpdateConfig: (patch: Partial<SheetConfig>) => void;
  onResetConfig: () => void;
  onResetAllPhotosFit: () => void;
}

export const FrameInspectorSidebar: React.FC<FrameInspectorSidebarProps> = ({
  activeTab,
  onTabChange,
  selectedGlobalSlotIndex,
  selectedSlotGeometry,
  selectedPhoto,
  config,
  onSelectPreset,
  onSelectPaperWidth,
  onUpdatePhoto,
  onApplyAdjustmentsToSheet,
  onResetFitCenter,
  onSnapToCoverBounds,
  onReplaceSlotFiles,
  onUpdateConfig,
  onResetConfig,
  onResetAllPhotosFit,
}) => {
  const replaceFileInputRef = React.useRef<HTMLInputElement>(null);
  const displaySlotNumber = selectedGlobalSlotIndex + 1;
  const activePreset = getPhotoSizePreset(config.presetId);
  const activePaperWidthCm = config.maxPaperWidthCm ?? MAX_PRINTER_WIDTH_CM;
  const sheetGeom = computeSheetGeometry(config);
  const maxColsAllowed = getMaxColsForPrinterWidth(config, activePaperWidthCm);
  const slotsPerSheet = config.cols * config.rows;

  const photoAdj = normalizePhotoAdjustments(selectedPhoto?.adjustments);
  const isColorAdjusted = hasPhotoAdjustments(photoAdj);

  const updateAdjustment = (key: keyof PhotoAdjustments, value: number) => {
    if (!selectedPhoto) return;
    onUpdatePhoto(selectedPhoto.id, {
      adjustments: {
        ...photoAdj,
        [key]: value,
      },
    });
  };

  const transform = selectedPhoto
    ? computeCoverTransform({
        imgW: selectedPhoto.naturalWidth,
        imgH: selectedPhoto.naturalHeight,
        frameW: selectedSlotGeometry.width,
        frameH: selectedSlotGeometry.height,
        rotationDeg: selectedPhoto.rotationDeg,
        zoom: selectedPhoto.zoom,
        panX: selectedPhoto.panX,
        panY: selectedPhoto.panY,
        clampToCover: config.clampToCover,
        dpi: config.dpi,
      })
    : null;

  return (
    <aside
      aria-label="Bảng điều chỉnh khung ảnh và thông số Lab"
      className="w-80 shrink-0 bg-white border-l border-slate-200 dark:bg-slate-900 dark:border-slate-800 flex flex-col h-full overflow-hidden transition-colors duration-150"
    >
      {/* Hidden input for replacing current slot image */}
      <input
        ref={replaceFileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onReplaceSlotFiles(selectedGlobalSlotIndex, e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Segmented Control Tabs */}
      <div className="p-3 border-b border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-900/70">
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-200/75 dark:bg-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => onTabChange('frame')}
            className={`flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'frame'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Crop className="w-3.5 h-3.5" />
            <span>Khung ảnh #{displaySlotNumber}</span>
          </button>
          <button
            type="button"
            onClick={() => onTabChange('lab')}
            className={`flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'lab'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Thông số Sheet</span>
          </button>
        </div>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {activeTab === 'frame' ? (
          selectedPhoto && transform ? (
            <>
              {/* Selected Photo Summary */}
              <div className="space-y-1.5 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                    Khung số #{displaySlotNumber} ({activePreset.nominalWidthCm} × {activePreset.nominalHeightCm} cm)
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {selectedPhoto.naturalWidth} × {selectedPhoto.naturalHeight} px
                  </span>
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate" title={selectedPhoto.name}>
                  {selectedPhoto.name}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {transform.cropMode === 'crop-horizontal'
                    ? `Ảnh dài hơn tỉ lệ ${activePreset.nominalWidthCm}:${activePreset.nominalHeightCm} → Tự động khít chiều cao ${activePreset.nominalHeightCm}cm và crop đều 2 bên trái/phải.`
                    : transform.cropMode === 'crop-vertical'
                    ? `Ảnh cao hơn tỉ lệ ${activePreset.nominalWidthCm}:${activePreset.nominalHeightCm} → Tự động khít chiều ngang ${activePreset.nominalWidthCm}cm và crop đều trên/dưới.`
                    : `Ảnh đúng tỉ lệ khung ${activePreset.label} chuẩn.`}
                </p>
              </div>

              {/* Primary Reset Fit Center & Replace Photo Buttons */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => onResetFitCenter(selectedPhoto.id)}
                  className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors shadow-xs whitespace-nowrap cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Đặt lại Fit giữa khung (Mặc định)</span>
                </button>

                <button
                  type="button"
                  onClick={() => replaceFileInputRef.current?.click()}
                  className="w-full flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 dark:text-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Đổi ảnh khác vào Khung #{displaySlotNumber}</span>
                </button>

                {transform.hasWhiteGap && (
                  <button
                    type="button"
                    onClick={() => onSnapToCoverBounds(selectedPhoto.id)}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 dark:text-amber-300 dark:bg-amber-950/60 dark:hover:bg-amber-900/60 dark:border-amber-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>Khít mép ảnh (Xóa khoảng hở trắng)</span>
                  </button>
                )}
              </div>

              {/* Zoom Slider */}
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="zoom-slider" className="font-semibold text-slate-700 dark:text-slate-300">
                    Độ phóng đại (Zoom)
                  </label>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {Math.round(selectedPhoto.zoom * 100)}%
                  </span>
                </div>
                <input
                  id="zoom-slider"
                  type="range"
                  min={0.4}
                  max={3.0}
                  step={0.02}
                  value={selectedPhoto.zoom}
                  onChange={(e) =>
                    onUpdatePhoto(selectedPhoto.id, { zoom: Number(e.target.value) })
                  }
                  className="w-full accent-blue-600 cursor-pointer"
                />
                <div className="grid grid-cols-4 gap-1.5">
                  {[0.75, 1.0, 1.25, 1.5].map((z) => (
                    <button
                      key={z}
                      type="button"
                      onClick={() => onUpdatePhoto(selectedPhoto.id, { zoom: z })}
                      className={`py-1 text-xs font-mono rounded border transition-colors tabular-nums cursor-pointer ${
                        Math.abs(selectedPhoto.zoom - z) < 0.02
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:text-white dark:border-blue-500'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-700'
                      }`}
                    >
                      {Math.round(z * 100)}%
                    </button>
                  ))}
                </div>
              </div>

              {/* Pan X & Pan Y Sliders + Directional Pad */}
              <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Vị trí dịch chuyển (Kéo Ngang / Dọc)
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdatePhoto(selectedPhoto.id, { panX: 0, panY: 0 })}
                    className="text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer"
                  >
                    Về tâm (0, 0)
                  </button>
                </div>

                {/* Horizontal Pan X */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                    <label htmlFor="pan-x-slider">Dịch ngang (Trái / Phải)</label>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {transform.appliedPanX > 0 ? '+' : ''}
                      {Math.round(transform.appliedPanX * 100)}%
                    </span>
                  </div>
                  <input
                    id="pan-x-slider"
                    type="range"
                    min={config.clampToCover ? -Math.max(0.01, transform.maxCoverPanX) : -0.75}
                    max={config.clampToCover ? Math.max(0.01, transform.maxCoverPanX) : 0.75}
                    step={0.005}
                    value={transform.appliedPanX}
                    onChange={(e) => {
                      const raw = Number(e.target.value);
                      const nextX = config.clampToCover
                        ? Math.max(-transform.maxCoverPanX, Math.min(transform.maxCoverPanX, raw))
                        : raw;
                      onUpdatePhoto(selectedPhoto.id, { panX: Number(nextX.toFixed(4)) });
                    }}
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>

                {/* Vertical Pan Y */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                    <label htmlFor="pan-y-slider">Dịch dọc (Lên / Xuống)</label>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {transform.appliedPanY > 0 ? '+' : ''}
                      {Math.round(transform.appliedPanY * 100)}%
                    </span>
                  </div>
                  <input
                    id="pan-y-slider"
                    type="range"
                    min={config.clampToCover ? -Math.max(0.01, transform.maxCoverPanY) : -0.75}
                    max={config.clampToCover ? Math.max(0.01, transform.maxCoverPanY) : 0.75}
                    step={0.005}
                    value={transform.appliedPanY}
                    onChange={(e) => {
                      const raw = Number(e.target.value);
                      const nextY = config.clampToCover
                        ? Math.max(-transform.maxCoverPanY, Math.min(transform.maxCoverPanY, raw))
                        : raw;
                      onUpdatePhoto(selectedPhoto.id, { panY: Number(nextY.toFixed(4)) });
                    }}
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>

                {/* Nudge D-Pad */}
                <div className="grid grid-cols-5 gap-1 pt-1">
                  <button
                    type="button"
                    aria-label="Dịch sang trái"
                    onClick={() => {
                      const boundX = config.clampToCover ? transform.maxCoverPanX : 0.85;
                      onUpdatePhoto(selectedPhoto.id, {
                        panX: Number(Math.max(-boundX, transform.appliedPanX - 0.03).toFixed(4)),
                      });
                    }}
                    className="flex items-center justify-center py-1.5 border border-slate-200 rounded hover:bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Dịch lên trên"
                    onClick={() => {
                      const boundY = config.clampToCover ? transform.maxCoverPanY : 0.85;
                      onUpdatePhoto(selectedPhoto.id, {
                        panY: Number(Math.max(-boundY, transform.appliedPanY - 0.03).toFixed(4)),
                      });
                    }}
                    className="flex items-center justify-center py-1.5 border border-slate-200 rounded hover:bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Đưa về chính giữa"
                    onClick={() => onUpdatePhoto(selectedPhoto.id, { panX: 0, panY: 0 })}
                    className="flex items-center justify-center py-1.5 border border-slate-200 rounded hover:bg-slate-50 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Giữa
                  </button>
                  <button
                    type="button"
                    aria-label="Dịch xuống dưới"
                    onClick={() => {
                      const boundY = config.clampToCover ? transform.maxCoverPanY : 0.85;
                      onUpdatePhoto(selectedPhoto.id, {
                        panY: Number(Math.min(boundY, transform.appliedPanY + 0.03).toFixed(4)),
                      });
                    }}
                    className="flex items-center justify-center py-1.5 border border-slate-200 rounded hover:bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Dịch sang phải"
                    onClick={() => {
                      const boundX = config.clampToCover ? transform.maxCoverPanX : 0.85;
                      onUpdatePhoto(selectedPhoto.id, {
                        panX: Number(Math.min(boundX, transform.appliedPanX + 0.03).toFixed(4)),
                      });
                    }}
                    className="flex items-center justify-center py-1.5 border border-slate-200 rounded hover:bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Rotation & Flip Controls */}
              <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Xoay & Lật ảnh</span>
                  <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    Góc: {selectedPhoto.rotationDeg}°
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePhoto(selectedPhoto.id, {
                        rotationDeg: selectedPhoto.rotationDeg - 90,
                        isAutoRotated: false,
                      })
                    }
                    className="flex items-center justify-center gap-1 py-2 px-2 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>-90°</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePhoto(selectedPhoto.id, {
                        rotationDeg: selectedPhoto.rotationDeg + 90,
                        isAutoRotated: false,
                      })
                    }
                    className="flex items-center justify-center gap-1 py-2 px-2 text-xs font-medium border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>+90°</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePhoto(selectedPhoto.id, { flipX: !selectedPhoto.flipX })
                    }
                    className={`flex items-center justify-center gap-1 py-2 px-2 text-xs font-medium border rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      selectedPhoto.flipX
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:text-white dark:border-blue-500'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <FlipHorizontal className="w-3.5 h-3.5" />
                    <span>Lật</span>
                  </button>
                </div>
              </div>

              {/* Basic Photo Light & Color Adjustments (Brightness, Contrast, Color Temperature, Saturation) */}
              <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Chỉnh sáng & màu cơ bản
                  </span>
                  <button
                    type="button"
                    disabled={!isColorAdjusted}
                    onClick={() =>
                      onUpdatePhoto(selectedPhoto.id, {
                        adjustments: { ...DEFAULT_PHOTO_ADJUSTMENTS },
                      })
                    }
                    className="text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Đặt lại màu
                  </button>
                </div>

                {/* Brightness (Sáng / Tối) */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                    <label
                      htmlFor="adj-brightness-slider"
                      className="inline-flex items-center gap-1.5"
                    >
                      <Sun className="w-3.5 h-3.5 text-amber-500" />
                      <span>Độ sáng (Sáng / Tối)</span>
                    </label>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {photoAdj.brightness > 0 ? `+${photoAdj.brightness}` : photoAdj.brightness}
                    </span>
                  </div>
                  <input
                    id="adj-brightness-slider"
                    type="range"
                    min={-50}
                    max={50}
                    step={1}
                    value={photoAdj.brightness}
                    onChange={(e) => updateAdjustment('brightness', Number(e.target.value))}
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>

                {/* Contrast (Tương phản) */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                    <label
                      htmlFor="adj-contrast-slider"
                      className="inline-flex items-center gap-1.5"
                    >
                      <Contrast className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                      <span>Tương phản</span>
                    </label>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {photoAdj.contrast > 0 ? `+${photoAdj.contrast}` : photoAdj.contrast}
                    </span>
                  </div>
                  <input
                    id="adj-contrast-slider"
                    type="range"
                    min={-50}
                    max={50}
                    step={1}
                    value={photoAdj.contrast}
                    onChange={(e) => updateAdjustment('contrast', Number(e.target.value))}
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>

                {/* Color Temperature (Nhiệt độ màu: Lạnh <-> Ấm) */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                    <label
                      htmlFor="adj-temperature-slider"
                      className="inline-flex items-center gap-1.5"
                    >
                      <Thermometer className="w-3.5 h-3.5 text-orange-500" />
                      <span>Nhiệt độ màu</span>
                    </label>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {photoAdj.temperature > 0
                        ? `+${photoAdj.temperature} Ấm`
                        : photoAdj.temperature < 0
                        ? `${photoAdj.temperature} Lạnh`
                        : '0 Chuẩn'}
                    </span>
                  </div>
                  <input
                    id="adj-temperature-slider"
                    type="range"
                    min={-50}
                    max={50}
                    step={1}
                    value={photoAdj.temperature}
                    onChange={(e) => updateAdjustment('temperature', Number(e.target.value))}
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                  <div className="flex items-center justify-between text-[10px] font-medium">
                    <span className="text-sky-600 dark:text-sky-400">Lạnh (Xanh)</span>
                    <span className="h-1 flex-1 mx-2 rounded-full bg-gradient-to-r from-sky-400 via-slate-300 to-amber-400 dark:via-slate-600 opacity-80" />
                    <span className="text-amber-600 dark:text-amber-400">Ấm (Vàng)</span>
                  </div>
                </div>

                {/* Saturation (Độ bão hòa màu) */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                    <label
                      htmlFor="adj-saturation-slider"
                      className="inline-flex items-center gap-1.5"
                    >
                      <Droplets className="w-3.5 h-3.5 text-blue-500" />
                      <span>Độ rực màu</span>
                    </label>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {photoAdj.saturation > 0 ? `+${photoAdj.saturation}` : photoAdj.saturation}
                    </span>
                  </div>
                  <input
                    id="adj-saturation-slider"
                    type="range"
                    min={-50}
                    max={50}
                    step={1}
                    value={photoAdj.saturation}
                    onChange={(e) => updateAdjustment('saturation', Number(e.target.value))}
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>

                {isColorAdjusted && (
                  <button
                    type="button"
                    onClick={() => onApplyAdjustmentsToSheet(photoAdj)}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 dark:text-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <CopyCheck className="w-3.5 h-3.5" />
                    <span>Áp dụng thông số màu này cho cả Tờ</span>
                  </button>
                )}
              </div>

              {/* Real-Time Crop Overhang Metrics */}
              <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                  Thông số phần ảnh bị cắt (Crop 4 cạnh)
                </span>
                <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-200/80 dark:bg-slate-800/70 dark:border-slate-700/80">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Cắt Trái:</span>
                    <span className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                      {transform.croppedLeftMm} mm
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Cắt Phải:</span>
                    <span className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                      {transform.croppedRightMm} mm
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Cắt Trên:</span>
                    <span className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                      {transform.croppedTopMm} mm
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Cắt Dưới:</span>
                    <span className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                      {transform.croppedBottomMm} mm
                    </span>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Khung #{displaySlotNumber} hiện đang trống
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Kéo thả ảnh trực tiếp vào khung #{displaySlotNumber} trên Sheet hoặc bấm nút bên dưới để chọn ảnh.
              </p>
              <button
                type="button"
                onClick={() => replaceFileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors shadow-xs cursor-pointer"
              >
                <span>Chọn ảnh cho Khung #{displaySlotNumber}</span>
              </button>
            </div>
          )
        ) : (
          /* Tab 2: Lab Sheet & Margin Configuration */
          <div className="space-y-4">
            {/* Paper Roll Width Selector (50, 60, 90 cm) */}
            <div className="space-y-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Khổ giấy máy in (Cuộn)
                </h3>
                <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400 tabular-nums">
                  Tối đa {activePaperWidthCm} cm
                </span>
              </div>
              <div
                role="group"
                aria-label="Chọn khổ giấy cuộn máy in"
                className="grid grid-cols-3 gap-1.5"
              >
                {PAPER_ROLL_WIDTH_OPTIONS.map((widthCm) => {
                  const isActive = activePaperWidthCm === widthCm;
                  return (
                    <button
                      key={widthCm}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => onSelectPaperWidth(widthCm)}
                      className={`px-2 py-2 rounded-lg border text-center transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:text-white dark:border-blue-500 shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-700'
                      }`}
                    >
                      <div className="text-xs font-bold tabular-nums leading-tight">
                        Khổ {widthCm}
                      </div>
                      <div
                        className={`text-[10px] tabular-nums mt-0.5 ${
                          isActive
                            ? 'text-slate-300 dark:text-blue-100'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        ≤ {widthCm} cm
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Photo Print Size Presets (6x9, 9x12, 10x15, 13x18, 15x21 cm) */}
            <div className="space-y-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Khổ ảnh trên Sheet
                </h3>
                <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 tabular-nums">
                  Ngang ≤ {activePaperWidthCm} cm
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {PHOTO_SIZE_PRESETS.map((preset) => {
                  const isActive = config.presetId === preset.id;
                  const colsForPaper = getOptimalColsForPreset(
                    preset,
                    activePaperWidthCm,
                    config.dpi,
                    config.leftMarginPx
                  );
                  const count = colsForPaper * preset.defaultRows;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onSelectPreset(preset.id)}
                      className={`px-2 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:text-white dark:border-blue-500 shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-700'
                      }`}
                    >
                      <div className="text-xs font-bold tabular-nums leading-tight">
                        {preset.shortLabel} cm
                      </div>
                      <div
                        className={`text-[10px] tabular-nums mt-0.5 ${
                          isActive
                            ? 'text-slate-300 dark:text-blue-100'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {count} ảnh/tờ
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Live Sheet Dimensions & Printer Width Gauge */}
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 dark:bg-slate-800/70 dark:border-slate-700/80 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Kích thước Sheet in:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                    {sheetGeom.totalWidthCm} × {sheetGeom.totalHeightCm} cm
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  <span>
                    {sheetGeom.totalWidthPx} × {sheetGeom.totalHeightPx} px · {config.dpi} DPI
                  </span>
                  <span>{slotsPerSheet} ảnh/tờ</span>
                </div>
                <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-200 ${
                      sheetGeom.totalWidthCm > activePaperWidthCm
                        ? 'bg-red-600'
                        : 'bg-emerald-600 dark:bg-emerald-500'
                    }`}
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((sheetGeom.totalWidthCm / activePaperWidthCm) * 100)
                      )}%`,
                    }}
                  />
                </div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                  Đang dùng {sheetGeom.totalWidthCm} / {activePaperWidthCm}.0 cm chiều ngang máy in (tối đa {maxColsAllowed} cột cho khổ {activePreset.label}).
                </p>
              </div>
            </div>

            {/* Custom Sheet Grid (Cols x Rows) within Selected Printer Width */}
            <div className="grid grid-cols-2 gap-2.5 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="space-y-1">
                <label
                  htmlFor="sheet-cols-select"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 block"
                >
                  Số cột (≤ {maxColsAllowed})
                </label>
                <select
                  id="sheet-cols-select"
                  value={String(config.cols)}
                  onChange={(e) => onUpdateConfig({ cols: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 dark:bg-slate-800 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {Array.from({ length: maxColsAllowed }, (_, i) => i + 1).map((c) => (
                    <option key={c} value={String(c)}>
                      {c} cột
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="sheet-rows-select"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 block"
                >
                  Số hàng (Dọc)
                </label>
                <select
                  id="sheet-rows-select"
                  value={String(config.rows)}
                  onChange={(e) => onUpdateConfig({ rows: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 dark:bg-slate-800 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((r) => (
                    <option key={r} value={String(r)}>
                      {r} hàng ({config.cols * r} ô)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Numbering Order */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                Thứ tự đánh số và xếp {slotsPerSheet} ảnh
              </label>
              <select
                aria-label={`Thứ tự đánh số và xếp ${slotsPerSheet} ảnh`}
                value={config.numberingOrder}
                onChange={(e) =>
                  onUpdateConfig({
                    numberingOrder: e.target.value as SheetConfig['numberingOrder'],
                  })
                }
                className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 dark:bg-slate-800 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="lab-col-bottom-up">
                  Chuẩn Lab In Cuộn: Xếp theo cột từ dưới lên
                </option>
                <option value="row-top-down">
                  Hàng ngang tiêu chuẩn: Trái sang phải, trên xuống dưới
                </option>
              </select>
            </div>

            {/* 300 DPI Export Print Sharpening (Bicubic Sharper / Unsharp Mask + JPEG 100% 4:4:4) */}
            <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="export-sharpen-select"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Độ nét xuất file JPG (300 DPI)
                </label>
                <span className="text-[11px] font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                  JPEG 100% (4:4:4)
                </span>
              </div>
              <select
                id="export-sharpen-select"
                aria-label="Độ nét xuất file JPG (300 DPI)"
                value={config.exportSharpenMode ?? 'standard'}
                onChange={(e) =>
                  onUpdateConfig({
                    exportSharpenMode: e.target.value as SheetConfig['exportSharpenMode'],
                  })
                }
                className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 dark:bg-slate-800 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="standard">
                  Chuẩn Lab In Cuộn (Bicubic Sharper · Rõ nét tự nhiên)
                </option>
                <option value="high">
                  Siêu nét chi tiết cao (Tăng nét mắt, tóc, thêu áo)
                </option>
                <option value="off">
                  Tắt làm nét bù (Giữ nguyên điểm ảnh gốc)
                </option>
              </select>
            </div>

            {/* Checkboxes */}
            <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.autoRotatePortrait}
                  onChange={(e) => onUpdateConfig({ autoRotatePortrait: e.target.checked })}
                  className="mt-0.5 accent-blue-600 rounded"
                />
                <span className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                  <strong className="text-slate-900 dark:text-slate-100">Tự động xoay ảnh đứng (-90°)</strong> để nằm ngang vừa khít khung {activePreset.nominalWidthCm}×{activePreset.nominalHeightCm}cm
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.clampToCover}
                  onChange={(e) => onUpdateConfig({ clampToCover: e.target.checked })}
                  className="mt-0.5 accent-blue-600 rounded"
                />
                <span className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                  <strong className="text-slate-900 dark:text-slate-100">Khóa biên chống hở trắng</strong> khi kéo ảnh qua lại / lên xuống
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showSlotNumbers}
                  onChange={(e) => onUpdateConfig({ showSlotNumbers: e.target.checked })}
                  className="mt-0.5 accent-blue-600 rounded"
                />
                <span className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                  In số thứ tự màu đỏ liên tục (1, 2, ... 10, 11...) kế bên mỗi khung ảnh
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showLabSideStrip}
                  onChange={(e) => onUpdateConfig({ showLabSideStrip: e.target.checked })}
                  className="mt-0.5 accent-blue-600 rounded"
                />
                <span className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                  In dòng chữ đỏ đường dẫn Lab dọc theo lề phải Sheet
                </span>
              </label>
            </div>

            {/* Gutter & Margin Sliders */}
            <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="col-gutter-slider" className="font-medium text-slate-700 dark:text-slate-300">
                    Lề dọc giữa các cột
                  </label>
                  <span className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                    {config.colGutterPx} px ({pxToMm(config.colGutterPx, config.dpi).toFixed(1)} mm)
                  </span>
                </div>
                <input
                  id="col-gutter-slider"
                  type="range"
                  min={0}
                  max={160}
                  step={2}
                  value={config.colGutterPx}
                  onChange={(e) => onUpdateConfig({ colGutterPx: Number(e.target.value) })}
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="row-gutter-slider" className="font-medium text-slate-700 dark:text-slate-300">
                    Lề ngang giữa các hàng
                  </label>
                  <span className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                    {config.rowGutterPx} px ({pxToMm(config.rowGutterPx, config.dpi).toFixed(1)} mm)
                  </span>
                </div>
                <input
                  id="row-gutter-slider"
                  type="range"
                  min={0}
                  max={80}
                  step={2}
                  value={config.rowGutterPx}
                  onChange={(e) => onUpdateConfig({ rowGutterPx: Number(e.target.value) })}
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="right-strip-slider" className="font-medium text-slate-700 dark:text-slate-300">
                    Độ rộng lề phải Lab
                  </label>
                  <span className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                    {config.rightStripPx} px ({pxToMm(config.rightStripPx, config.dpi).toFixed(1)} mm)
                  </span>
                </div>
                <input
                  id="right-strip-slider"
                  type="range"
                  min={60}
                  max={260}
                  step={5}
                  value={config.rightStripPx}
                  onChange={(e) => onUpdateConfig({ rightStripPx: Number(e.target.value) })}
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>
            </div>

            {/* Lab Side Imprint Template */}
            <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <label htmlFor="lab-path-input" className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                Chuỗi đường dẫn Lab in ở lề phải
              </label>
              <input
                id="lab-path-input"
                type="text"
                value={config.labPathPrefix}
                onChange={(e) => onUpdateConfig({ labPathPrefix: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 dark:bg-slate-800 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {/* Reset actions */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <button
                type="button"
                onClick={onResetAllPhotosFit}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 dark:text-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Căn giữa mặc định tất cả ảnh</span>
              </button>
              <button
                type="button"
                onClick={onResetConfig}
                disabled={
                  config.presetId === DEFAULT_SHEET_CONFIG.presetId &&
                  config.cols === DEFAULT_SHEET_CONFIG.cols &&
                  config.rows === DEFAULT_SHEET_CONFIG.rows &&
                  config.colGutterPx === DEFAULT_SHEET_CONFIG.colGutterPx &&
                  config.rowGutterPx === DEFAULT_SHEET_CONFIG.rowGutterPx &&
                  config.rightStripPx === DEFAULT_SHEET_CONFIG.rightStripPx &&
                  config.numberingOrder === DEFAULT_SHEET_CONFIG.numberingOrder
                }
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50 dark:text-slate-400 dark:hover:text-slate-100 dark:border-slate-700 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Khôi phục 13×18cm mặc định</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
