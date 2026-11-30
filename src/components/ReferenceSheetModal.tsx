import React from 'react';
import { X, CheckCircle2 } from 'lucide-react';

interface ReferenceSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ReferenceSheetModal: React.FC<ReferenceSheetModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="So sánh với mẫu Sheet 13x18cm chuẩn Lab"
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Mẫu Sheet 13×18cm Chuẩn Lab In Cuộn (9 Ảnh / Tờ)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Kích thước gốc: 6675 × 4624 px (300 DPI) · Mỗi khung ảnh: 2115 × 1535 px (~18 × 13 cm)
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng cửa sổ mẫu chuẩn"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-700 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong>Đánh số 1→9 chuẩn Lab:</strong> Xếp theo từng cột từ dưới lên (Cột 1: 1-2-3, Cột 2: 4-5-6, Cột 3: 7-8-9).
              </span>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong>Tự động Fit giữa khung:</strong> Ảnh dài quá tự crop đều 2 bên trái/phải; ảnh cao quá tự crop đều trên/dưới.
              </span>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong>Tự xoay ảnh đứng (-90°):</strong> Các ảnh dọc (như ô số 2, 3, 6) tự động xoay ngang vừa khít khổ 13×18cm.
              </span>
            </div>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-100 p-2">
            <img
              src="/assets/aistudio/0005__1__e30db57c.jpg"
              alt="Mẫu sheet 13x18cm 9 ảnh chuẩn Lab"
              referrerPolicy="no-referrer"
              className="w-full h-auto rounded-lg shadow-xs"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
