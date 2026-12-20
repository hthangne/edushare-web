import React, { useEffect, useState, useCallback } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Lock,
  FileSearch,
  Check,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { formatVND } from '../data/initialData';

export default function AdminPage() {
  const { user, navigate, showToast, refreshCatalog } = useApp();

  const [integrity, setIntegrity] = useState(null);
  const [pendingCourses, setPendingCourses] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [decryptedKyc, setDecryptedKyc] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadAllAdminData = useCallback(async () => {
    if (!user || user.role !== 'ADMIN') return;
    setLoading(true);
    try {
      const [intRes, crsRes, logRes] = await Promise.all([
        api.runAdminIntegrity(),
        api.getAdminPendingCourses(),
        api.getAdminAuditLogs(),
      ]);
      setIntegrity(intRes);
      setPendingCourses(crsRes.courses || []);
      setAuditLogs(logRes.logs || []);
    } catch (err) {
      showToast(err.message, 'info');
    } finally {
      setLoading(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    loadAllAdminData();
  }, [loadAllAdminData]);

  const handleReviewCourse = async (courseId, decision) => {
    try {
      await api.reviewAdminCourse(courseId, decision);
      await loadAllAdminData();
      await refreshCatalog();
      showToast(
        decision === 'PUBLISHED' ? 'Đã phê duyệt và phát hành khóa học.' : 'Đã từ chối khóa học.',
        'success',
      );
    } catch (err) {
      showToast(err.message, 'info');
    }
  };

  const handleDecryptKyc = async (instructorId = 'usr-inst-nam') => {
    try {
      const res = await api.getAdminInstructorKyc(instructorId);
      setDecryptedKyc(res);
      await loadAllAdminData();
      showToast('Đã giải mã hồ sơ định danh AES-256-GCM và ghi Audit Log.', 'success');
    } catch (err) {
      showToast(err.message, 'info');
    }
  };

  if (!user || user.role !== 'ADMIN') {
    return (
      <main className="max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="edu-card p-10 text-center max-w-lg mx-auto">
          <Lock className="w-10 h-10 text-[#DC2626] mx-auto" />
          <h1 className="text-[24px] font-extrabold text-[#0F172A] mt-3">
            Truy cập bị từ chối (HTTP 403 Forbidden)
          </h1>
          <p className="text-[14.5px] text-[#64748B] mt-2">
            Trang Quản trị &amp; Kiểm toán Bảo mật chỉ dành cho vai trò <strong>ADMIN</strong> theo ma trận RBAC.
          </p>
          <button
            type="button"
            onClick={() => navigate('auth')}
            className="mt-5 px-6 py-3 rounded-xl bg-[#2563EB] text-white text-[14px] font-bold cursor-pointer"
          >
            Đăng nhập tài khoản Admin
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11.5px] font-bold tracking-wider uppercase text-[#2563EB]">
            EDUSHARE / ADMIN SECURITY &amp; INTEGRITY CONSOLE
          </p>
          <h1 className="text-[28px] sm:text-[32px] font-extrabold text-[#0F172A] tracking-tight mt-1">
            Quản trị Bảo mật, Toàn vẹn &amp; Kiểm toán
          </h1>
        </div>

        <button
          type="button"
          onClick={loadAllAdminData}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13.5px] font-bold cursor-pointer self-start"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Chạy lại kiểm tra
        </button>
      </div>

      {/* 1. Data Integrity 5 Invariants Panel */}
      <section className="edu-card p-6 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-[20px] font-extrabold text-[#0F172A] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#15803D]" />
              Kiểm tra toàn vẹn dữ liệu (5 bất biến tài chính &amp; quyền học)
            </h2>
            <p className="text-[13.5px] text-[#64748B] mt-1">
              Đối chiếu tự động công thức đơn hàng, lịch sử trạng thái, sổ cái Revenue Ledger, giới hạn Share slot và tính nhất quán Pass/Group. Chỉ đọc, không sửa ghi.
            </p>
          </div>
          {integrity && (
            <span
              className={`px-3.5 py-1.5 rounded-xl text-[12.5px] font-bold tabular-nums shrink-0 ${
                integrity.allPassed
                  ? 'bg-[#ECFDF5] text-[#15803D]'
                  : 'bg-[#FEF2F2] text-[#DC2626]'
              }`}
            >
              {integrity.allPassed ? '5/5 bất biến đạt' : 'Phát hiện sai lệch'} · {integrity.durationMs} ms
            </span>
          )}
        </div>

        <div className="mt-5 space-y-2.5">
          {(integrity?.checks || []).map((chk) => (
            <div
              key={chk.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200/70"
            >
              <div className="flex items-start gap-3">
                {chk.passed ? (
                  <CheckCircle2 className="w-5 h-5 text-[#15803D] shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
                )}
                <div>
                  <p className="text-[14.5px] font-bold text-[#0F172A]">
                    {chk.name}{' '}
                    <span className={chk.passed ? 'text-[#15803D]' : 'text-[#DC2626]'}>
                      — {chk.passed ? 'đạt' : `${chk.violations} vi phạm`}
                    </span>
                  </p>
                  <p className="text-[12px] text-[#64748B] font-mono mt-0.5">{chk.formula}</p>
                </div>
              </div>
              <span className="text-[11.5px] font-bold px-2.5 py-1 rounded-md bg-white border border-slate-200 text-[#475569] self-start sm:self-center">
                {chk.id}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Encrypted Instructor KYC (AES-256-GCM) & Pending Courses */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 edu-card p-6">
          <h2 className="text-[18px] font-extrabold text-[#0F172A] flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#2563EB]" />
            Định danh Giảng viên (AES-256-GCM)
          </h2>
          <p className="text-[13px] text-[#64748B] mt-1">
            CCCD, Mã số thuế và Số tài khoản giảng viên được mã hóa AES-256-GCM ở trạng thái nghỉ. Mọi thao tác giải mã của Admin đều bị ghi vết vào Audit Log.
          </p>

          <button
            type="button"
            onClick={() => handleDecryptKyc('usr-inst-nam')}
            className="mt-4 px-4 py-2.5 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] text-[13.5px] font-bold cursor-pointer"
          >
            Giải mã KYC: ThS. Trần Hoàng Nam
          </button>

          {decryptedKyc && (
            <div className="mt-4 p-4 rounded-xl bg-[#F8FAFC] border border-blue-200 text-[13.5px] space-y-1.5">
              <p>
                <strong>Giảng viên:</strong> {decryptedKyc.fullName} ({decryptedKyc.email})
              </p>
              <p className="font-mono">
                <strong>CCCD:</strong> {decryptedKyc.cccd}
              </p>
              <p className="font-mono">
                <strong>Mã số thuế:</strong> {decryptedKyc.taxCode}
              </p>
              <p className="font-mono">
                <strong>Tài khoản chi trả:</strong> {decryptedKyc.bankAccount} ({decryptedKyc.bankName})
              </p>
            </div>
          )}
        </section>

        <section className="lg:col-span-6 edu-card p-6">
          <h2 className="text-[18px] font-extrabold text-[#0F172A]">
            Khóa học chờ phê duyệt ({pendingCourses.length})
          </h2>
          <div className="mt-4 space-y-3">
            {pendingCourses.length === 0 ? (
              <p className="text-[13.5px] text-[#64748B]">Không có khóa học nào đang chờ xét duyệt.</p>
            ) : (
              pendingCourses.map((c) => (
                <div
                  key={c.course_id}
                  className="p-4 rounded-xl bg-[#F8FAFC] flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-[14.5px] font-bold text-[#0F172A]">
                      {c.code} · {c.title}
                    </p>
                    <p className="text-[12.5px] text-[#64748B]">
                      {c.instructor_name} · {formatVND(c.individual_price)} · {c.status}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleReviewCourse(c.course_id, 'PUBLISHED')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#ECFDF5] hover:bg-emerald-100 text-[#15803D] text-[12px] font-bold cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" /> Duyệt
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReviewCourse(c.course_id, 'REJECTED')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FEF2F2] hover:bg-red-100 text-[#DC2626] text-[12px] font-bold cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" /> Từ chối
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* 3. Audit Trail Logs */}
      <section className="edu-card p-6 sm:p-7">
        <h2 className="text-[18px] font-extrabold text-[#0F172A] flex items-center gap-2">
          <FileSearch className="w-5 h-5 text-[#2563EB]" />
          Nhật ký kiểm toán bảo mật (Audit Trail — {auditLogs.length} bản ghi gần nhất)
        </h2>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px] text-[13px]">
            <thead>
              <tr className="bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                <th className="py-3 px-3 rounded-l-xl">Thời gian</th>
                <th className="py-3 px-3">Hành động</th>
                <th className="py-3 px-3">Chủ thể (Vai trò)</th>
                <th className="py-3 px-3">Đối tượng</th>
                <th className="py-3 px-3 rounded-r-xl">Chi tiết / IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/80">
                  <td className="py-3 px-3 text-[#64748B] whitespace-nowrap tabular-nums">
                    {new Date(log.created_at).toLocaleString('vi-VN')}
                  </td>
                  <td className="py-3 px-3 font-mono font-bold text-[#1E40AF]">{log.action}</td>
                  <td className="py-3 px-3 text-[#0F172A]">
                    {log.actor?.edu_email || 'SYSTEM'}{' '}
                    <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-[#475569]">
                      {log.actor_role}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-[#475569]">
                    {log.target_type} {log.target_id ? `(${log.target_id.slice(0, 14)})` : ''}
                  </td>
                  <td className="py-3 px-3 text-[#64748B] font-mono text-[11.5px] max-w-xs truncate">
                    {log.metadata_json} {log.ip_address ? `· IP:${log.ip_address}` : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
