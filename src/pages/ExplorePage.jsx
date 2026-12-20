import React, { useState, useMemo } from 'react';
import { Search, Check, Star, ChevronDown, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatVND } from '../data/initialData';
import Modal from '../components/Modal';

const BANNER_STYLES = {
  blue: {
    bg: 'bg-[#DCEBFF]',
    code: 'text-[#1D4ED8]',
    label: 'text-[#1D4ED8]',
  },
  purple: {
    bg: 'bg-[#EAE6FF]',
    code: 'text-[#1D4ED8]',
    label: 'text-[#1D4ED8]',
  },
  mint: {
    bg: 'bg-[#CCF7EC]',
    code: 'text-[#1D4ED8]',
    label: 'text-[#1D4ED8]',
  },
  amber: {
    bg: 'bg-[#FEF3C7]',
    code: 'text-[#B45309]',
    label: 'text-[#B45309]',
  },
};

export default function ExplorePage() {
  const { state, navigate } = useApp();

  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [schoolFilter, setSchoolFilter] = useState('HCMUT');
  const [codeFilter, setCodeFilter] = useState('Tất cả');
  const [priceFilter, setPriceFilter] = useState('all'); // 'all' | '200-500' | 'under-300'
  const [sharePassOnly, setSharePassOnly] = useState(true);

  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [otherCoursesModalOpen, setOtherCoursesModalOpen] = useState(false);

  // Draft values inside Filter Modal
  const [draftSchool, setDraftSchool] = useState('HCMUT');
  const [draftCode, setDraftCode] = useState('CO3027');
  const [draftPrice, setDraftPrice] = useState('200-500');
  const [draftSharePass, setDraftSharePass] = useState(true);

  const openFilterModal = () => {
    setDraftSchool(schoolFilter);
    setDraftCode(codeFilter === 'Tất cả' ? 'CO3027' : codeFilter);
    setDraftPrice(priceFilter === 'all' ? '200-500' : priceFilter);
    setDraftSharePass(sharePassOnly);
    setFilterModalOpen(true);
  };

  const handleApplyFilterModal = () => {
    setSchoolFilter(draftSchool);
    setCodeFilter(draftCode);
    setPriceFilter(draftPrice);
    setSharePassOnly(draftSharePass);
    if (draftCode !== 'Tất cả') {
      setAppliedQuery(draftCode);
      setSearchInput(draftCode);
    } else {
      setAppliedQuery('');
      setSearchInput('');
    }
    setFilterModalOpen(false);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    if (!trimmed) {
      // Quick demo behavior matching 02b mockup if user clicks "Tìm khóa học" immediately
      setSearchInput('CO3027');
      setAppliedQuery('CO3027');
      return;
    }
    setAppliedQuery(trimmed);
  };

  const handleClearFilters = () => {
    setSearchInput('');
    setAppliedQuery('');
    setSchoolFilter('HCMUT');
    setCodeFilter('Tất cả');
    setPriceFilter('all');
    setSharePassOnly(true);
  };

  const uniqueSchools = useMemo(() => {
    const set = new Set(state.courses.map((c) => c.school));
    return ['Tất cả', ...Array.from(set)];
  }, [state.courses]);

  const uniqueCodes = useMemo(() => {
    const set = new Set(state.courses.map((c) => c.code));
    return ['Tất cả', ...Array.from(set)];
  }, [state.courses]);

  const filteredCourses = useMemo(() => {
    const q = appliedQuery.trim().toLowerCase();
    return state.courses.filter((c) => {
      if (schoolFilter !== 'Tất cả' && c.school !== schoolFilter) return false;
      if (codeFilter !== 'Tất cả' && c.code !== codeFilter) return false;
      if (priceFilter === 'under-300' && c.groupPrice > 300000) return false;
      if (priceFilter === '200-500' && (c.individualPrice < 200000 || c.individualPrice > 500000)) return false;
      if (sharePassOnly && !c.supportsPass) return false;
      if (q) {
        const hay = `${c.code} ${c.title} ${c.school} ${c.instructor} ${c.categoryLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.courses, appliedQuery, schoolFilter, codeFilter, priceFilter, sharePassOnly]);

  const isFiltered = Boolean(appliedQuery) || codeFilter !== 'Tất cả' || priceFilter !== 'all' || schoolFilter !== 'HCMUT';

  return (
    <main className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Hero Banner */}
      <section className="rounded-[24px] bg-[#EFF6FF]/75 border border-blue-100/80 p-6 sm:p-9 lg:p-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-center">
          {/* Left Hero + Search */}
          <div className="lg:col-span-8">
            <p className="text-[11.5px] font-bold tracking-wider uppercase text-[#1D4ED8]">
              HỌC KỲ MỚI · CƠ HỘI MỚI
            </p>

            <h1 className="text-[34px] sm:text-[42px] font-extrabold text-[#0F172A] leading-[1.15] tracking-tight mt-3">
              Đúng môn bạn cần.
              <br />
              Đúng giá sinh viên.
            </h1>

            <p className="text-[15px] text-[#64748B] mt-3.5">
              Tìm theo mã môn, tên khóa học hoặc trường đại học.
            </p>

            <form
              onSubmit={handleSearchSubmit}
              className="mt-6 bg-white rounded-2xl p-2 border border-slate-200/80 shadow-xs flex items-center gap-2"
            >
              <div className="pl-3 text-[#64748B] shrink-0">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={searchInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchInput(val);
                  if (val === '') {
                    setAppliedQuery('');
                    setCodeFilter('Tất cả');
                  }
                }}
                placeholder="CO3027 · Thương mại điện tử"
                className="w-full h-[42px] bg-transparent text-[14.5px] text-[#0F172A] placeholder:text-[#475569]/80 focus:outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                  aria-label="Xóa tìm kiếm"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="submit"
                className="px-5 h-[42px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Tìm khóa học
              </button>
            </form>
          </div>

          {/* Right Promo Card */}
          <div className="lg:col-span-4">
            <div
              onClick={() => navigate('detail', { courseId: 'co3027' })}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && navigate('detail', { courseId: 'co3027' })}
              className="rounded-[20px] bg-gradient-to-br from-[#1E40AF] to-[#1D4ED8] text-white p-7 shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all cursor-pointer"
            >
              <h2 className="text-[24px] font-extrabold leading-snug">
                Cùng học.
                <br />
                Chia nhỏ chi phí.
              </h2>

              <span className="inline-block mt-4 px-3 py-1 rounded-lg bg-white text-[#1E40AF] text-[11.5px] font-extrabold tracking-wide uppercase">
                TIẾT KIỆM ĐẾN 30%
              </span>

              <p className="text-[13.5px] text-blue-100/90 mt-4">
                Tạo nhóm 3 người và bắt đầu ngay.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Pills Bar */}
      <section className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openFilterModal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-slate-200/80 hover:border-blue-300 text-[13px] font-semibold text-[#0F172A] shadow-2xs transition-colors cursor-pointer"
          >
            <span>Trường: {schoolFilter}</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
          </button>

          <button
            type="button"
            onClick={openFilterModal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-slate-200/80 hover:border-blue-300 text-[13px] font-semibold text-[#0F172A] shadow-2xs transition-colors cursor-pointer"
          >
            <span>Mã môn: {codeFilter}</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
          </button>

          <button
            type="button"
            onClick={openFilterModal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-slate-200/80 hover:border-blue-300 text-[13px] font-semibold text-[#0F172A] shadow-2xs transition-colors cursor-pointer"
          >
            <span>
              {priceFilter === 'all'
                ? 'Mức giá'
                : priceFilter === 'under-300'
                ? 'Dưới 300k'
                : '200k – 500k'}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
          </button>

          <button
            type="button"
            onClick={openFilterModal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-slate-200/80 hover:border-blue-300 text-[13px] font-semibold text-[#0F172A] shadow-2xs transition-colors cursor-pointer"
          >
            <span>Hỗ trợ Share / Pass</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
          </button>

          {isFiltered && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="px-3.5 py-2 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] text-[12.5px] font-semibold transition-colors cursor-pointer"
            >
              Xem tất cả
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOtherCoursesModalOpen(true)}
          className="text-[13px] font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
        >
          Xem nhanh khóa học khác
        </button>
      </section>

      {/* Section Heading */}
      <div className="mt-7 flex items-baseline justify-between gap-4">
        <h2 className="text-[22px] font-extrabold text-[#0F172A] tracking-tight">
          {appliedQuery
            ? `Kết quả ${appliedQuery.toUpperCase()} · ${filteredCourses.length} khóa học`
            : 'Khóa học dành cho bạn'}
        </h2>
        <span className="text-[13px] font-medium text-[#64748B]">
          {schoolFilter === 'Tất cả' ? 'Tất cả trường' : schoolFilter} / Học kỳ 261
        </span>
      </div>

      {/* Course Cards Grid */}
      {filteredCourses.length === 0 ? (
        <div className="edu-card mt-5 p-12 text-center">
          <p className="text-[17px] font-bold text-[#0F172A]">Không tìm thấy khóa học phù hợp</p>
          <p className="text-[14px] text-[#64748B] mt-1.5">
            Thử đổi bộ lọc trường đại học hoặc tìm theo mã môn như CO3027, CO2003, MT1003.
          </p>
          <button
            type="button"
            onClick={handleClearFilters}
            className="mt-5 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold transition-colors cursor-pointer"
          >
            Đặt lại bộ lọc
          </button>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourses.map((course) => {
            const theme = BANNER_STYLES[course.bannerTheme] || BANNER_STYLES.blue;
            const enrollment = state.enrollmentsByCourse?.[course.id];
            return (
              <article
                key={course.id}
                className="edu-card overflow-hidden flex flex-col hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200"
              >
                {/* Pastel Header */}
                <div className={`${theme.bg} px-6 pt-5 pb-6`}>
                  <p className={`text-[11px] font-bold tracking-wider uppercase ${theme.label}`}>
                    {course.categoryLabel}
                  </p>
                  <p className={`text-[32px] font-extrabold tracking-tight mt-2 ${theme.code}`}>
                    {course.code}
                  </p>
                  <p className={`text-[11px] font-semibold tracking-wider uppercase mt-2.5 opacity-85 ${theme.label}`}>
                    {course.school} &nbsp;/&nbsp; {course.subtitleTag}
                  </p>
                </div>

                {/* Body */}
                <div className="p-6 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ECFDF5] text-[#15803D] text-[12px] font-semibold">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      Share {course.shareSlots} slot · {course.supportsPass ? 'Hỗ trợ Pass' : 'Không Pass'}
                    </span>

                    {enrollment?.isActive && !enrollment?.isPassed && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#1D4ED8]">
                        Đã sở hữu
                      </span>
                    )}
                    {enrollment?.isPassed && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-[#64748B]">
                        Đã Pass
                      </span>
                    )}
                  </div>

                  <h3 className="text-[18px] font-extrabold text-[#0F172A] mt-3.5 leading-snug">
                    {course.title}
                  </h3>

                  <p className="text-[13.5px] text-[#64748B] mt-1">{course.instructor}</p>

                  <div className="flex items-center gap-1.5 text-[13px] text-[#64748B] mt-3">
                    <Star className="w-3.5 h-3.5 fill-slate-500 text-slate-500" />
                    <span className="font-semibold text-[#475569]">{course.rating}</span>
                    <span>·</span>
                    <span>{course.reviewCount} đánh giá</span>
                    <span>·</span>
                    <span>{course.lessonCount} bài học</span>
                  </div>

                  {/* Pricing */}
                  <div className="mt-5 pt-1 flex items-baseline justify-between gap-2">
                    <span className="text-[22px] font-extrabold text-[#1D4ED8] tabular-nums">
                      {formatVND(course.groupPrice)}
                    </span>
                    <span className="text-[14px] text-[#64748B] tabular-nums">
                      {formatVND(course.individualPrice)}
                    </span>
                  </div>

                  <p className="text-[12.5px] font-medium text-[#15803D] mt-1">
                    / người khi mua nhóm {course.groupSize} · Tiết kiệm {course.discountPercent}%
                  </p>

                  <button
                    type="button"
                    onClick={() => navigate('detail', { courseId: course.id })}
                    className="w-full h-[46px] mt-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold transition-colors cursor-pointer"
                  >
                    Xem khóa học
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Trust Footer Strip */}
      <section className="mt-8 bg-white rounded-2xl border border-slate-200/75 px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-[13.5px] font-medium text-[#64748B]">
        <div className="flex items-center gap-2">
          <Check className="w-4 h-4 text-[#64748B]" />
          <span>Xác thực sinh viên</span>
        </div>
        <div className="flex items-center gap-2">
          <Check className="w-4 h-4 text-[#64748B]" />
          <span>Thanh toán an toàn</span>
        </div>
        <div className="flex items-center gap-2">
          <Check className="w-4 h-4 text-[#64748B]" />
          <span>Chia sẻ hợp pháp</span>
        </div>
      </section>

      {/* Filter Modal (Screen: Bộ lọc khóa học.png) */}
      <Modal
        open={filterModalOpen}
        onClose={() => setFilterModalOpen(false)}
        maxWidth="max-w-[460px]"
      >
        <h2 className="text-[26px] font-extrabold text-[#0F172A] tracking-tight">
          Tìm đúng khóa học của bạn
        </h2>

        <div className="mt-5 space-y-4">
          <div>
            <label className="block text-[13px] font-bold text-[#475569] mb-1.5">
              Trường đại học
            </label>
            <select
              value={draftSchool}
              onChange={(e) => setDraftSchool(e.target.value)}
              className="w-full h-[46px] px-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-[14.5px] font-medium text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
            >
              {uniqueSchools.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[13px] font-bold text-[#475569] mb-1.5">Mã môn</label>
            <select
              value={draftCode}
              onChange={(e) => setDraftCode(e.target.value)}
              className="w-full h-[46px] px-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-[14.5px] font-medium text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
            >
              {uniqueCodes.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[13px] font-bold text-[#475569] mb-1.5">
              Khoảng giá
            </label>
            <select
              value={draftPrice}
              onChange={(e) => setDraftPrice(e.target.value)}
              className="w-full h-[46px] px-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-[14.5px] font-medium text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
            >
              <option value="200-500">200.000đ – 500.000đ</option>
              <option value="under-300">Dưới 300.000đ / người</option>
              <option value="all">Tất cả mức giá</option>
            </select>
          </div>

          <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={draftSharePass}
              onChange={(e) => setDraftSharePass(e.target.checked)}
              className="w-4 h-4 rounded accent-[#2563EB]"
            />
            <span className="text-[14.5px] text-[#475569] font-medium">
              Hỗ trợ Share ID và Pass
            </span>
          </label>
        </div>

        <p className="text-[13.5px] text-[#64748B] mt-5">
          Chọn tiêu chí để lọc chính xác khóa học theo trường và mã môn của bạn.
        </p>

        <div className="mt-6 space-y-3">
          <button
            type="button"
            onClick={handleApplyFilterModal}
            className="w-full h-[48px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[15px] font-bold transition-colors cursor-pointer"
          >
            Áp dụng bộ lọc
          </button>
          <button
            type="button"
            onClick={() => setFilterModalOpen(false)}
            className="w-full h-[48px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[15px] font-bold transition-colors cursor-pointer"
          >
            Đóng bộ lọc
          </button>
        </div>
      </Modal>

      {/* Other Courses Quick View Modal (Screen: Khóa học khác.png) */}
      <Modal
        open={otherCoursesModalOpen}
        onClose={() => setOtherCoursesModalOpen(false)}
        maxWidth="max-w-[460px]"
      >
        <h2 className="text-[26px] font-extrabold text-[#0F172A] tracking-tight">
          Khám phá thêm khóa học
        </h2>

        <div className="mt-5 space-y-3.5">
          {state.courses
            .filter((c) => c.id !== 'co3027')
            .map((course) => (
              <button
                key={course.id}
                type="button"
                onClick={() => {
                  setOtherCoursesModalOpen(false);
                  navigate('detail', { courseId: course.id });
                }}
                className="w-full text-left p-3.5 rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
              >
                <p className="text-[15.5px] font-semibold text-[#0F172A]">
                  {course.code} · {course.title}
                </p>
                <p className="text-[14px] text-[#64748B] mt-0.5">
                  {formatVND(course.groupPrice)} / người khi mua nhóm
                </p>
              </button>
            ))}
        </div>

        <p className="text-[13.5px] text-[#64748B] mt-5">
          Luồng mua mẫu trong bản trình bày sử dụng CO3027 — bạn cũng có thể nhấn vào bất kỳ khóa học nào ở trên để xem chi tiết.
        </p>

        <button
          type="button"
          onClick={() => setOtherCoursesModalOpen(false)}
          className="w-full h-[48px] mt-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[15px] font-bold transition-colors cursor-pointer"
        >
          Đóng xem nhanh
        </button>
      </Modal>
    </main>
  );
}
