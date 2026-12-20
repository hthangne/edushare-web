import React, { useState, useEffect } from 'react';
import Modal from './Modal';
import { ChevronLeft, ChevronRight, CheckCircle2 } from 'lucide-react';

export default function LessonPreviewModal({
  open,
  onClose,
  lesson,
  isCompleted,
  onToggleComplete,
}) {
  const [slideIndex, setSlideIndex] = useState(0);

  useEffect(() => {
    if (open) setSlideIndex(0);
  }, [open, lesson?.id]);

  if (!lesson) return null;

  const slides =
    lesson.slides && lesson.slides.length > 0
      ? lesson.slides
      : [
          {
            eyebrow: '01 / Khái niệm cốt lõi',
            heading: `${lesson.title} — Trọng tâm bài giảng và ví dụ ứng dụng thực tế.`,
            body: 'Ví dụ C2C: EduShare kết nối mentor và sinh viên; hỗ trợ mua nhóm, chia sẻ có giới hạn và chuyển nhượng quyền học.',
          },
        ];

  const currentSlide = slides[Math.min(slideIndex, slides.length - 1)];

  return (
    <Modal open={open} onClose={onClose} maxWidth="max-w-[540px]">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11.5px] font-bold tracking-wider uppercase text-[#2563EB]">
          EDUSHARE / NỘI DUNG BÀI GIẢNG
        </p>
        {slides.length > 1 && (
          <span className="text-[12px] font-semibold text-[#64748B] tabular-nums">
            Slide {slideIndex + 1} / {slides.length}
          </span>
        )}
      </div>

      <h2 className="text-[28px] font-extrabold text-[#0F172A] tracking-tight mt-2.5 leading-tight">
        {lesson.title}
      </h2>

      <p className="text-[14.5px] text-[#64748B] mt-2">
        Bản trình chiếu mẫu thay cho video trong prototype.
      </p>

      <div className="mt-6">
        <p className="text-[16px] font-bold text-[#2563EB]">{currentSlide.eyebrow}</p>

        <h3 className="text-[21px] sm:text-[22px] font-bold text-[#0F172A] leading-snug mt-3">
          {currentSlide.heading}
        </h3>

        <p className="text-[14.5px] text-[#64748B] leading-relaxed mt-3.5">
          {currentSlide.body}
        </p>
      </div>

      {slides.length > 1 && (
        <div className="flex items-center justify-between mt-6 pt-4 border-t border-slate-100">
          <button
            type="button"
            disabled={slideIndex === 0}
            onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed text-[13px] font-semibold text-[#0F172A] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" /> Slide trước
          </button>

          <div className="flex items-center gap-1.5">
            {slides.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSlideIndex(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === slideIndex ? 'w-6 bg-[#2563EB]' : 'w-2 bg-slate-200'
                }`}
                aria-label={`Slide ${idx + 1}`}
              />
            ))}
          </div>

          <button
            type="button"
            disabled={slideIndex === slides.length - 1}
            onClick={() => setSlideIndex((i) => Math.min(slides.length - 1, i + 1))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] disabled:opacity-40 disabled:cursor-not-allowed text-[13px] font-semibold text-[#1D4ED8] transition-colors cursor-pointer"
          >
            Slide tiếp <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="mt-6 space-y-2.5">
        {onToggleComplete && (
          <button
            type="button"
            onClick={onToggleComplete}
            className={`w-full h-[46px] rounded-xl text-[14px] font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2 ${
              isCompleted
                ? 'bg-[#ECFDF5] text-[#15803D] hover:bg-[#DCFCE7]'
                : 'bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            {isCompleted ? 'Đã hoàn thành bài học này' : 'Đánh dấu đã hoàn thành bài học'}
          </button>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full h-[50px] rounded-xl bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-[15px] font-bold transition-colors cursor-pointer"
        >
          Đóng bài giảng
        </button>
      </div>
    </Modal>
  );
}
