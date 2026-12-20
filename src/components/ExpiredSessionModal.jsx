import React from 'react';
import Modal from './Modal';
import { useApp } from '../context/AppContext';

export default function ExpiredSessionModal() {
  const { expiredModalOpen, setExpiredModalOpen, navigate } = useApp();

  return (
    <Modal open={expiredModalOpen} onClose={() => setExpiredModalOpen(false)} maxWidth="max-w-[480px]">
      <p className="text-[11.5px] font-bold tracking-wider uppercase text-[#2563EB]">
        EDUSHARE / KẾT THÚC PHIÊN
      </p>

      <h2 className="text-[28px] font-extrabold text-[#0F172A] tracking-tight mt-2.5">
        Phiên Share đã kết thúc
      </h2>

      <p className="text-[15px] text-[#64748B] mt-3 leading-relaxed">
        Quyền truy cập tạm thời đã được thu hồi. Bạn có thể mua khóa học hoặc nhận mã Share mới.
      </p>

      <button
        type="button"
        onClick={() => {
          setExpiredModalOpen(false);
          navigate('explore');
        }}
        className="w-full h-[50px] mt-6 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[15px] font-bold transition-colors cursor-pointer"
      >
        Về khám phá
      </button>
    </Modal>
  );
}
