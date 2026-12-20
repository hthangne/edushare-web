import React, { useEffect, useState, useCallback } from 'react';
import {
  CheckCircle2,
  Clock,
  XCircle,
  AlertTriangle,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { formatVND } from '../data/initialData';

const STATUS_META = {
  PAID: {
    label: 'Đã thanh toán',
    badgeClass: 'bg-[#ECFDF5] text-[#15803D]',
    icon: CheckCircle2,
  },
  PENDING: {
    label: 'Đang chờ thanh toán',
    badgeClass: 'bg-[#EFF6FF] text-[#1D4ED8]',
    icon: Clock,
  },
  CANCELLED: {
    label: 'Đã hủy',
    badgeClass: 'bg-[#FEF2F2] text-[#B91C1C]',
    icon: XCircle,
  },
  EXPIRED: {
    label: 'Đã hết hạn',
    badgeClass: 'bg-[#FFF7ED] text-[#C2410C]',
    icon: Clock,
  },
  FAILED: {
    label: 'Thất bại',
    badgeClass: 'bg-[#FEF2F2] text-[#DC2626]',
    icon: XCircle,
  },
  REFUND_REQUIRED: {
    label: 'Chờ đối soát hoàn tiền',
    badgeClass: 'bg-[#FEF3C7] text-[#92400E]',
    icon: AlertTriangle,
  },
};

const ORDER_TYPE_LABEL = {
  SINGLE_COURSE: 'Mua khóa học lẻ',
  GROUP_COURSE: 'Mua nhóm chiết khấu',
  SUBSCRIPTION_PLAN: 'Nâng cấp gói thành viên',
  PASS_FEE: 'Phí xác thực Pass',
};

export default function OrdersPage() {
  const {
    user,
    orders,
    returnTxnRef,
    setReturnTxnRef,
    refreshUserData,
    navigate,
    showToast,
  } = useApp();

  const [polledOrder, setPolledOrder] = useState(null);
  const [pollingCount, setPollingCount] = useState(0);
  const [isPolling, setIsPolling] = useState(false);
  const [cancellingRef, setCancellingRef] = useState(null);

  const pollReturnOrder = useCallback(
    async (txnRef) => {
      if (!txnRef || !user) return;
      try {
        const res = await api.getOrderByRef(txnRef);
        setPolledOrder(res.order);
        if (res.order.status !== 'PENDING') {
          setIsPolling(false);
          await refreshUserData();
        }
      } catch {
        setIsPolling(false);
      }
    },
    [user, refreshUserData],
  );

  // Return URL Polling (2s/lần, tối đa 15 lần — khớp sơ đồ Hình 5.2 Chương 5)
  useEffect(() => {
    if (!returnTxnRef || !user) return;
    setIsPolling(true);
    setPollingCount(1);
    pollReturnOrder(returnTxnRef);
  }, [returnTxnRef, user, pollReturnOrder]);

  useEffect(() => {
    if (!isPolling || !returnTxnRef || pollingCount >= 15) {
      if (pollingCount >= 15) setIsPolling(false);
      return;
    }
    const timer = setTimeout(() => {
      setPollingCount((c) => c + 1);
      pollReturnOrder(returnTxnRef);
    }, 2000);
    return () => clearTimeout(timer);
  }, [isPolling, pollingCount, returnTxnRef, pollReturnOrder]);

  const handleCancelOrder = async (ref) => {
    setCancellingRef(ref);
    try {
      await api.cancelOrder(ref);
      await refreshUserData();
      if (polledOrder?.transaction_ref === ref) {
        await pollReturnOrder(ref);
      }
      showToast(`Đã hủy đơn hàng ${ref}.`, 'info');
    } catch (err) {
      showToast(err.message, 'info');
    } finally {
      setCancellingRef(null);
    }
  };

  if (!user) {
    return (
      <main className="max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="edu-card p-10 text-center max-w-lg mx-auto">
          <h1 className="text-[24px] font-extrabold text-[#0F172A]">Vui lòng đăng nhập</h1>
          <p className="text-[14.5px] text-[#64748B] mt-2">
            Đăng nhập tài khoản EduShare để theo dõi lịch sử giao dịch và trạng thái xác nhận IPN từ VNPay.
          </p>
          <button
            type="button"
            onClick={() => navigate('auth')}
            className="mt-5 px-6 py-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14.5px] font-bold cursor-pointer"
          >
            Đi tới trang đăng nhập
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11.5px] font-bold tracking-wider uppercase text-[#2563EB]">
            EDUSHARE / ĐỐI SOÁT GIAO DỊCH VNPAY
          </p>
          <h1 className="text-[28px] sm:text-[32px] font-extrabold text-[#0F172A] tracking-tight mt-1">
            Lịch sử giao dịch &amp; Trạng thái đơn hàng
          </h1>
          <p className="text-[14px] text-[#64748B] mt-1">
            Trạng thái thanh toán được chốt độc lập qua kênh IPN máy chủ–máy chủ (HMAC-SHA512) và đồng bộ tự động.
          </p>
        </div>

        <button
          type="button"
          onClick={() => refreshUserData()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] text-[13.5px] font-bold cursor-pointer self-start"
        >
          <RefreshCw className="w-4 h-4" />
          Làm mới trạng thái
        </button>
      </div>

      {/* Return URL Polling Status Box (Hình 5.2 & 5.3 Chương 5) */}
      {polledOrder && (
        <section className="edu-card mt-6 p-6 sm:p-7 border-2 border-blue-200 bg-[#EFF6FF]/40">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[#1D4ED8]" />
                <span className="text-[12px] font-extrabold uppercase tracking-wider text-[#1D4ED8]">
                  KẾT QUẢ CHUYỂN HƯỚNG RETURN URL · {polledOrder.transaction_ref}
                </span>
              </div>

              <h2 className="text-[22px] font-extrabold text-[#0F172A] mt-2">
                {polledOrder.status === 'PENDING'
                  ? `Đang xác nhận giao dịch từ VNPay IPN... (${pollingCount}/15)`
                  : polledOrder.status === 'PAID'
                  ? 'Thanh toán thành công! Quyền học đã được kích hoạt.'
                  : polledOrder.status === 'CANCELLED'
                  ? 'Giao dịch đã bị hủy.'
                  : 'Giao dịch không thành công hoặc đã hết hạn.'}
              </h2>

              <p className="text-[14px] text-[#475569] mt-1">
                Số tiền: <strong>{formatVND(polledOrder.total_amount)}</strong> · Loại đơn:{' '}
                <strong>{ORDER_TYPE_LABEL[polledOrder.order_type] || polledOrder.order_type}</strong>
                {polledOrder.gateway_txn_no ? ` · Mã GD VNPay: ${polledOrder.gateway_txn_no}` : ''}
              </p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {polledOrder.status === 'PAID' && polledOrder.course_id && (
                <button
                  type="button"
                  onClick={() => navigate('learning', { courseId: polledOrder.course_id })}
                  className="px-5 py-2.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-[#0F172A] text-[14px] font-bold cursor-pointer"
                >
                  Vào học ngay
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setPolledOrder(null);
                  setReturnTxnRef('');
                  window.history.replaceState({}, '', '/');
                }}
                className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-[#475569] text-[13.5px] font-semibold cursor-pointer"
              >
                Ẩn thông báo
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Orders Table */}
      <section className="edu-card mt-6 p-6 sm:p-7">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-[18px] font-extrabold text-[#0F172A]">
            Danh sách đơn hàng ({orders.length} giao dịch)
          </h2>
          <span className="text-[12.5px] text-[#64748B]">Chỉ hiển thị đơn hàng thuộc tài khoản chính chủ (IDOR protected)</span>
        </div>

        {orders.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-[16px] font-bold text-[#0F172A]">Bạn chưa có giao dịch nào</p>
            <button
              type="button"
              onClick={() => navigate('explore')}
              className="mt-4 px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-[14px] font-bold cursor-pointer"
            >
              Khám phá khóa học
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  <th className="py-3.5 px-4 rounded-l-xl">Mã đơn</th>
                  <th className="py-3.5 px-4">Nội dung &amp; Loại đơn</th>
                  <th className="py-3.5 px-4">Số tiền</th>
                  <th className="py-3.5 px-4">Cổng / Mã GD</th>
                  <th className="py-3.5 px-4">Trạng thái</th>
                  <th className="py-3.5 px-4 rounded-r-xl">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13.5px]">
                {orders.map((ord) => {
                  const meta = STATUS_META[ord.status] || STATUS_META.PENDING;
                  const Icon = meta.icon;
                  return (
                    <tr key={ord.order_id} className="hover:bg-slate-50/70">
                      <td className="py-4 px-4">
                        <p className="font-bold text-[#0F172A] tabular-nums">{ord.transaction_ref}</p>
                        <p className="text-[11.5px] text-[#64748B] mt-0.5">
                          {new Date(ord.created_at).toLocaleString('vi-VN')}
                        </p>
                      </td>
                      <td className="py-4 px-4">
                        <p className="font-bold text-[#0F172A]">
                          {ord.course
                            ? `${ord.course.code} · ${ord.course.title}`
                            : ord.plan
                            ? ord.plan.name
                            : ORDER_TYPE_LABEL[ord.order_type]}
                        </p>
                        <p className="text-[12px] text-[#64748B] mt-0.5">
                          {ORDER_TYPE_LABEL[ord.order_type]}
                          {ord.quantity > 1 ? ` (${ord.quantity} sinh viên)` : ''}
                        </p>
                        {ord.order_members && ord.order_members.length > 1 && (
                          <p className="text-[11.5px] text-[#1D4ED8] mt-1">
                            Nhóm: {ord.order_members.map((m) => m.member?.edu_email).join(', ')}
                          </p>
                        )}
                      </td>
                      <td className="py-4 px-4 tabular-nums">
                        <p className="font-extrabold text-[#0F172A]">{formatVND(ord.total_amount)}</p>
                        {ord.discount_amount > 0 && (
                          <p className="text-[11.5px] text-[#15803D]">
                            Giảm {formatVND(ord.discount_amount)}
                          </p>
                        )}
                      </td>
                      <td className="py-4 px-4 text-[#475569]">
                        <p className="font-semibold">{ord.payment_method}</p>
                        <p className="text-[11.5px] text-[#64748B] tabular-nums">
                          {ord.gateway_txn_no ? `Txn: ${ord.gateway_txn_no}` : 'Chờ IPN'}
                        </p>
                      </td>
                      <td className="py-4 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[12px] font-bold ${meta.badgeClass}`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        {ord.status === 'PENDING' && (
                          <button
                            type="button"
                            disabled={cancellingRef === ord.transaction_ref}
                            onClick={() => handleCancelOrder(ord.transaction_ref)}
                            className="px-3 py-1.5 rounded-lg bg-[#FEF2F2] hover:bg-red-100 text-[#B91C1C] text-[12px] font-bold cursor-pointer disabled:opacity-50"
                          >
                            {cancellingRef === ord.transaction_ref ? 'Đang hủy...' : 'Hủy đơn'}
                          </button>
                        )}
                        {ord.status === 'PAID' && ord.course_id && (
                          <button
                            type="button"
                            onClick={() => navigate('learning', { courseId: ord.course_id })}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] text-[12px] font-bold cursor-pointer"
                          >
                            Vào học <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
