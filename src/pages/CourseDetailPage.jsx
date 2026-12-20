import React, { useState } from 'react';
import { Play, Check, Star, ChevronDown, ChevronUp } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatVND } from '../data/initialData';
import LessonPreviewModal from '../components/LessonPreviewModal';

export default function CourseDetailPage() {
  const { state, selectedCourseId, navigate, getPlanLimits } = useApp();
  const course = state.courses.find((c) => c.id === selectedCourseId) || state.courses[0];
  const enrollment = state.enrollmentsByCourse?.[course.id];
  const limits = getPlanLimits();

  const [purchaseMode, setPurchaseMode] = useState('group'); // 'group' | 'individual'
  const [activeTab, setActiveTab] = useState('syllabus'); // 'syllabus' | 'overview' | 'reviews'
  const [expandedChapterId, setExpandedChapterId] = useState(null);
  const [previewLesson, setPreviewLesson] = useState(null);

  const savingsPerPerson = course.individualPrice - course.groupPrice;
  const totalGroupPrice = course.groupPrice * course.groupSize;
  const firstLesson = course.chapters?.[0]?.lessons?.[0] || {
    id: `${course.id}-trailer`,
    title: course.title,
    slides: [
      {
        eyebrow: '01 / Giới thiệu khóa học',
        heading: course.trailerTagline,
        body: course.instructorBio,
      },
    ],
  };

  const handleProceedCheckout = () => {
    navigate('checkout', { courseId: course.id, mode: purchaseMode });
  };

  return (
    <main className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-[13px] text-[#64748B] mb-5">
        <button
          type="button"
          onClick={() => navigate('explore')}
          className="hover:text-[#2563EB] cursor-pointer"
        >
          Khám phá
        </button>
        <span>/</span>
        <span>{course.school}</span>
        <span>/</span>
        <span className="text-[#475569] font-medium">{course.code}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Main Content */}
        <div className="lg:col-span-8">
          {/* Course Badges */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] text-[12px] font-bold">
              {course.code}
            </span>
            <span className="px-3 py-1 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] text-[12px] font-semibold">
              {course.schoolFull}
            </span>
          </div>

          <h1 className="text-[30px] sm:text-[36px] font-extrabold text-[#0F172A] leading-[1.18] tracking-tight mt-3.5 whitespace-pre-line">
            {course.fullTitle}
          </h1>

          <div className="flex flex-wrap items-center gap-2 text-[13.5px] text-[#64748B] mt-3">
            <span>{course.instructor}</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <Star className="w-3.5 h-3.5 fill-slate-500 text-slate-500" />
              <strong className="text-[#475569] font-semibold">{course.rating}</strong> ({course.reviewCount} đánh giá)
            </span>
            <span>·</span>
            <span>{course.studentCount.toLocaleString('vi-VN')} sinh viên</span>
          </div>

          {/* Dark Trailer Video Box */}
          <div className="mt-5 rounded-[22px] bg-[#132347] text-white px-6 py-12 sm:py-16 flex flex-col items-center justify-center text-center shadow-md relative overflow-hidden">
            <span className="px-3.5 py-1.5 rounded-lg bg-white/95 text-[#1E40AF] text-[11px] font-extrabold tracking-wider uppercase">
              TRAILER KHÓA HỌC
            </span>

            <button
              type="button"
              onClick={() => setPreviewLesson(firstLesson)}
              className="mt-5 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-blue-50 text-[#1D4ED8] text-[14px] font-bold shadow-sm transition-all cursor-pointer active:scale-[0.98]"
            >
              <Play className="w-4 h-4 fill-[#1D4ED8]" />
              <span>Xem trailer · {course.trailerDuration}</span>
            </button>

            <p className="text-[14.5px] text-blue-100/90 mt-5 max-w-md">
              {course.trailerTagline}
            </p>
          </div>

          {/* Tabs */}
          <div className="mt-6 flex items-center gap-6 border-b border-slate-200/80">
            {[
              { id: 'syllabus', label: 'Lộ trình bài giảng' },
              { id: 'overview', label: 'Tổng quan' },
              { id: 'reviews', label: `Đánh giá (${course.reviewCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`pb-3 text-[14.5px] transition-colors relative cursor-pointer ${
                  activeTab === tab.id
                    ? 'text-[#2563EB] font-bold'
                    : 'text-[#64748B] font-medium hover:text-[#0F172A]'
                }`}
              >
                {tab.label}
                {activeTab === tab.id && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-full bg-[#2563EB]" />
                )}
              </button>
            ))}
          </div>

          {/* Tab Panel: Syllabus */}
          {activeTab === 'syllabus' && (
            <div className="mt-5">
              <h2 className="text-[19px] font-extrabold text-[#0F172A]">Lộ trình khóa học</h2>
              <p className="text-[13px] text-[#64748B] mt-1">
                {course.chapterCount} chương · {course.lessonCount} bài học · {course.totalHours} · Cập nhật {course.semester}
              </p>

              <div className="mt-4 space-y-3">
                {course.chapters.map((ch) => {
                  const isOpen = expandedChapterId === ch.id;
                  return (
                    <div
                      key={ch.id}
                      className="bg-white rounded-2xl border border-slate-200/75 overflow-hidden shadow-2xs"
                    >
                      <div className="px-5 py-4 flex items-center justify-between gap-4">
                        <button
                          type="button"
                          onClick={() => setExpandedChapterId(isOpen ? null : ch.id)}
                          className="flex items-center gap-3.5 text-left flex-1 cursor-pointer"
                        >
                          <span className="text-[14px] font-bold text-[#0F172A] tabular-nums">
                            {ch.number}
                          </span>
                          <span className="text-[15px] font-bold text-[#0F172A]">{ch.title}</span>
                          {isOpen ? (
                            <ChevronUp className="w-4 h-4 text-[#64748B]" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-[#64748B]" />
                          )}
                        </button>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-[13px] text-[#64748B] hidden sm:inline">{ch.meta}</span>
                          {ch.previewable && (
                            <button
                              type="button"
                              onClick={() => setPreviewLesson(ch.lessons[0] || firstLesson)}
                              className="px-3.5 py-2 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] text-[13px] font-bold transition-colors cursor-pointer"
                            >
                              Học thử
                            </button>
                          )}
                        </div>
                      </div>

                      {isOpen && (
                        <div className="px-5 pb-4 pt-1 border-t border-slate-100 space-y-2">
                          {ch.lessons.map((lesson) => (
                            <div
                              key={lesson.id}
                              className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] text-[13.5px]"
                            >
                              <span className="text-[#334155] font-medium">
                                {lesson.number}. {lesson.title}
                              </span>
                              <div className="flex items-center gap-3">
                                <span className="text-[#64748B] tabular-nums">{lesson.duration}</span>
                                {ch.previewable && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewLesson(lesson)}
                                    className="text-[12px] font-semibold text-[#2563EB] hover:underline cursor-pointer"
                                  >
                                    Xem thử
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tab Panel: Overview */}
          {activeTab === 'overview' && (
            <div className="mt-5 edu-card p-6 space-y-3">
              <h2 className="text-[18px] font-extrabold text-[#0F172A]">Bạn sẽ đạt được gì?</h2>
              <ul className="space-y-2.5">
                {course.overview.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-[14.5px] text-[#334155]">
                    <Check className="w-4 h-4 text-[#16A34A] mt-1 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Tab Panel: Reviews */}
          {activeTab === 'reviews' && (
            <div className="mt-5 space-y-3">
              {course.reviews.length === 0 ? (
                <div className="edu-card p-6 text-[14px] text-[#64748B]">
                  Chưa có đánh giá nào cho khóa học mới này.
                </div>
              ) : (
                course.reviews.map((rev) => (
                  <div key={rev.id} className="edu-card p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[14.5px] font-bold text-[#0F172A]">{rev.author}</p>
                        <p className="text-[12px] text-[#64748B]">{rev.school}</p>
                      </div>
                      <span className="text-[12px] text-[#64748B]">{rev.date}</span>
                    </div>
                    <p className="text-[14px] text-[#334155] mt-2.5 leading-relaxed">{rev.content}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {/* About Mentor */}
          <section className="mt-8">
            <h2 className="text-[17px] font-extrabold text-[#0F172A]">Về mentor</h2>
            <p className="text-[14px] text-[#64748B] leading-relaxed mt-2">
              {course.instructorBio}
            </p>
          </section>
        </div>

        {/* Right Sticky Pricing Card */}
        <aside className="lg:col-span-4 lg:sticky lg:top-[92px]">
          <div className="edu-card p-6 sm:p-7">
            <span className="inline-block px-3 py-1 rounded-lg bg-[#FFF7ED] text-[#C2410C] text-[11px] font-extrabold tracking-wider uppercase">
              MUA CHUNG, HỌC HIỆU QUẢ
            </span>

            <h2 className="text-[20px] font-extrabold text-[#0F172A] mt-3.5">
              Chọn cách học của bạn
            </h2>

            {/* Option 1: Individual */}
            <button
              type="button"
              onClick={() => setPurchaseMode('individual')}
              className={`w-full text-left mt-4 p-4 rounded-2xl border-2 transition-all cursor-pointer ${
                purchaseMode === 'individual'
                  ? 'border-[#2563EB] bg-[#EFF6FF]/60'
                  : 'border-transparent bg-[#F8FAFC] hover:border-slate-200'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                    purchaseMode === 'individual' ? 'border-[#2563EB]' : 'border-slate-400'
                  }`}
                >
                  {purchaseMode === 'individual' && (
                    <span className="w-2 h-2 rounded-full bg-[#2563EB]" />
                  )}
                </span>
                <span className="text-[14px] font-bold text-[#0F172A]">Mua cá nhân</span>
              </div>
              <p className="text-[24px] font-extrabold text-[#0F172A] mt-2 tabular-nums">
                {formatVND(course.individualPrice)}
              </p>
            </button>

            {/* Option 2: Group 3 */}
            <button
              type="button"
              onClick={() => setPurchaseMode('group')}
              className={`w-full text-left mt-3 p-4 rounded-2xl border-2 transition-all cursor-pointer ${
                purchaseMode === 'group'
                  ? 'border-[#2563EB] bg-[#EFF6FF]/70'
                  : 'border-transparent bg-[#F8FAFC] hover:border-slate-200'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                    purchaseMode === 'group' ? 'border-[#2563EB]' : 'border-slate-400'
                  }`}
                >
                  {purchaseMode === 'group' && (
                    <span className="w-2 h-2 rounded-full bg-[#2563EB]" />
                  )}
                </span>
                <span className="text-[14px] font-bold text-[#1D4ED8]">
                  Mua nhóm {course.groupSize} người
                </span>
              </div>
              <p className="text-[24px] font-extrabold text-[#1D4ED8] mt-2 tabular-nums">
                {formatVND(course.groupPrice)}{' '}
                <span className="text-[18px] font-bold">/ người</span>
              </p>
              <span className="inline-block mt-2.5 px-2.5 py-1 rounded-lg bg-[#DCFCE7] text-[#15803D] text-[12px] font-bold">
                Tiết kiệm {formatVND(savingsPerPerson)} · {course.discountPercent}%
              </span>
            </button>

            {/* Primary Orange CTA */}
            <button
              type="button"
              onClick={handleProceedCheckout}
              className="w-full h-[50px] mt-5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] active:scale-[0.99] text-[#0F172A] text-[15px] font-bold transition-all cursor-pointer shadow-xs"
            >
              Mua khóa học
            </button>

            {enrollment?.isActive && !enrollment?.isPassed && (
              <button
                type="button"
                onClick={() => navigate('learning', { courseId: course.id })}
                className="w-full h-[42px] mt-2.5 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] text-[13.5px] font-semibold transition-colors cursor-pointer"
              >
                Đã sở hữu · Vào không gian học tập
              </button>
            )}

            {/* Feature Checklist */}
            <ul className="mt-5 space-y-2.5 text-[13.5px] text-[#475569]">
              <li className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-[#64748B] shrink-0" />
                <span>Truy cập trọn bộ {course.lessonCount} bài giảng</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-[#64748B] shrink-0" />
                <span>
                  Share ID: tối đa {limits.maxSlots} bạn / {limits.maxMinutes === 60 ? '1 giờ' : '2 giờ'}
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-[#64748B] shrink-0" />
                <span>Được Pass sau khi hoàn thành</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-[#64748B] shrink-0" />
                <span>Slide &amp; đề thi thử đính kèm</span>
              </li>
            </ul>

            <p className="text-[12px] text-[#64748B] leading-relaxed mt-5 pt-4 border-t border-slate-100">
              {purchaseMode === 'group'
                ? `Nhóm ${course.groupSize} người · Tổng thanh toán ${formatVND(totalGroupPrice)}. Mỗi thành viên nhận quyền học riêng.`
                : `Thanh toán cá nhân ${formatVND(course.individualPrice)}. Quyền học kích hoạt ngay sau khi thanh toán.`}
            </p>
          </div>
        </aside>
      </div>

      {/* Preview Lesson Modal */}
      <LessonPreviewModal
        open={Boolean(previewLesson)}
        onClose={() => setPreviewLesson(null)}
        lesson={previewLesson}
      />
    </main>
  );
}
