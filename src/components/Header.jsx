import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { CheckCircle2, LogOut, Sparkles, GraduationCap, Menu, X, ShieldCheck } from 'lucide-react';

export default function Header() {
  const {
    state,
    user,
    route,
    navigate,
    setShareModalOpen,
    setShareModalDefaultCode,
    setMembershipModalOpen,
    setStudentVerifyModalOpen,
    logout,
  } = useApp();

  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navItems = [
    { key: 'explore', label: 'Khám phá', active: route === 'explore' || route === 'detail' || route === 'checkout' },
    { key: 'learning', label: 'Khóa học của tôi', active: route === 'learning' },
    { key: 'orders', label: 'Đơn hàng', active: route === 'orders' },
    ...(!user || user.role === 'INSTRUCTOR' || user.role === 'ADMIN'
      ? [{ key: 'studio', label: 'Kênh giảng viên', active: route === 'studio' }]
      : []),
    ...(user?.role === 'ADMIN'
      ? [{ key: 'admin', label: 'Quản trị & Bảo mật', active: route === 'admin' }]
      : []),
  ];

  const handleOpenShareModal = () => {
    setShareModalDefaultCode('EDU8X2K9');
    setShareModalOpen(true);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/70">
      <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate(user ? 'explore' : 'auth')}
          className="text-[22px] font-extrabold tracking-tight text-[#2563EB] hover:text-[#1D4ED8] transition-colors cursor-pointer"
        >
          EduShare
        </button>

        <nav className="hidden md:flex items-center gap-6" aria-label="Điều hướng chính">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => navigate(item.key)}
              className={`text-[14px] transition-colors cursor-pointer ${
                item.active
                  ? 'text-[#2563EB] font-semibold'
                  : 'text-[#64748B] font-medium hover:text-[#0F172A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={handleOpenShareModal}
            className="px-4 py-2.5 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] text-[13.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            Nhập Share ID
          </button>

          {!user ? (
            <button
              type="button"
              onClick={() => navigate('auth')}
              className="px-4 py-2.5 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#0F172A] text-[13.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Đăng nhập
            </button>
          ) : (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setAccountMenuOpen((v) => !v)}
                className="px-4 py-2.5 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#0F172A] text-[13.5px] font-semibold transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap"
              >
                <span>{state.user.shortName} · {user.role}</span>
                {user.currentPlan !== 'FREE' && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[#2563EB] text-white uppercase">
                    {user.currentPlan}
                  </span>
                )}
              </button>

              {accountMenuOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl border border-slate-200/90 shadow-xl p-4 animate-scale-in z-50">
                  <div className="pb-3 mb-3 border-b border-slate-100">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[14px] font-bold text-[#0F172A]">{state.user.fullName}</p>
                      {user.isStudentVerified ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#15803D]">
                          <CheckCircle2 className="w-3 h-3" /> SV .edu.vn
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#FFF7ED] text-[#C2410C]">
                          Phổ thông
                        </span>
                      )}
                    </div>
                    <p className="text-[12.5px] text-[#64748B] mt-0.5 truncate">{state.user.email}</p>
                    <p className="text-[12px] text-[#1D4ED8] font-medium mt-1.5 flex items-center gap-1.5">
                      <GraduationCap className="w-3.5 h-3.5" />
                      {user.isStudentVerified
                        ? `${state.user.schoolName} (${user.studentEduEmail || user.email})`
                        : 'Chưa xác thực ưu đãi sinh viên'}
                    </p>
                  </div>

                  <div className="space-y-1">
                    {!user.isStudentVerified && user.role === 'STUDENT' && (
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          setStudentVerifyModalOpen(true);
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[#FFF7ED] hover:bg-[#FFEDD5] text-[13px] font-bold text-[#C2410C] transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <GraduationCap className="w-4 h-4" />
                          Xác thực SV (.edu.vn)
                        </span>
                        <span className="text-[11px]">-30%</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        setMembershipModalOpen(true);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#EFF6FF] text-[13px] font-medium text-[#0F172A] transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-[#2563EB]" />
                        Gói thành viên
                      </span>
                      <span className="text-[11.5px] font-bold text-[#2563EB] uppercase">
                        {user.currentPlan}
                      </span>
                    </button>

                    {user.role === 'ADMIN' && (
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          navigate('admin');
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-slate-50 text-[13px] font-medium text-[#1E40AF] transition-colors cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        Quản trị &amp; Kiểm toán
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        logout();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-red-50 text-[13px] font-medium text-[#DC2626] transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      Đăng xuất (Thu hồi JWT)
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2 rounded-xl text-[#475569] hover:bg-slate-100 cursor-pointer"
            aria-label="Mở menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-t border-slate-100 px-4 py-3 space-y-1 shadow-lg">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                navigate(item.key);
                setMobileMenuOpen(false);
              }}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl text-[14px] cursor-pointer ${
                item.active
                  ? 'bg-[#EFF6FF] text-[#2563EB] font-semibold'
                  : 'text-[#475569] font-medium hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </header>
  );
}
