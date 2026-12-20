import React, { useState } from 'react';
import Modal from './Modal';
import { Download, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function MaterialsModal({ open, onClose, course }) {
  const { showToast } = useApp();
  const [downloadedIds, setDownloadedIds] = useState([]);

  if (!course) return null;

  const handleDownload = (mat) => {
    const content = `EDUSHARE — TÀI LIỆU HỌC TẬP MẪU\nKhóa học: ${course.code} · ${course.title}\nGiảng viên: ${course.instructor}\nTài liệu: ${mat.name}\n\nTóm tắt nội dung:\n${mat.summary}\n`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = mat.name.replace(/\.pdf$/i, '.txt');
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    setDownloadedIds((prev) => (prev.includes(mat.id) ? prev : [...prev, mat.id]));
    showToast(`Đã tải xuống ${mat.name}`, 'success');
  };

  return (
    <Modal open={open} onClose={onClose} maxWidth="max-w-[520px]">
      <p className="text-[11.5px] font-bold tracking-wider uppercase text-[#2563EB]">
        EDUSHARE / TÀI LIỆU HỌC TẬP
      </p>

      <h2 className="text-[28px] font-extrabold text-[#0F172A] tracking-tight mt-2.5">
        Slide &amp; bài tập chương 1
      </h2>

      <p className="text-[14.5px] text-[#64748B] mt-2">
        Tài liệu mẫu dùng để thử thao tác trong prototype.
      </p>

      <div className="mt-6 space-y-2.5">
        {(course.materials || []).map((mat) => {
          const isDone = downloadedIds.includes(mat.id);
          return (
            <button
              key={mat.id}
              type="button"
              onClick={() => handleDownload(mat)}
              className="w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-transparent hover:border-blue-200 text-left transition-all cursor-pointer group"
            >
              <div className="min-w-0">
                <p className="text-[15.5px] font-medium text-[#0F172A] group-hover:text-[#1D4ED8] truncate">
                  {mat.name}
                </p>
                <p className="text-[12px] text-[#64748B] mt-0.5">{mat.size}</p>
              </div>
              {isDone ? (
                <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#15803D] shrink-0">
                  <CheckCircle2 className="w-4 h-4" /> Đã tải
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#2563EB] shrink-0 opacity-80 group-hover:opacity-100">
                  <Download className="w-4 h-4" /> Tải
                </span>
              )}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onClose}
        className="w-full h-[50px] mt-6 rounded-xl bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-[15px] font-bold transition-colors cursor-pointer"
      >
        Đóng tài liệu
      </button>
    </Modal>
  );
}
