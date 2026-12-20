import React, { useState, useEffect } from 'react';
import { Check, AlertCircle, Lock, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { detectUniversity } from '../data/initialData';
import { api } from '../services/api';
import Modal from '../components/Modal';

export default function AuthPage() {
  const { handleAuthSuccess, showToast } = useApp();

  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [email, setEmail] = useState('minhquan@hcmut.edu.vn');
  const [password, setPassword] = useState('EduShare@2026');
  const [fullName, setFullName] = useState('');
  const [acceptPrivacy, setAcceptPrivacy] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // OTP Modal state: null | 'otp'
  const [modalStep, setModalStep] = useState(null);
  const [otpValue, setOtpValue] = useState('');
  const [devOtpHint, setDevOtpHint] = useState('');
  const [otpError, setOtpError] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(60);

  const detectedUni = detectUniversity(email);

  useEffect(() => {
    if (modalStep !== 'otp' || otpCooldown <= 0) return;
    const t = setInterval(() => setOtpCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearInterval(t);
  }, [modalStep, otpCooldown]);

  const fillDemoAccount = (demoEmail, demoPass) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword(demoPass);
    setErrorMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const res = await api.login({ email: email.trim(), password });
        showToast(`Đăng nhập thành công (${res.user.role})`, 'success');
        await handleAuthSuccess(res.accessToken, res.user);
      } else {
        if (!acceptPrivacy) {
          setErrorMsg('Bạn cần đồng ý Chính sách bảo mật trước khi đăng ký.');
          setSubmitting(false);
          return;
        }
        const res = await api.register({
          email: email.trim(),
          fullName: fullName.trim() || 'Sinh viên HCMUT',
          password,
          acceptPrivacy,
        });
        setDevOtpHint(res.devOtpPreview || '');
        setOtpValue(res.devOtpPreview || '');
        setOtpError('');
        setOtpCooldown(60);
        setModalStep('otp');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Không thể xử lý yêu cầu.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setOtpError('');
    try {
      const res = await api.verifyOtp({
        email: email.trim(),
        otp: otpValue.replace(/\D/g, ''),
      });
      setModalStep(null);
      showToast('Xác thực email .edu.vn thành công!', 'success');
      await handleAuthSuccess(res.accessToken, res.user);
    } catch (err) {
      setOtpError(err.message || 'Mã OTP không chính xác.');
    }
  };

  const handleResendOtp = async () => {
    try {
      const res = await api.resendOtp(email.trim());
      setOtpCooldown(60);
      setDevOtpHint(res.devOtpPreview || '');
      if (res.devOtpPreview) setOtpValue(res.devOtpPreview);
      showToast('Đã gửi lại mã OTP mới qua kênh bảo mật.', 'info');
    } catch (err) {
      setOtpError(err.message);
    }
  };

  return (
    <main className="max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left Academic Hero Card */}
        <div className="lg:col-span-6">
          <div className="rounded-[24px] bg-gradient-to-br from-[#1E40AF] via-[#1D4ED8] to-[#1E3A8A] text-white p-8 sm:p-10 shadow-[0_20px_50px_-20px_rgba(30,64,175,0.45)]">
            <span className="inline-block px-3.5 py-1.5 rounded-lg bg-white/95 text-[#1E40AF] text-[11.5px] font-bold tracking-wider uppercase">
              XÁC THỰC SINH VIÊN .EDU.VN · BCRYPT · JWT
            </span>

            <h1 className="text-[36px] sm:text-[42px] font-extrabold leading-[1.15] tracking-tight mt-7">
              Học đúng môn.
              <br />
              Chia sẻ tri thức.
            </h1>

            <p className="text-[15.5px] text-blue-100/90 leading-relaxed mt-5 max-w-md">
              Bảo vệ toàn diện theo chuẩn OWASP Top 10, phân quyền RBAC 2 tầng và tích hợp thanh toán trực tuyến VNPay Sandbox (HMAC-SHA512).
            </p>

            <div className="grid grid-cols-2 gap-6 mt-8 pt-6 border-t border-white/15">
              <div>
                <p className="text-[28px] font-extrabold tracking-tight">30–40%</p>
                <p className="text-[13.5px] text-blue-100/85 mt-0.5">tiết kiệm mua nhóm</p>
              </div>
              <div>
                <p className="text-[28px] font-extrabold tracking-tight">PCI-DSS</p>
                <p className="text-[13.5px] text-blue-100/85 mt-0.5">chuẩn SAQ A · VNPay</p>
              </div>
            </div>

            <div className="mt-7 p-4 rounded-2xl bg-white/10 border border-white/15">
              <p className="text-[12px] font-bold uppercase tracking-wider text-blue-200 mb-2.5">
                Tài khoản Seed mẫu (1-click kiểm thử RBAC)
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => fillDemoAccount('minhquan@hcmut.edu.vn', 'EduShare@2026')}
                  className="px-3 py-1.5 rounded-lg bg-white/95 text-[#1E40AF] text-[12px] font-bold cursor-pointer hover:bg-white"
                >
                  SV (Owner CO3027)
                </button>
                <button
                  type="button"
                  onClick={() => fillDemoAccount('minhanh@hcmut.edu.vn', 'EduShare@2026')}
                  className="px-3 py-1.5 rounded-lg bg-white/95 text-[#1E40AF] text-[12px] font-bold cursor-pointer hover:bg-white"
                >
                  SV 2 (Nhận Share/Pass)
                </button>
                <button
                  type="button"
                  onClick={() => fillDemoAccount('khachhang@gmail.com', 'EduShare@2026')}
                  className="px-3 py-1.5 rounded-lg bg-white/95 text-[#C2410C] text-[12px] font-bold cursor-pointer hover:bg-white"
                >
                  Gmail (Chưa xác thực SV)
                </button>
                <button
                  type="button"
                  onClick={() => fillDemoAccount('nam.tran@hcmut.edu.vn', 'Instructor@2026')}
                  className="px-3 py-1.5 rounded-lg bg-white/95 text-[#1E40AF] text-[12px] font-bold cursor-pointer hover:bg-white"
                >
                  Giảng viên
                </button>
                <button
                  type="button"
                  onClick={() => fillDemoAccount('admin@hcmut.edu.vn', 'Admin@2026')}
                  className="px-3 py-1.5 rounded-lg bg-[#F97316] text-[#0F172A] text-[12px] font-bold cursor-pointer"
                >
                  Admin (Kiểm toán)
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="lg:col-span-6">
          <div className="edu-card p-8 sm:p-10">
            {/* Mode Switcher */}
            <div className="flex p-1 rounded-xl bg-[#F1F5F9]">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg('');
                }}
                className={`flex-1 py-2.5 rounded-lg text-[14px] font-bold transition-all cursor-pointer ${
                  mode === 'login' ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#64748B]'
                }`}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setEmail('banmoi@gmail.com');
                  setPassword('EduShare@2026');
                  setFullName('Nguyễn Văn A');
                  setErrorMsg('');
                }}
                className={`flex-1 py-2.5 rounded-lg text-[14px] font-bold transition-all cursor-pointer ${
                  mode === 'register' ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#64748B]'
                }`}
              >
                Đăng ký (Mọi Email)
              </button>
            </div>

            <h2 className="text-[26px] font-extrabold text-[#0F172A] tracking-tight mt-5">
              {mode === 'login' ? 'Đăng nhập vào EduShare' : 'Tạo tài khoản EduShare'}
            </h2>
            <p className="text-[14px] text-[#64748B] mt-1.5">
              {mode === 'login'
                ? 'Xác thực BCrypt & cấp Bearer JWT (chống CSRF, thu hồi phiên bằng JTI Blacklist).'
                : 'Đăng ký bằng Gmail hoặc email bất kỳ. Dùng hoặc xác thực thêm mail trường (.edu.vn) để nhận ưu đãi sinh viên.'}
            </p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-[13px] font-bold text-[#0F172A] mb-1.5">
                    Họ và tên sinh viên
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nguyễn Văn A"
                    required
                    className="w-full h-[48px] px-4 rounded-xl bg-white border border-slate-200 focus:border-[#2563EB] focus:outline-none text-[14.5px]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="student-email" className="block text-[13px] font-bold text-[#0F172A] mb-1.5">
                  Email tài khoản (Gmail hoặc .edu.vn)
                </label>
                <input
                  id="student-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setErrorMsg('');
                  }}
                  required
                  className="w-full h-[48px] px-4 rounded-xl bg-white border border-slate-200 focus:border-[#2563EB] focus:outline-none text-[14.5px]"
                />
                <div className="mt-2 min-h-[26px]">
                  {detectedUni ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-[#ECFDF5] text-[#15803D] text-[12px] font-semibold">
                      <Check className="w-3.5 h-3.5" /> Email sinh viên: {detectedUni.name} (tự mở khóa ưu đãi SV)
                    </span>
                  ) : email.includes('@') ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] text-[12px] font-semibold">
                      <Check className="w-3.5 h-3.5" /> Email phổ thông (có thể xác thực thêm .edu.vn sau để nhận ưu đãi SV)
                    </span>
                  ) : null}
                </div>
              </div>

              <div>
                <label htmlFor="student-password" className="block text-[13px] font-bold text-[#0F172A] mb-1.5">
                  Mật khẩu (≥ 8 ký tự, gồm chữ và số)
                </label>
                <div className="relative">
                  <input
                    id="student-password"
                    type="password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrorMsg('');
                    }}
                    required
                    className="w-full h-[48px] px-4 pr-10 rounded-xl bg-white border border-slate-200 focus:border-[#2563EB] focus:outline-none text-[14.5px]"
                  />
                  <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                </div>
              </div>

              {mode === 'register' && (
                <label className="flex items-start gap-2.5 cursor-pointer select-none pt-1">
                  <input
                    type="checkbox"
                    checked={acceptPrivacy}
                    onChange={(e) => setAcceptPrivacy(e.target.checked)}
                    className="w-4 h-4 mt-0.5 accent-[#2563EB]"
                  />
                  <span className="text-[12.5px] text-[#475569] leading-relaxed">
                    Tôi đồng ý với <strong>Chính sách bảo mật dữ liệu cá nhân</strong> (NĐ 13/2023 &amp; Luật BVDLCN) và Điều khoản sử dụng EduShare.
                  </span>
                </label>
              )}

              {errorMsg && (
                <div className="p-3 rounded-xl bg-[#FEF2F2] text-[#DC2626] text-[13px] font-semibold">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-[50px] rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-[#0F172A] text-[15px] font-bold transition-all cursor-pointer shadow-xs"
              >
                {submitting
                  ? 'Đang xác thực...'
                  : mode === 'login'
                  ? 'Đăng nhập an toàn'
                  : 'Đăng ký & Gửi mã OTP'}
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-2 text-[12px] text-[#64748B]">
              <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0" />
              <span>Chống User Enumeration (HTTP 401 đồng nhất) · Rate Limit 10 lượt/phút/IP.</span>
            </div>
          </div>
        </div>
      </div>

      {/* OTP Verification Modal */}
      <Modal open={modalStep === 'otp'} onClose={() => setModalStep(null)} maxWidth="max-w-[460px]">
        <form onSubmit={handleVerifyOtp}>
          <p className="text-[11.5px] font-bold tracking-wider uppercase text-[#2563EB]">
            EDUSHARE / XÁC THỰC EMAIL OTP
          </p>
          <h2 className="text-[26px] font-extrabold text-[#0F172A] mt-2">
            Nhập mã OTP 6 chữ số
          </h2>
          <p className="text-[14px] text-[#64748B] mt-2 leading-relaxed">
            Mã xác thực (hiệu lực 5 phút, tối đa 5 lần sai) đã gửi tới <strong>{email}</strong>.
          </p>

          {devOtpHint && (
            <div className="mt-3 p-3 rounded-xl bg-[#EFF6FF] text-[#1E40AF] text-[13px] font-semibold">
              Chế độ Local (chưa cấu hình SMTP): Mã OTP từ server là <strong className="font-mono">{devOtpHint}</strong>
            </div>
          )}

          <div className="mt-5">
            <div className="flex items-center justify-between mb-2">
              <label className="text-[13px] font-bold text-[#0F172A]">Mã OTP</label>
              <span className="text-[12px] font-semibold text-[#64748B] tabular-nums">
                {otpCooldown > 0 ? `Gửi lại sau ${otpCooldown}s` : 'Có thể gửi lại mã'}
              </span>
            </div>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otpValue}
              onChange={(e) => {
                setOtpValue(e.target.value.replace(/\D/g, '').slice(0, 6));
                setOtpError('');
              }}
              className="w-full h-[52px] px-4 rounded-xl bg-[#F8FAFC] border border-slate-200 focus:border-[#2563EB] focus:outline-none text-[20px] font-bold tracking-[0.35em] text-center tabular-nums"
            />
            {otpError && <p className="text-[12.5px] font-semibold text-[#DC2626] mt-2">{otpError}</p>}
          </div>

          <div className="mt-6 space-y-2.5">
            <button
              type="submit"
              className="w-full h-[48px] rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-[#0F172A] text-[14.5px] font-bold cursor-pointer"
            >
              Xác nhận OTP &amp; Đăng nhập
            </button>
            <button
              type="button"
              disabled={otpCooldown > 0}
              onClick={handleResendOtp}
              className="w-full h-[44px] rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] disabled:opacity-50 text-[#1D4ED8] text-[14px] font-semibold cursor-pointer"
            >
              Gửi lại mã OTP
            </button>
          </div>
        </form>
      </Modal>
    </main>
  );
}
