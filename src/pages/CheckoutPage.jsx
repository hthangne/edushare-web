import React, { useState } from 'react';
import { ShieldCheck, ExternalLink, Users, Lock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatVND } from '../data/initialData';
import { api } from '../services/api';

const PAYMENT_METHODS = [
  { id: 'VNPAY', name: 'VNPay Sandbox (QR & Thẻ NCB)', active: true, badge: 'Cổng chính · PCI-DSS SAQ A' },
  { id: 'MOMO', name: 'Ví MoMo', active: false, badge: 'Adapter mở rộng' },
  { id: 'ZALOPAY', name: 'ZaloPay', active: false, badge: 'Adapter mở rộng' },
];

export default function CheckoutPage() {
  const {
    user,
    courses,
    checkoutConfig,
    setCheckoutConfig,
    navigate,
    refreshUserData,
    setStudentVerifyModalOpen,
    showToast,
  } = useApp();
  const course = courses.find((c) => c.id === checkoutConfig.courseId) || courses[0];
  const mode = checkoutConfig.mode || 'group'; // 'group' | 'individual' | 'subscription'
  const planCode = checkoutConfig.planCode || 'EDU_PLUS';

  const [paymentMethod, setPaymentMethod] = useState('VNPAY');
  const [groupMemberEmails, setGroupMemberEmails] = useState(
    'minhanh@hcmut.edu.vn\nhoangphuc@hcmut.edu.vn',
  );
  const [acceptTerms, setAcceptTerms] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [createdOrder, setCreatedOrder] = useState(null);

  const isSubscription = mode === 'subscription';
  const isGroup = mode === 'group';

  const parsedMemberList = groupMemberEmails
    .split(/[\n,;]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const totalGroupCount = isGroup ? Math.max(3, 1 + parsedMemberList.length) : 1;
  const discountPct = totalGroupCount === 5 ? 40 : 30;

  const originalTotal = isSubscription
    ? planCode === 'EDU_TEAM'
      ? 59000
      : 129000
    : isGroup
    ? course.individualPrice * (totalGroupCount === 5 ? 5 : 3)
    : course.individualPrice;

  const discountAmount = isGroup ? Math.round((originalTotal * discountPct) / 100) : 0;
  const finalTotal = originalTotal - discountAmount;

  const handleCreateCheckout = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('auth');
      return;
    }
    setErrorMsg('');
    setSubmitting(true);

    try {
      const orderType = isSubscription
        ? 'SUBSCRIPTION_PLAN'
        : isGroup
        ? 'GROUP_COURSE'
        : 'SINGLE_COURSE';

      const payload = {
        order_type: orderType,
        course_id: isSubscription ? undefined : course.id,
        plan_code: isSubscription ? planCode : undefined,
        payment_method: paymentMethod,
        member_emails: isGroup ? parsedMemberList : undefined,
        accept_terms: acceptTerms,
      };

      const res = await api.checkout(payload);
      setCreatedOrder(res);
      await refreshUserData();
      showToast(`Đã tạo đơn ${res.transaction_ref} (giữ chỗ 15 phút). Sẵn sàng chuyển sang VNPay Sandbox.`, 'success');
    } catch (err) {
      setErrorMsg(err.message || 'Không thể khởi tạo đơn hàng.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-wrap items-center gap-3 text-[13px] font-bold text-[#2563EB]">
        <button type="button" onClick={() => navigate('explore')} className="hover:underline cursor-pointer">
          01 &nbsp;Chọn khóa học / Gói
        </button>
        <span className="w-8 h-[1.5px] bg-blue-300" />
        <span className="text-[#1D4ED8]">02 &nbsp;Khởi tạo đơn &amp; VNPay Sandbox</span>
        <span className="w-8 h-[1.5px] bg-blue-300" />
        <span className="text-[#2563EB]/75">03 &nbsp;IPN xác nhận &amp; Bắt đầu học</span>
      </div>

      <h1 className="text-[30px] sm:text-[34px] font-extrabold text-[#0F172A] tracking-tight mt-4">
        Thanh toán trực tuyến an toàn (PCI-DSS SAQ A)
      </h1>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Left: Gateway & Group Member Emails */}
        <form onSubmit={handleCreateCheckout} className="lg:col-span-7 edu-card p-6 sm:p-8 space-y-5">
          <div>
            <h2 className="text-[19px] font-extrabold text-[#0F172A]">Chọn cổng thanh toán</h2>
            <div className="mt-3 space-y-2.5">
              {PAYMENT_METHODS.map((pm) => (
                <button
                  key={pm.id}
                  type="button"
                  disabled={!pm.active}
                  onClick={() => setPaymentMethod(pm.id)}
                  className={`w-full flex items-center justify-between px-4 py-3.5 rounded-xl border-2 text-left transition-all ${
                    paymentMethod === pm.id
                      ? 'border-[#2563EB] bg-[#EFF6FF]/60 cursor-pointer'
                      : 'border-slate-200/80 bg-[#F8FAFC] opacity-60 cursor-not-allowed'
                  }`}
                >
                  <span className="text-[14.5px] font-bold text-[#0F172A]">{pm.name}</span>
                  <span className="text-[11.5px] font-bold px-2.5 py-1 rounded-lg bg-white text-[#1D4ED8] border border-blue-100">
                    {pm.badge}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {isGroup && user && !user.isStudentVerified && (
            <div className="p-4 rounded-xl bg-[#FFF7ED] border border-orange-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-[13px] font-semibold text-[#9A3412]">
                Tài khoản Gmail của bạn chưa xác thực sinh viên (.edu.vn) nên chưa áp được ưu đãi mua nhóm -30%/-40%.
              </p>
              <button
                type="button"
                onClick={() => setStudentVerifyModalOpen(true)}
                className="px-3.5 py-2 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-[#0F172A] text-[12.5px] font-bold shrink-0 cursor-pointer"
              >
                Xác thực mail SV ngay
              </button>
            </div>
          )}

          {isGroup && (
            <div className="pt-2">
              <label className="flex items-center gap-2 text-[13.5px] font-bold text-[#0F172A] mb-1.5">
                <Users className="w-4 h-4 text-[#2563EB]" />
                Email sinh viên (.edu.vn) của các thành viên trong nhóm (nhập 2 bạn cho nhóm 3, hoặc 4 bạn cho nhóm 5)
              </label>
              <textarea
                rows={3}
                value={groupMemberEmails}
                onChange={(e) => setGroupMemberEmails(e.target.value)}
                placeholder="minhanh@hcmut.edu.vn&#10;hoangphuc@hcmut.edu.vn"
                className="w-full p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 focus:border-[#2563EB] focus:bg-white focus:outline-none text-[14px] font-mono"
              />
              <p className="text-[12px] text-[#64748B] mt-1.5">
                Backend tự kiểm tra tài khoản .edu.vn đã xác thực (bảng <code>ORDER_MEMBERS</code>). Khi VNPay IPN xác nhận <code>PAID</code>, quyền <code>OWNER</code> được cấp đồng thời cho cả nhóm.
              </p>
            </div>
          )}

          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              className="w-4 h-4 mt-0.5 accent-[#2563EB]"
            />
            <span className="text-[13px] text-[#475569]">
              Tôi xác nhận điều khoản giao dịch. Toàn bộ số tiền được máy chủ EduShare tự tính độc lập và ký <strong>HMAC-SHA512</strong> khi chuyển hướng sang VNPay Sandbox.
            </span>
          </label>

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-[#FEF2F2] text-[#DC2626] text-[13.5px] font-semibold">
              {errorMsg}
            </div>
          )}

          {!createdOrder ? (
            <button
              type="submit"
              disabled={submitting}
              className="w-full h-[50px] rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-[#0F172A] text-[15px] font-bold transition-all cursor-pointer shadow-xs"
            >
              {submitting ? 'Đang tạo đơn & ký HMAC-SHA512...' : 'Khởi tạo đơn hàng & Chuyển sang VNPay'}
            </button>
          ) : (
            <div className="p-5 rounded-2xl bg-[#EFF6FF] border border-blue-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-extrabold uppercase tracking-wider text-[#1D4ED8]">
                  ĐƠN HÀNG {createdOrder.transaction_ref} · GIỮ CHỖ 15 PHÚT
                </span>
                <span className="text-[12px] font-bold text-[#15803D]">Đã ký HMAC-SHA512</span>
              </div>
              <p className="text-[14px] text-[#0F172A]">
                Tổng thanh toán phía máy chủ: <strong>{formatVND(createdOrder.total_amount)}</strong>. Bấm nút bên dưới để mở cổng thanh toán <strong>VNPay Sandbox</strong> (nhập thẻ test NCB <code>9704198526191432198</code> / OTP <code>123456</code>).
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <a
                  href={createdOrder.payment_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 h-[46px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-bold flex items-center justify-center gap-2"
                >
                  Tiếp tục tới VNPay Sandbox <ExternalLink className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={() => navigate('orders', { txnRef: createdOrder.transaction_ref })}
                  className="h-[46px] px-4 rounded-xl bg-white border border-blue-200 text-[#1D4ED8] text-[13.5px] font-bold cursor-pointer"
                >
                  Theo dõi trạng thái đơn
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 text-[12px] text-[#64748B] pt-1">
            <Lock className="w-4 h-4 text-[#15803D] shrink-0" />
            <span>
              Hệ thống không lưu số thẻ / CVV. Nút mô phỏng thanh toán phía client đã bị loại bỏ hoàn toàn theo chuẩn bảo mật Chương 5.
            </span>
          </div>
        </form>

        {/* Right: Order Summary */}
        <aside className="lg:col-span-5 edu-card p-6 sm:p-8">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[20px] font-extrabold text-[#0F172A]">Tóm tắt đơn hàng</h2>
            {!isSubscription && (
              <button
                type="button"
                onClick={() => {
                  setCreatedOrder(null);
                  setCheckoutConfig({
                    courseId: course.id,
                    mode: isGroup ? 'individual' : 'group',
                  });
                }}
                className="text-[12.5px] font-semibold text-[#2563EB] hover:underline cursor-pointer"
              >
                {isGroup ? 'Đổi sang mua lẻ' : 'Đổi sang mua nhóm'}
              </button>
            )}
          </div>

          <span className="inline-block mt-4 px-3 py-1 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] text-[12px] font-bold">
            {isSubscription ? `GÓI B2C · ${planCode}` : `${course.code} · ${course.school}`}
          </span>

          <h3 className="text-[20px] font-extrabold text-[#0F172A] mt-3">
            {isSubscription
              ? planCode === 'EDU_TEAM'
                ? 'Gói EduTeam (Theo khóa học)'
                : 'Gói EduPlus (Học kỳ 4 tháng)'
              : course.title}
          </h3>

          <div className="mt-5 space-y-3 text-[14px]">
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Giá gốc</span>
              <span className="font-bold text-[#0F172A] tabular-nums">{formatVND(originalTotal)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">
                {isGroup ? `Ưu đãi mua nhóm (${discountPct}%)` : 'Ưu đãi'}
              </span>
              <span className="font-bold text-[#15803D] tabular-nums">
                {discountAmount > 0 ? `-${formatVND(discountAmount)}` : '0đ'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Phân bổ sổ cái (Revenue Ledger)</span>
              <span className="font-semibold text-[#475569]">
                {isSubscription ? '30% GV / 70% Sàn' : '75% GV / 25% Sàn'}
              </span>
            </div>
          </div>

          <div className="mt-5 rounded-2xl bg-[#EFF6FF] p-5">
            <p className="text-[13px] font-medium text-[#1D4ED8]">Tổng thanh toán (tính tại Server)</p>
            <p className="text-[30px] font-extrabold text-[#1E40AF] tracking-tight mt-1 tabular-nums">
              {formatVND(finalTotal)}
            </p>
            <p className="text-[12.5px] font-medium text-[#1D4ED8] mt-1 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" /> Xác thực IPN 2 chiều &amp; Atomic Idempotency
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
