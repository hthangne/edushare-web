import React from 'react';
import Modal from './Modal';
import { useApp } from '../context/AppContext';
import { Check } from 'lucide-react';
import { formatVND } from '../data/initialData';

export default function MembershipModal() {
  const { user, membershipModalOpen, setMembershipModalOpen, navigate } = useApp();
  const currentPlan = user?.currentPlan || 'FREE';

  const handleUpgrade = (planCode) => {
    setMembershipModalOpen(false);
    if (!user) {
      navigate('auth');
      return;
    }
    navigate('checkout', { mode: 'subscription', planCode });
  };

  return (
    <Modal open={membershipModalOpen} onClose={() => setMembershipModalOpen(false)} maxWidth="max-w-[600px]">
      <p className="text-[11.5px] font-bold tracking-wider uppercase text-[#2563EB]">
        EDUSHARE / GÓI THÀNH VIÊN B2C
      </p>

      <h2 className="text-[26px] font-extrabold text-[#0F172A] tracking-tight mt-2">
        Học nhóm linh hoạt với EduPlus &amp; EduTeam
      </h2>

      <p className="text-[14.5px] text-[#64748B] mt-1.5">
        Thanh toán minh bạch qua VNPay Sandbox · 30% phân bổ vào Quỹ chia sẻ Giảng viên.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mt-6">
        <div className={`rounded-2xl p-5 border-2 ${currentPlan === 'FREE' ? 'bg-[#F8FAFC] border-[#2563EB]/40' : 'bg-[#F8FAFC] border-transparent'}`}>
          <div className="flex items-center justify-between">
            <h3 className="text-[18px] font-extrabold text-[#1E40AF]">Free</h3>
            {currentPlan === 'FREE' && <Check className="w-4 h-4 text-[#15803D]" />}
          </div>
          <p className="text-[20px] font-extrabold text-[#0F172A] mt-2">0đ</p>
          <ul className="mt-3 space-y-2 text-[13px] text-[#475569] font-medium">
            <li>5 slot / phiên</li>
            <li>60 phút / phiên</li>
            <li>1 lượt Pass / khóa</li>
          </ul>
        </div>

        <div className={`rounded-2xl p-5 border-2 ${currentPlan === 'EDU_TEAM' ? 'bg-[#EFF6FF] border-[#2563EB]' : 'bg-[#EFF6FF]/60 border-transparent'}`}>
          <div className="flex items-center justify-between">
            <h3 className="text-[18px] font-extrabold text-[#1E40AF]">EduTeam</h3>
            {currentPlan === 'EDU_TEAM' && <Check className="w-4 h-4 text-[#15803D]" />}
          </div>
          <p className="text-[20px] font-extrabold text-[#1D4ED8] mt-2">{formatVND(59000)}</p>
          <ul className="mt-3 space-y-2 text-[13px] text-[#0F172A] font-medium">
            <li>8 slot / phiên</li>
            <li>120 phút / phiên</li>
            <li>2 lượt Pass / khóa</li>
          </ul>
          <button
            type="button"
            onClick={() => handleUpgrade('EDU_TEAM')}
            className="w-full mt-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12.5px] font-bold cursor-pointer"
          >
            Chọn EduTeam
          </button>
        </div>

        <div className={`rounded-2xl p-5 border-2 ${currentPlan === 'EDU_PLUS' ? 'bg-[#EFF6FF] border-[#2563EB]' : 'bg-[#EFF6FF] border-blue-200'}`}>
          <div className="flex items-center justify-between">
            <h3 className="text-[18px] font-extrabold text-[#1E40AF]">EduPlus</h3>
            {currentPlan === 'EDU_PLUS' && <Check className="w-4 h-4 text-[#15803D]" />}
          </div>
          <p className="text-[20px] font-extrabold text-[#1D4ED8] mt-2">{formatVND(129000)}</p>
          <ul className="mt-3 space-y-2 text-[13px] text-[#0F172A] font-medium">
            <li>10 slot / phiên</li>
            <li>180 phút (3 giờ)</li>
            <li>3 lượt Pass / khóa</li>
          </ul>
          <button
            type="button"
            onClick={() => handleUpgrade('EDU_PLUS')}
            className="w-full mt-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-[#0F172A] text-[12.5px] font-bold cursor-pointer"
          >
            Nâng cấp EduPlus
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setMembershipModalOpen(false)}
        className="w-full h-[46px] mt-5 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] text-[14.5px] font-bold transition-colors cursor-pointer"
      >
        Đóng
      </button>
    </Modal>
  );
}
