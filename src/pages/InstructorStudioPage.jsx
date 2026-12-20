import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Download, Lock, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatVND } from '../data/initialData';
import { api } from '../services/api';
import Modal from '../components/Modal';

export default function InstructorStudioPage() {
  const { user, navigate, showToast } = useApp();

  const [overview, setOverview] = useState(null);
  const [createModal, setCreateModal] = useState(false);
  const [kycModal, setKycModal] = useState(false);

  const [title, setTitle] = useState('Ôn tập Thương mại điện tử · HK261');
  const [schoolAndCode, setSchoolAndCode] = useState('HCMUT / CO3027');
  const [price, setPrice] = useState('250000');

  const [cccd, setCccd] = useState('079201018492');
  const [taxCode, setTaxCode] = useState('8451920384');
  const [bankAccount, setBankAccount] = useState('19036281940218');
  const [bankName, setBankName] = useState('Techcombank CN TP.HCM');

  const loadOverview = useCallback(async () => {
    if (!user || (user.role !== 'INSTRUCTOR' && user.role !== 'ADMIN')) return;
    try {
      const res = await api.getInstructorOverview();
      setOverview(res);
    } catch (err) {
      showToast(err.message, 'info');
    }
  }, [user, showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleCreateCourse = async (e) => {
    e.preventDefault();
    try {
      await api.createInstructorCourse({
        title,
        schoolAndCode,
        price: Number(price),
        supportsPass: true,
      });
      setCreateModal(false);
      await loadOverview();
      showToast('Đã gửi khóa học mới sang trạng thái PENDING_REVIEW chờ Admin duyệt.', 'success');
    } catch (err) {
      showToast(err.message, 'info');
    }
  };

  const handleSaveKyc = async (e) => {
    e.preventDefault();
    try {
      await api.saveInstructorKyc({ cccd, taxCode, bankAccount, bankName });
      setKycModal(false);
      await loadOverview();
      showToast('Hồ sơ định danh đã mã hóa AES-256-GCM an toàn.', 'success');
    } catch (err) {
      showToast(err.message, 'info');
    }
  };

  const handleExportCsv = async () => {
    try {
      const csvText = await api.exportInstructorCsv();
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'edushare-revenue-safe.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('Đã xuất báo cáo doanh thu CSV (đã bật chống CSV Formula Injection).', 'success');
    } catch (err) {
      showToast(err.message, 'info');
    }
  };

  if (!user || (user.role !== 'INSTRUCTOR' && user.role !== 'ADMIN')) {
    return (
      <main className="max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="edu-card p-10 text-center max-w-lg mx-auto">
          <Lock className="w-10 h-10 text-[#DC2626] mx-auto" />
          <h1 className="text-[24px] font-extrabold text-[#0F172A] mt-3">
            Chỉ dành cho Giảng viên (RBAC Protected)
          </h1>
          <p className="text-[14.5px] text-[#64748B] mt-2">
            Hãy đăng nhập bằng tài khoản Giảng viên mẫu (<code>nam.tran@hcmut.edu.vn</code>) ở trang Đăng nhập.
          </p>
          <button
            type="button"
            onClick={() => navigate('auth')}
            className="mt-5 px-6 py-3 rounded-xl bg-[#2563EB] text-white text-[14px] font-bold cursor-pointer"
          >
            Đăng nhập Giảng viên
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-extrabold text-[#0F172A] tracking-tight">
            Instructor Studio
          </h1>
          <p className="text-[14.5px] text-[#64748B] mt-1">
            Xin chào {user.fullName} · Doanh thu đối soát theo Revenue Ledger (75% GMV).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setKycModal(true)}
            className="inline-flex items-center gap-1.5 px-4 h-[44px] rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] text-[13.5px] font-bold cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" /> Hồ sơ KYC (AES-256)
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-4 h-[44px] rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-[#0F172A] text-[13.5px] font-bold cursor-pointer"
          >
            <Download className="w-4 h-4" /> Xuất CSV an toàn
          </button>
          <button
            type="button"
            onClick={() => setCreateModal(true)}
            className="inline-flex items-center gap-1.5 px-5 h-[44px] rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-[#0F172A] text-[14px] font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Tạo khóa học
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <section className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="edu-card p-6">
          <p className="text-[13px] font-medium text-[#64748B]">Thực nhận Giảng viên (75%)</p>
          <p className="text-[26px] font-extrabold text-[#0F172A] mt-2 tabular-nums">
            {formatVND(overview?.monthlyRevenue || 0)}
          </p>
        </div>
        <div className="edu-card p-6">
          <p className="text-[13px] font-medium text-[#64748B]">Đơn đã quyết toán IPN</p>
          <p className="text-[26px] font-extrabold text-[#0F172A] mt-2 tabular-nums">
            {overview?.totalPurchases || 0}
          </p>
        </div>
        <div className="edu-card p-6">
          <p className="text-[13px] font-medium text-[#64748B]">Phiên Share ID</p>
          <p className="text-[26px] font-extrabold text-[#0F172A] mt-2 tabular-nums">
            {overview?.shareActivations || 0}
          </p>
        </div>
        <div className="edu-card p-6">
          <p className="text-[13px] font-medium text-[#64748B]">Hồ sơ KYC (AES-256-GCM)</p>
          <p className="text-[15px] font-bold text-[#15803D] mt-2 font-mono">
            {overview?.kycProfile ? `CCCD: ${overview.kycProfile.cccdMasked}` : 'Chưa cập nhật'}
          </p>
          {overview?.kycProfile && (
            <p className="text-[12px] text-[#64748B] mt-0.5 font-mono">
              STK: {overview.kycProfile.bankAccountMasked}
            </p>
          )}
        </div>
      </section>

      {/* Courses Table */}
      <section className="mt-6 edu-card p-6 sm:p-8">
        <h2 className="text-[20px] font-extrabold text-[#0F172A]">Khóa học của bạn (Chính chủ)</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                <th className="py-3 px-4 rounded-l-xl">Khóa học</th>
                <th className="py-3 px-4">Giá bán</th>
                <th className="py-3 px-4">Học viên</th>
                <th className="py-3 px-4">Share/Pass</th>
                <th className="py-3 px-4 rounded-r-xl">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[14px]">
              {(overview?.courses || []).map((row) => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="py-3.5 px-4 font-bold text-[#0F172A]">{row.name}</td>
                  <td className="py-3.5 px-4 tabular-nums">{formatVND(row.price)}</td>
                  <td className="py-3.5 px-4 tabular-nums">{row.purchases}</td>
                  <td className="py-3.5 px-4 tabular-nums">{row.shares}</td>
                  <td className="py-3.5 px-4 font-bold text-[#1D4ED8]">{row.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Create Course Modal */}
      <Modal open={createModal} onClose={() => setCreateModal(false)} maxWidth="max-w-[460px]">
        <form onSubmit={handleCreateCourse} className="space-y-4">
          <h2 className="text-[24px] font-extrabold text-[#0F172A]">Tạo khóa học mới</h2>
          <div>
            <label className="block text-[13px] font-bold mb-1">Tên khóa học</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full h-[44px] px-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200"
            />
          </div>
          <div>
            <label className="block text-[13px] font-bold mb-1">Trường / Mã môn</label>
            <input
              type="text"
              value={schoolAndCode}
              onChange={(e) => setSchoolAndCode(e.target.value)}
              className="w-full h-[44px] px-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200"
            />
          </div>
          <div>
            <label className="block text-[13px] font-bold mb-1">Giá bán lẻ (VNĐ)</label>
            <input
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full h-[44px] px-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200"
            />
          </div>
          <button type="submit" className="w-full h-[46px] rounded-xl bg-[#F97316] font-bold cursor-pointer">
            Gửi Admin xét duyệt
          </button>
        </form>
      </Modal>

      {/* Encrypted KYC Modal */}
      <Modal open={kycModal} onClose={() => setKycModal(false)} maxWidth="max-w-[460px]">
        <form onSubmit={handleSaveKyc} className="space-y-3.5">
          <p className="text-[11px] font-bold uppercase text-[#2563EB]">MÃ HÓA AES-256-GCM AT REST</p>
          <h2 className="text-[22px] font-extrabold text-[#0F172A]">Thông tin định danh &amp; đối soát</h2>
          <input
            type="text"
            value={cccd}
            onChange={(e) => setCccd(e.target.value)}
            placeholder="Số CCCD"
            className="w-full h-[44px] px-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 font-mono"
          />
          <input
            type="text"
            value={taxCode}
            onChange={(e) => setTaxCode(e.target.value)}
            placeholder="Mã số thuế cá nhân"
            className="w-full h-[44px] px-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 font-mono"
          />
          <input
            type="text"
            value={bankAccount}
            onChange={(e) => setBankAccount(e.target.value)}
            placeholder="Số tài khoản ngân hàng"
            className="w-full h-[44px] px-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 font-mono"
          />
          <input
            type="text"
            value={bankName}
            onChange={(e) => setBankName(e.target.value)}
            placeholder="Tên ngân hàng"
            className="w-full h-[44px] px-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200"
          />
          <button type="submit" className="w-full h-[46px] rounded-xl bg-[#2563EB] text-white font-bold cursor-pointer">
            Mã hóa AES-256-GCM &amp; Lưu
          </button>
        </form>
      </Modal>
    </main>
  );
}
