import React, { useState, useEffect } from 'react';
import { Check, AlertCircle, GraduationCap } from 'lucide-react';
import Modal from './Modal';
import { useApp } from '../context/AppContext';
import { detectUniversity } from '../data/initialData';
import { api } from '../services/api';

export default function StudentVerifyModal() {
  const { studentVerifyModalOpen, setStudentVerifyModalOpen, refreshUserData, showToast } = useApp();

  const [step, setStep] = useState('email'); // 'email' | 'otp'
  const [studentEmail, setStudentEmail] = useState('sinhvien@hcmut.edu.vn');
  const [otp, setOtp] = useState('');
  const [devOtpHint, setDevOtpHint] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (studentVerifyModalOpen) {
      setStep('email');
      setError('');
      setOtp('');
      setDevOtpHint('');
      setSubmitting(false);
    } else {
      setSubmitting(false);
    }
  }, [studentVerifyModalOpen]);

  const detectedUni = detectUniversity(studentEmail);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.requestStudentVerify(studentEmail.trim());
      setDevOtpHint(res.devOtpPreview || '');
      if (res.devOtpPreview) setOtp(res.devOtpPreview);
      setStep('otp');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmOtp = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.confirmStudentVerify(studentEmail.trim(), otp.replace(/\D/g, ''));
      await refreshUserData();
      setStudentVerifyModalOpen(false);
      showToast(res.message, 'success');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={studentVerifyModalOpen} onClose={() => setStudentVerifyModalOpen(false)} maxWidth="max-w-[460px]">
      <p className="text-[11.5px] font-bold tracking-wider uppercase text-[#2563EB] flex items-center gap-1.5">
        <GraduationCap className="w-4 h-4" /> XÁC THỰC ƯU ĐÃI SINH VIÊN (.EDU.VN)
      </p>

      <h2 className="text-[24px] font-extrabold text-[#0F172A] mt-2">
        {step === 'email' ? 'Mở khóa ưu đãi giảm 30%–40%' : 'Nhập mã OTP từ hộp thư .edu.vn'}
      </h2>

      <p className="text-[14px] text-[#64748B] mt-2 leading-relaxed">
        {step === 'email'
          ? 'Tài khoản Gmail có thể dùng bình thường. Liên kết thêm email trường (.edu.vn) để nhận ưu đãi mua nhóm sinh viên.'
          : `Nhập mã OTP 6 số vừa gửi đến ${studentEmail} (hiệu lực 5 phút).`}
      </p>

      {step === 'email' ? (
        <form onSubmit={handleRequestOtp} className="mt-5 space-y-4">
          <div>
            <label className="block text-[13px] font-bold text-[#0F172A] mb-1.5">
              Email trường đại học (.edu.vn)
            </label>
            <input
              type="email"
              required
              value={studentEmail}
              onChange={(e) => {
                setStudentEmail(e.target.value);
                setError('');
              }}
              placeholder="tenban@hcmut.edu.vn"
              className="w-full h-[48px] px-4 rounded-xl bg-[#F8FAFC] border border-slate-200 focus:border-[#2563EB] focus:bg-white focus:outline-none text-[14.5px]"
            />
            <div className="mt-2 min-h-[24px]">
              {detectedUni ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#ECFDF5] text-[#15803D] text-[12px] font-semibold">
                  <Check className="w-3.5 h-3.5" /> {detectedUni.name}
                </span>
              ) : studentEmail.includes('@') ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#FEF2F2] text-[#DC2626] text-[12px] font-semibold">
                  <AlertCircle className="w-3.5 h-3.5" /> Phải là email trường có đuôi .edu.vn
                </span>
              ) : null}
            </div>
          </div>

          {error && <p className="text-[13px] font-semibold text-[#DC2626]">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-[46px] rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-[#0F172A] text-[14.5px] font-bold cursor-pointer"
          >
            {submitting ? 'Đang gửi OTP...' : 'Gửi mã OTP tới email sinh viên'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleConfirmOtp} className="mt-5 space-y-4">
          {devOtpHint && (
            <div className="p-3 rounded-xl bg-[#EFF6FF] text-[#1E40AF] text-[13px] font-semibold">
              Chế độ Local: Mã OTP từ server là <strong className="font-mono">{devOtpHint}</strong>
            </div>
          )}

          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={otp}
            onChange={(e) => {
              setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
              setError('');
            }}
            className="w-full h-[52px] px-4 rounded-xl bg-[#F8FAFC] border border-slate-200 focus:border-[#2563EB] focus:outline-none text-[20px] font-bold tracking-[0.35em] text-center tabular-nums"
          />

          {error && <p className="text-[13px] font-semibold text-[#DC2626]">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-[46px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14.5px] font-bold cursor-pointer"
          >
            {submitting ? 'Đang xác nhận...' : 'Xác thực & Mở khóa ưu đãi SV'}
          </button>
        </form>
      )}
    </Modal>
  );
}
