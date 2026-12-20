import React, { useState, useEffect } from 'react';
import Modal from './Modal';
import { useApp } from '../context/AppContext';

export default function ShareCodeModal() {
  const {
    shareModalOpen,
    setShareModalOpen,
    shareModalDefaultCode,
    activateAccessCode,
  } = useApp();

  const [codeInput, setCodeInput] = useState('EDU8X2K9');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (shareModalOpen) {
      setCodeInput(shareModalDefaultCode || 'EDU8X2K9');
      setError('');
    }
  }, [shareModalOpen, shareModalDefaultCode]);

  const normalized = codeInput.trim().toUpperCase();
  const isPassMode = normalized.startsWith('PASS');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    const res = await activateAccessCode(codeInput);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error);
    }
  };

  return (
    <Modal open={shareModalOpen} onClose={() => setShareModalOpen(false)} maxWidth="max-w-[460px]">
      <form onSubmit={handleSubmit}>
        <p className="text-[11.5px] font-bold tracking-wider uppercase text-[#2563EB]">
          EDUSHARE / NHẬP SHARE ID HOẶC MÃ PASS
        </p>

        <h2 className="text-[26px] font-extrabold text-[#0F172A] tracking-tight mt-2.5 leading-tight">
          Nhận quyền học từ bạn bè
        </h2>

        <p className="text-[14.5px] text-[#64748B] mt-2.5 leading-relaxed">
          Bạn bè có thể <strong>Share hoặc Pass trực tiếp vào email</strong> tài khoản của bạn (tự hiện ở Khóa học của tôi), hoặc bạn nhập mã Share ID 8 ký tự tại đây.
        </p>

        <div className="mt-5">
          <label htmlFor="share-code-input" className="block text-[13px] font-bold text-[#0F172A] mb-2">
            Share ID hoặc mã Pass
          </label>
          <input
            id="share-code-input"
            type="text"
            value={codeInput}
            onChange={(e) => {
              setCodeInput(e.target.value.toUpperCase());
              setError('');
            }}
            placeholder="Ví dụ: EDU8X2K9 hoặc PASS7K2M"
            className="w-full h-[52px] px-4 rounded-xl bg-[#F8FAFC] border border-slate-200 focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10 text-[16px] font-medium tracking-wide text-[#0F172A] transition-all"
          />

          {error ? (
            <p className="text-[13px] font-medium text-[#DC2626] mt-2.5">{error}</p>
          ) : (
            <p className="text-[12.5px] text-[#64748B] mt-2.5">
              Bảo vệ chống dò mã: tối đa 5 lượt thử/phút/IP (HTTP 429) &amp; khóa dòng PostgreSQL chống vượt slot.
            </p>
          )}
        </div>

        <div className="mt-6 space-y-3">
          <button
            type="submit"
            disabled={submitting}
            className="w-full h-[48px] rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-[#0F172A] text-[14.5px] font-bold transition-all cursor-pointer"
          >
            {submitting ? 'Đang xác thực trên Server...' : 'Kích hoạt quyền học'}
          </button>

          <button
            type="button"
            onClick={() => setShareModalOpen(false)}
            className="w-full h-[46px] rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#64748B] text-[14.5px] font-semibold transition-colors cursor-pointer"
          >
            Hủy
          </button>
        </div>
      </form>
    </Modal>
  );
}
