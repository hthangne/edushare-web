import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { INITIAL_COURSES } from '../data/initialData';
import { api, getAuthToken, setAuthToken } from '../services/api';

const AppContext = createContext(null);

function getInitialRouteAndReturnRef() {
  const params = new URLSearchParams(window.location.search);
  const txnRef = params.get('vnp_TxnRef');
  if (txnRef || window.location.pathname.includes('payment-result')) {
    return { initialRoute: 'orders', returnTxnRef: txnRef || '' };
  }
  return { initialRoute: getAuthToken() ? 'explore' : 'auth', returnTxnRef: '' };
}

export function AppProvider({ children }) {
  const { initialRoute, returnTxnRef: bootTxnRef } = getInitialRouteAndReturnRef();

  const [route, setRoute] = useState(initialRoute);
  const [returnTxnRef, setReturnTxnRef] = useState(bootTxnRef);
  const [apiConnected, setApiConnected] = useState(true);
  const [loading, setLoading] = useState(false);

  const [user, setUser] = useState(null);
  const [planLimits, setPlanLimits] = useState({
    code: 'FREE',
    name: 'Gói Free',
    maxSlots: 5,
    maxMinutes: 60,
    freePassQuota: 1,
  });
  const [courses, setCourses] = useState(INITIAL_COURSES);
  const [plans, setPlans] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [orders, setOrders] = useState([]);

  const [selectedCourseId, setSelectedCourseId] = useState('co3027');
  const [checkoutConfig, setCheckoutConfig] = useState({
    courseId: 'co3027',
    mode: 'group', // 'group' | 'individual' | 'subscription'
    planCode: 'EDU_PLUS',
  });
  const [learningCourseId, setLearningCourseId] = useState('co3027');

  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareModalDefaultCode, setShareModalDefaultCode] = useState('EDU8X2K9');
  const [membershipModalOpen, setMembershipModalOpen] = useState(false);
  const [studentVerifyModalOpen, setStudentVerifyModalOpen] = useState(false);
  const [expiredModalOpen, setExpiredModalOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ id: Date.now(), message, type });
    setTimeout(() => {
      setToast((curr) => (curr && Date.now() - curr.id >= 3400 ? null : curr));
    }, 3500);
  }, []);

  const refreshCatalog = useCallback(async () => {
    try {
      const data = await api.listCourses();
      if (Array.isArray(data.courses) && data.courses.length > 0) {
        setCourses(data.courses);
      }
      if (Array.isArray(data.plans)) {
        setPlans(data.plans);
      }
      setApiConnected(true);
    } catch {
      setApiConnected(false);
    }
  }, []);

  const refreshUserData = useCallback(async () => {
    if (!getAuthToken()) {
      setUser(null);
      setEnrollments([]);
      setOrders([]);
      return;
    }
    try {
      const meData = await api.getMe();
      setUser(meData.user);
      if (meData.planLimits) setPlanLimits(meData.planLimits);

      const [enrRes, ordRes] = await Promise.all([
        api.getMyEnrollments().catch(() => ({ enrollments: [] })),
        api.getMyOrders().catch(() => ({ orders: [] })),
      ]);
      setEnrollments(enrRes.enrollments || []);
      setOrders(ordRes.orders || []);
      setApiConnected(true);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        setAuthToken('');
        setUser(null);
      }
    }
  }, []);

  useEffect(() => {
    refreshCatalog();
    refreshUserData();
  }, [refreshCatalog, refreshUserData]);

  // Real-time 1s countdown for client display (server enforces actual expires_at!)
  useEffect(() => {
    const interval = setInterval(() => {
      setEnrollments((prev) =>
        prev.map((e) => {
          let updated = e;
          if (e.accessType === 'SHARED_TEMP' && e.isActive && typeof e.remainingSeconds === 'number') {
            const nextSec = Math.max(0, e.remainingSeconds - 1);
            updated = { ...updated, remainingSeconds: nextSec, isActive: nextSec > 0 };
            if (nextSec === 0 && e.remainingSeconds > 0) {
              setExpiredModalOpen(true);
            }
          }
          if (e.activeShareSession && e.activeShareSession.remainingSeconds > 0) {
            const nextShareSec = Math.max(0, e.activeShareSession.remainingSeconds - 1);
            updated = {
              ...updated,
              activeShareSession:
                nextShareSec > 0
                  ? { ...e.activeShareSession, remainingSeconds: nextShareSec }
                  : null,
            };
          }
          return updated;
        }),
      );
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const navigate = useCallback((nextRoute, opts = {}) => {
    if (opts.courseId) {
      if (nextRoute === 'detail') setSelectedCourseId(opts.courseId);
      if (nextRoute === 'learning') setLearningCourseId(opts.courseId);
      if (nextRoute === 'checkout') {
        setCheckoutConfig({
          courseId: opts.courseId,
          mode: opts.mode || 'group',
          planCode: opts.planCode || 'EDU_PLUS',
        });
      }
    } else if (nextRoute === 'checkout' && opts.mode === 'subscription') {
      setCheckoutConfig({
        courseId: 'co3027',
        mode: 'subscription',
        planCode: opts.planCode || 'EDU_PLUS',
      });
    }
    if (opts.txnRef) {
      setReturnTxnRef(opts.txnRef);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleAuthSuccess = useCallback(
    async (accessToken, userObj) => {
      setAuthToken(accessToken);
      setUser(userObj);
      await refreshUserData();
      await refreshCatalog();
      if (userObj.role === 'ADMIN') setRoute('admin');
      else if (userObj.role === 'INSTRUCTOR') setRoute('studio');
      else setRoute('explore');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [refreshCatalog, refreshUserData],
  );

  const logout = useCallback(async () => {
    try {
      if (getAuthToken()) {
        await api.logout();
      }
    } catch {
      // Ignore network errors on logout
    }
    setAuthToken('');
    setUser(null);
    setEnrollments([]);
    setOrders([]);
    setStudentVerifyModalOpen(false);
    setShareModalOpen(false);
    setMembershipModalOpen(false);
    setRoute('auth');
    showToast('Đã đăng xuất và thu hồi phiên đăng nhập (JTI Blacklist).', 'info');
  }, [showToast]);

  const activateAccessCode = useCallback(
    async (rawCode) => {
      const code = String(rawCode || '').trim().toUpperCase();
      if (!code) return { ok: false, error: 'Vui lòng nhập mã Share ID hoặc mã Pass.' };
      if (!user) {
        return { ok: false, error: 'Vui lòng đăng nhập tài khoản sinh viên trước khi kích hoạt mã.' };
      }

      try {
        const isPass = code.startsWith('PASS');
        const res = isPass ? await api.redeemPass(code) : await api.redeemShare(code);
        await refreshUserData();
        setLearningCourseId(res.courseId);
        setShareModalOpen(false);
        setRoute('learning');
        showToast(
          isPass
            ? `Đã nhận chuyển nhượng khóa học (${res.courseCode}) bằng mã ${code}!`
            : `Đã tham gia phiên học Share ID ${code} (${res.courseCode}).`,
          'success',
        );
        return { ok: true, courseId: res.courseId };
      } catch (err) {
        return { ok: false, error: err.message || 'Không thể kích hoạt mã.' };
      }
    },
    [user, refreshUserData, showToast],
  );

  // Compatibility bridge for components reading `state.courses`, `state.user`, etc.
  const state = {
    user: user
      ? {
          verified: Boolean(user.isVerified),
          email: user.email,
          shortName: user.shortName,
          fullName: user.fullName,
          schoolCode: user.universityCode,
          schoolName: user.schoolName,
          role: user.role,
          plan: user.currentPlan === 'FREE' ? 'free' : 'pro',
          currentPlan: user.currentPlan,
          planExpiresAt: user.planExpiresAt,
        }
      : {
          verified: false,
          email: '',
          shortName: '',
          fullName: '',
          schoolCode: 'HCMUT',
          schoolName: 'ĐH Bách Khoa TP.HCM',
          role: 'GUEST',
          plan: 'free',
          currentPlan: 'FREE',
        },
    courses,
    plans,
    enrollmentsByCourse: Object.fromEntries(enrollments.map((e) => [e.courseId, e])),
    enrollments,
    orders,
  };

  const getPlanLimits = useCallback(() => planLimits, [planLimits]);

  const value = {
    state,
    user,
    courses,
    plans,
    enrollments,
    orders,
    apiConnected,
    loading,
    setLoading,
    route,
    navigate,
    returnTxnRef,
    setReturnTxnRef,
    selectedCourseId,
    setSelectedCourseId,
    checkoutConfig,
    setCheckoutConfig,
    learningCourseId,
    setLearningCourseId,
    shareModalOpen,
    setShareModalOpen,
    shareModalDefaultCode,
    setShareModalDefaultCode,
    membershipModalOpen,
    setMembershipModalOpen,
    studentVerifyModalOpen,
    setStudentVerifyModalOpen,
    expiredModalOpen,
    setExpiredModalOpen,
    toast,
    showToast,
    getPlanLimits,
    handleAuthSuccess,
    logout,
    refreshCatalog,
    refreshUserData,
    activateAccessCode,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
