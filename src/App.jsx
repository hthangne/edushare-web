import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import Header from './components/Header';
import ShareCodeModal from './components/ShareCodeModal';
import MembershipModal from './components/MembershipModal';
import StudentVerifyModal from './components/StudentVerifyModal';
import ExpiredSessionModal from './components/ExpiredSessionModal';
import Toast from './components/Toast';

import AuthPage from './pages/AuthPage';
import ExplorePage from './pages/ExplorePage';
import CourseDetailPage from './pages/CourseDetailPage';
import CheckoutPage from './pages/CheckoutPage';
import OrdersPage from './pages/OrdersPage';
import LearningHubPage from './pages/LearningHubPage';
import InstructorStudioPage from './pages/InstructorStudioPage';
import AdminPage from './pages/AdminPage';

function AppShell() {
  const { route, apiConnected } = useApp();

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      <Header />
      {!apiConnected && (
        <div className="bg-[#FEF2F2] border-b border-red-200 px-4 py-2 text-center text-[12.5px] font-semibold text-[#B91C1C]">
          Chưa kết nối được tới Backend API NestJS. Hãy chạy <code>npm run dev</code> trong thư mục <code>server/</code> (cổng 4000).
        </div>
      )}
      <div className="flex-1">
        {route === 'auth' && <AuthPage />}
        {route === 'explore' && <ExplorePage />}
        {route === 'detail' && <CourseDetailPage />}
        {route === 'checkout' && <CheckoutPage />}
        {route === 'orders' && <OrdersPage />}
        {route === 'learning' && <LearningHubPage />}
        {route === 'studio' && <InstructorStudioPage />}
        {route === 'admin' && <AdminPage />}
      </div>

      {/* Global Modals & Toast */}
      <ShareCodeModal />
      <MembershipModal />
      <StudentVerifyModal />
      <ExpiredSessionModal />
      <Toast />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
