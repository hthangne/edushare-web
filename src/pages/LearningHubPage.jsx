import React, { useState } from 'react';
import {
  Play,
  Check,
  Download,
  Maximize2,
  CheckSquare,
  Square,
  ShieldCheck,
  Mail,
  UserX,
  Send,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatTimer } from '../data/initialData';
import { api } from '../services/api';
import Modal from '../components/Modal';
import LessonPreviewModal from '../components/LessonPreviewModal';
import MaterialsModal from '../components/MaterialsModal';

export default function LearningHubPage() {
  const {
    user,
    enrollments,
    learningCourseId,
    setLearningCourseId,
    navigate,
    getPlanLimits,
    setMembershipModalOpen,
    refreshUserData,
    showToast,
  } = useApp();

  const limits = getPlanLimits();

  const currentEnrollment =
    enrollments.find((e) => e.courseId === learningCourseId && e.isActive) ||
    enrollments.find((e) => e.courseId === learningCourseId) ||
    enrollments[0];

  const [selectedLessonId, setSelectedLessonId] = useState(null);
  const [streamLessonData, setStreamLessonData] = useState(null);
  const [signedUrlMeta, setSignedUrlMeta] = useState(null);
  const [materialsModalOpen, setMaterialsModalOpen] = useState(false);

  // Share by Email state
  const [shareEmailInput, setShareEmailInput] = useState('minhanh@hcmut.edu.vn');

  // Pass by Email (2-step) state
  const [passStep, setPassStep] = useState(null); // null | 'step1' | 'step2'
  const [passRecipientEmail, setPassRecipientEmail] = useState('duchuy@uit.edu.vn');
  const [passConfirmed, setPassConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!user) {
    return (
      <main className="max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="edu-card p-10 text-center max-w-xl mx-auto">
          <h1 className="text-[24px] font-extrabold text-[#0F172A]">Đăng nhập để vào Không gian học tập</h1>
          <button
            type="button"
            onClick={() => navigate('auth')}
            className="mt-5 px-6 py-3 rounded-xl bg-[#2563EB] text-white text-[14.5px] font-bold cursor-pointer"
          >
            Đăng nhập ngay
          </button>
        </div>
      </main>
    );
  }

  if (!currentEnrollment) {
    return (
      <main className="max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="edu-card p-10 text-center max-w-xl mx-auto">
          <h1 className="text-[24px] font-extrabold text-[#0F172A]">Bạn chưa có khóa học nào</h1>
          <p className="text-[14.5px] text-[#64748B] mt-2">
            Hãy khám phá khóa học trên sàn hoặc nhờ bạn bè Share / Pass trực tiếp vào email tài khoản của bạn.
          </p>
          <button
            type="button"
            onClick={() => navigate('explore')}
            className="mt-6 px-6 py-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14.5px] font-bold cursor-pointer"
          >
            Khám phá khóa học
          </button>
        </div>
      </main>
    );
  }

  const course = currentEnrollment.course;
  const allLessons = (course.chapters || []).flatMap((ch) => ch.lessons || []);
  const activeLesson =
    allLessons.find((l) => l.id === selectedLessonId) ||
    allLessons[0] || { id: `${course.id}-l1`, number: '01', title: course.title, duration: '18:24' };

  const isTempShare = currentEnrollment.accessType === 'SHARED_TEMP';
  const isPassedView = currentEnrollment.isPassed;
  const completedIds = currentEnrollment.completedLessonIds || [];
  const shareSession = currentEnrollment.activeShareSession;

  const handleOpenProtectedLesson = async (lesson = activeLesson) => {
    try {
      const signed = await api.issueSignedStreamUrl(course.id, lesson.id);
      setSignedUrlMeta(signed);
      const media = await api.fetchProtectedStream(signed.signedUrl);
      setStreamLessonData({
        id: media.lessonId,
        title: media.title,
        slides: media.slides,
      });
    } catch (err) {
      showToast(err.message, 'info');
      await refreshUserData();
    }
  };

  const handleToggleProgress = async (lessonId) => {
    try {
      await api.toggleProgress(currentEnrollment.enrollmentId, lessonId);
      await refreshUserData();
    } catch (err) {
      showToast(err.message, 'info');
    }
  };

  const handleShareToEmail = async (e) => {
    e.preventDefault();
    const target = shareEmailInput.trim();
    if (!target) return;
    setBusy(true);
    try {
      await api.createShare(currentEnrollment.enrollmentId, target);
      setShareEmailInput('');
      await refreshUserData();
      showToast(`Đã cấp quyền học tạm thời cho email ${target}!`, 'success');
    } catch (err) {
      showToast(err.message, 'info');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeShare = async (targetEmail) => {
    setBusy(true);
    try {
      await api.revokeShare(currentEnrollment.enrollmentId, targetEmail);
      await refreshUserData();
      showToast(
        targetEmail
          ? `Đã thu hồi quyền học của ${targetEmail} tức thì.`
          : 'Đã thu hồi toàn bộ quyền Share — mọi Signed URL của người nhận đã bị vô hiệu hóa.',
        'info',
      );
    } catch (err) {
      showToast(err.message, 'info');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmPass = async () => {
    if (!passConfirmed || !passRecipientEmail.trim()) return;
    setBusy(true);
    try {
      const res = await api.createPass(
        currentEnrollment.enrollmentId,
        true,
        passRecipientEmail.trim(),
      );
      setPassStep(null);
      setPassConfirmed(false);
      await refreshUserData();
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err.message, 'info');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-extrabold text-[#0F172A] tracking-tight">
            Không gian học tập
          </h1>
          <p className="text-[14.5px] text-[#64748B] mt-1">
            {course.code} · {course.title} · {course.instructor}
          </p>

          {enrollments.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 mt-3">
              {enrollments.map((enr) => (
                <button
                  key={enr.enrollmentId}
                  type="button"
                  onClick={() => {
                    setLearningCourseId(enr.courseId);
                    setSelectedLessonId(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-[12.5px] font-semibold cursor-pointer ${
                    enr.enrollmentId === currentEnrollment.enrollmentId
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-white border border-slate-200 text-[#475569]'
                  }`}
                >
                  {enr.course.code} ({enr.accessType})
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="shrink-0">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#ECFDF5] text-[#15803D] text-[12.5px] font-bold">
            <Check className="w-3.5 h-3.5" />
            {isPassedView
              ? 'Đã Pass · Không còn quyền học'
              : isTempShare
              ? 'SHARED_TEMP · Được Share qua Email'
              : `${currentEnrollment.accessType} · Đã kích hoạt`}
          </span>
        </div>
      </div>

      {isPassedView ? (
        <section className="edu-card mt-6 p-7 sm:p-10">
          <h2 className="text-[28px] font-extrabold text-[#0F172A]">
            {course.code} đã được Pass thành công
          </h2>
          <p className="text-[15px] text-[#64748B] mt-2">
            Quyền sở hữu (<code>PASSED_OWNER</code>) đã được chuyển trực tiếp vào tài khoản email người nhận. Quyền truy cập của bạn và toàn bộ phiên Share liên quan đã chấm dứt vĩnh viễn.
          </p>
          {currentEnrollment.passCode && (
            <p className="text-[13px] font-mono text-[#1D4ED8] mt-4">
              Mã tham chiếu kiểm toán chuyển nhượng: <strong>{currentEnrollment.passCode}</strong>
            </p>
          )}
          <button
            type="button"
            onClick={() => navigate('explore')}
            className="mt-6 px-6 py-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14.5px] font-bold cursor-pointer"
          >
            Khám phá khóa học mới
          </button>
        </section>
      ) : (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Left: Protected Stream Player & Lessons */}
          <div className="lg:col-span-8">
            <div className="rounded-[22px] bg-[#0F172A] text-white p-7 sm:p-9 shadow-md min-h-[300px] flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-block px-3 py-1 rounded-lg bg-white/10 text-slate-300 text-[11px] font-bold uppercase">
                    {activeLesson.chapterLabel || `BÀI ${activeLesson.number}`}
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 text-[11px] font-bold">
                    <ShieldCheck className="w-3.5 h-3.5" /> Signed URL Động (HMAC-SHA256)
                  </span>
                </div>

                <h2 className="text-[28px] sm:text-[34px] font-extrabold leading-tight mt-5 max-w-lg">
                  {activeLesson.title}
                </h2>

                <button
                  type="button"
                  onClick={() => handleOpenProtectedLesson(activeLesson)}
                  className="mt-6 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-blue-50 text-[#1D4ED8] text-[14px] font-bold cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-[#1D4ED8]" />
                  <span>Cấp Signed URL &amp; Phát bài giảng</span>
                </button>

                {signedUrlMeta && (
                  <p className="text-[12px] text-blue-200/80 font-mono mt-3 break-all">
                    TTL_URL = min(300s, T_remaining) = {signedUrlMeta.ttlSeconds}s · Hết hạn:{' '}
                    {new Date(signedUrlMeta.expiresAt).toLocaleTimeString('vi-VN')}
                  </p>
                )}
              </div>

              <div className="mt-7 flex items-center justify-between gap-4 text-[13px] text-slate-300 tabular-nums">
                <span>00:00</span>
                <div className="flex-1 h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div className="h-full w-1/3 rounded-full bg-[#2563EB]" />
                </div>
                <div className="flex items-center gap-3">
                  <span>{activeLesson.duration}</span>
                  <button
                    type="button"
                    onClick={() => handleOpenProtectedLesson(activeLesson)}
                    className="text-slate-300 hover:text-white cursor-pointer"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="mt-4 px-5 py-3.5 rounded-xl bg-[#DCEBFF]/85 text-[#1D4ED8] text-[13.5px] font-bold flex items-center justify-between gap-4">
              <span>
                Tiến độ: {completedIds.length} / {currentEnrollment.totalLessons} bài · {currentEnrollment.progressPercent}%
                {currentEnrollment.progressPercent >= 80 ? ' (Đủ điều kiện Pass ≥ 80%)' : ' (Cần ≥ 80% để Pass)'}
              </span>
              <div className="hidden sm:block w-28 h-2 rounded-full bg-white/75 overflow-hidden shrink-0">
                <div
                  className="h-full rounded-full bg-[#2563EB]"
                  style={{ width: `${currentEnrollment.progressPercent}%` }}
                />
              </div>
            </div>

            {/* Lessons List */}
            <div className="edu-card mt-5 p-5 sm:p-6">
              <h3 className="text-[16px] font-extrabold text-[#0F172A]">Danh sách bài giảng</h3>
              <div className="mt-4 space-y-2.5">
                {allLessons.map((lesson) => {
                  const isCurrent = lesson.id === activeLesson.id;
                  const isDone = completedIds.includes(lesson.id);
                  return (
                    <div
                      key={lesson.id}
                      className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl ${
                        isCurrent ? 'bg-[#EFF6FF] border border-blue-200' : 'bg-[#F8FAFC]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedLessonId(lesson.id)}
                        className="flex items-center gap-3 text-left flex-1 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                        <span className={`text-[14px] ${isCurrent ? 'font-bold text-[#0F172A]' : 'font-medium text-[#475569]'}`}>
                          {lesson.number}. {lesson.title}
                        </span>
                      </button>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-[13px] text-[#64748B] tabular-nums">{lesson.duration}</span>
                        {!isTempShare && (
                          <button
                            type="button"
                            onClick={() => handleToggleProgress(lesson.id)}
                            className={`text-[11.5px] font-semibold px-2.5 py-1 rounded-md cursor-pointer ${
                              isDone
                                ? 'bg-[#ECFDF5] text-[#15803D]'
                                : 'bg-white text-[#64748B] border border-slate-200'
                            }`}
                          >
                            {isDone ? 'Xong' : 'Hoàn thành'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMaterialsModalOpen(true)}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] text-[13.5px] font-bold cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Tải slide &amp; bài tập</span>
            </button>
          </div>

          {/* Right: Temp Share OR Owner Share/Pass-by-Email Hub */}
          <aside className="lg:col-span-4">
            {isTempShare ? (
              <div className="edu-card p-6 sm:p-7">
                <h2 className="text-[20px] font-extrabold text-[#1E40AF]">Quyền học được Share qua Email</h2>
                <p className="text-[13.5px] text-[#64748B] mt-2">
                  Thời hạn được kiểm soát trực tiếp trên Server (chống sửa đồng hồ máy tính).
                </p>
                <p className="text-[32px] font-extrabold text-[#9A3412] mt-4 tabular-nums">
                  {formatTimer(currentEnrollment.remainingSeconds || 0)}
                </p>
                <p className="text-[12.5px] text-[#B45309] mt-2">
                  Không được phép chia sẻ dây chuyền hoặc viết đánh giá công khai (Bảng 5.2b).
                </p>
              </div>
            ) : (
              <div className="edu-card p-6 sm:p-7">
                <h2 className="text-[20px] font-extrabold text-[#0F172A]">Share &amp; Pass theo Email</h2>
                <p className="text-[13px] text-[#64748B] mt-1">
                  Cấp quyền trực tiếp vào tài khoản email người nhận (không phát tán mã công khai). Giới hạn:{' '}
                  <strong>{limits.maxSlots} slot · {limits.maxMinutes} phút</strong>.
                </p>

                {/* Share to Email Form */}
                <form onSubmit={handleShareToEmail} className="mt-4 space-y-2.5">
                  <label className="block text-[12.5px] font-bold text-[#0F172A]">
                    Share khóa học cho Email (Gmail hoặc .edu.vn)
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      value={shareEmailInput}
                      onChange={(e) => setShareEmailInput(e.target.value)}
                      placeholder="minhanh@hcmut.edu.vn"
                      className="w-full h-[44px] pl-9 pr-3 rounded-xl bg-[#F8FAFC] border border-slate-200 focus:border-[#2563EB] focus:bg-white focus:outline-none text-[13.5px]"
                    />
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full h-[44px] rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-[#0F172A] text-[14px] font-bold cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Send className="w-4 h-4" />
                    <span>Share trực tiếp cho Email này</span>
                  </button>
                </form>

                {/* Active Share Session & List of Shared Emails */}
                {shareSession ? (
                  <div className="mt-4 rounded-2xl bg-[#FFF7ED] p-4 border border-orange-100">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded-md bg-[#FFEDD5] text-[#C2410C] text-[11px] font-extrabold uppercase">
                        ĐANG SHARE ({shareSession.usedSlots}/{shareSession.maxSlots} SLOT)
                      </span>
                      <span className="text-[15px] font-extrabold text-[#9A3412] tabular-nums">
                        {formatTimer(shareSession.remainingSeconds)}
                      </span>
                    </div>

                    {shareSession.activePeers && shareSession.activePeers.length > 0 ? (
                      <div className="mt-3 space-y-2">
                        {shareSession.activePeers.map((peer) => {
                          const peerEmail = typeof peer === 'string' ? peer : peer.email;
                          const peerName = typeof peer === 'string' ? peer : peer.fullName;
                          return (
                            <div
                              key={peerEmail}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white text-[12.5px]"
                            >
                              <div className="min-w-0">
                                <p className="font-bold text-[#0F172A] truncate">{peerName}</p>
                                <p className="text-[11px] text-[#64748B] truncate">{peerEmail}</p>
                              </div>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleRevokeShare(peerEmail)}
                                title="Thu hồi email này"
                                className="p-1.5 rounded-lg text-[#B91C1C] hover:bg-red-50 cursor-pointer shrink-0"
                              >
                                <UserX className="w-4 h-4" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[12.5px] text-[#64748B] mt-2.5">
                        Chưa có email nào được cấp quyền trong phiên này.
                      </p>
                    )}

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRevokeShare()}
                      className="w-full h-[38px] mt-3 rounded-xl bg-white hover:bg-red-50 text-[#B91C1C] text-[13px] font-bold cursor-pointer"
                    >
                      Thu hồi toàn bộ quyền Share
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 rounded-2xl bg-[#F8FAFC] p-4 text-[13px] text-[#64748B]">
                    Nhập email bạn bè ở trên để bắt đầu phiên Share có kiểm soát thời gian &amp; slot.
                  </div>
                )}

                {/* Pass to Email Trigger */}
                {currentEnrollment.accessType === 'OWNER' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPassConfirmed(false);
                      setPassStep('step1');
                    }}
                    className="w-full h-[46px] mt-4 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] text-[14px] font-bold cursor-pointer"
                  >
                    Pass khóa học cho Email (2 bước)
                  </button>
                ) : (
                  <p className="text-[12px] text-[#B45309] mt-4 p-3 rounded-xl bg-[#FFF7ED]">
                    Khóa học nhận từ Pass (<code>PASSED_OWNER</code>) bị khóa Pass lần 2 theo chính sách bảo vệ doanh thu giảng viên.
                  </p>
                )}

                <div className="mt-5 rounded-2xl bg-[#EFF6FF] p-5">
                  <p className="text-[14px] font-extrabold text-[#1E40AF]">Cần mở rộng 10 slot / 3 giờ?</p>
                  <button
                    type="button"
                    onClick={() => setMembershipModalOpen(true)}
                    className="mt-3 px-4 py-2 rounded-xl bg-[#1E40AF] text-white text-[13px] font-bold cursor-pointer"
                  >
                    Nâng cấp EduPlus / EduTeam
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      <LessonPreviewModal
        open={Boolean(streamLessonData)}
        onClose={() => setStreamLessonData(null)}
        lesson={streamLessonData}
        isCompleted={streamLessonData ? completedIds.includes(streamLessonData.id) : false}
        onToggleComplete={!isTempShare && streamLessonData ? () => handleToggleProgress(streamLessonData.id) : null}
      />

      <MaterialsModal open={materialsModalOpen} onClose={() => setMaterialsModalOpen(false)} course={course} />

      {/* Pass Step 1: Enter Recipient Email */}
      <Modal open={passStep === 'step1'} onClose={() => setPassStep(null)} maxWidth="max-w-[460px]">
        <p className="text-[11.5px] font-bold uppercase text-[#2563EB]">EDUSHARE / PASS CHO EMAIL (BƯỚC 1 / 2)</p>
        <h2 className="text-[24px] font-extrabold text-[#0F172A] mt-2">Chuyển nhượng khóa học cho Email</h2>
        <div className="mt-3 rounded-xl bg-[#FEF2F2] p-3.5 text-[13.5px] font-bold text-[#B91C1C]">
          Quyền truy cập của bạn và tất cả phiên Share đang mở sẽ chấm dứt vĩnh viễn. Yêu cầu tiến độ ≥ 80% (hiện tại: {currentEnrollment.progressPercent}%).
        </div>
        <div className="mt-4">
          <label className="block text-[13px] font-bold text-[#0F172A] mb-1.5">
            Email tài khoản người nhận Pass (Gmail hoặc .edu.vn)
          </label>
          <input
            type="email"
            required
            value={passRecipientEmail}
            onChange={(e) => setPassRecipientEmail(e.target.value)}
            placeholder="duchuy@uit.edu.vn"
            className="w-full h-[46px] px-4 rounded-xl bg-[#F8FAFC] border border-slate-200 focus:border-[#2563EB] focus:bg-white focus:outline-none text-[14.5px]"
          />
        </div>
        <div className="mt-5 space-y-2.5">
          <button
            type="button"
            disabled={!passRecipientEmail.trim().includes('@')}
            onClick={() => setPassStep('step2')}
            className="w-full h-[46px] rounded-xl bg-[#1E40AF] disabled:opacity-50 text-white font-bold cursor-pointer"
          >
            Tiếp tục bước 2
          </button>
          <button
            type="button"
            onClick={() => setPassStep(null)}
            className="w-full h-[44px] rounded-xl bg-[#F1F5F9] text-[#64748B] font-bold cursor-pointer"
          >
            Giữ lại khóa học
          </button>
        </div>
      </Modal>

      {/* Pass Step 2: Confirm Irreversible Transfer */}
      <Modal open={passStep === 'step2'} onClose={() => setPassStep(null)} maxWidth="max-w-[460px]">
        <p className="text-[11.5px] font-bold uppercase text-[#2563EB]">EDUSHARE / XÁC NHẬN PASS (BƯỚC 2 / 2)</p>
        <h2 className="text-[24px] font-extrabold text-[#0F172A] mt-2">Xác nhận chuyển nhượng</h2>
        <p className="text-[14px] text-[#475569] mt-2">
          Người nhận quyền sở hữu mới: <strong className="text-[#1E40AF]">{passRecipientEmail}</strong>
        </p>
        <button
          type="button"
          onClick={() => setPassConfirmed((v) => !v)}
          className={`w-full mt-4 px-4 py-4 rounded-xl flex items-center justify-center gap-2.5 text-[14px] font-bold cursor-pointer ${
            passConfirmed ? 'bg-[#EFF6FF] text-[#1E40AF] border border-blue-200' : 'bg-[#F1F5F9] text-[#0F172A]'
          }`}
        >
          {passConfirmed ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5" />}
          <span>Tôi hiểu và đồng ý mất quyền truy cập vĩnh viễn</span>
        </button>
        <button
          type="button"
          disabled={!passConfirmed || busy}
          onClick={handleConfirmPass}
          className="w-full h-[48px] mt-5 rounded-xl bg-[#DC2626] disabled:opacity-40 text-white font-bold cursor-pointer"
        >
          {busy ? 'Đang chuyển nhượng...' : `Xác nhận Pass cho ${passRecipientEmail}`}
        </button>
      </Modal>
    </main>
  );
}
