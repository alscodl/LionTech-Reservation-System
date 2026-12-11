import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/AuthContext.jsx';
import Layout from './components/Layout.jsx';
import LoginPage from './pages/LoginPage.jsx';
import ResourcesPage from './pages/ResourcesPage.jsx';
import MyReservationsPage from './pages/MyReservationsPage.jsx';
import AdminPendingPage from './pages/AdminPendingPage.jsx';
import AdminReservationsPage from './pages/AdminReservationsPage.jsx';
import AdminResourcesPage from './pages/AdminResourcesPage.jsx';

/*
 * 주소 → 화면 연결표
 *  /login                로그인·회원가입
 *  /resources            자원 찾기
 *  /my                   내 예약
 *  /admin/pending        관리자: 승인 대기
 *  /admin/reservations   관리자: 전체 예약
 *  /admin/resources      관리자: 자원 관리
 */

// 로그인해야 볼 수 있는 화면. 안 했으면 로그인 화면으로
function RequireLogin({ children }) {
  const { session } = useAuth();
  return session ? children : <Navigate to="/login" replace />;
}

// 관리자만 볼 수 있는 화면. 직원이면 자원 찾기로 (서버도 /api/admin/** 을 403으로 막는다)
function AdminOnly({ children }) {
  const { session } = useAuth();
  return session?.isAdmin ? children : <Navigate to="/resources" replace />;
}

export default function App() {
  const { session } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={session ? <Navigate to="/resources" replace /> : <LoginPage />} />

      <Route element={<RequireLogin><Layout /></RequireLogin>}>
        <Route path="/resources" element={<ResourcesPage />} />
        <Route path="/my" element={<MyReservationsPage />} />
        <Route path="/admin" element={<Navigate to="/admin/pending" replace />} />
        <Route path="/admin/pending" element={<AdminOnly><AdminPendingPage /></AdminOnly>} />
        <Route path="/admin/reservations" element={<AdminOnly><AdminReservationsPage /></AdminOnly>} />
        <Route path="/admin/resources" element={<AdminOnly><AdminResourcesPage /></AdminOnly>} />
      </Route>

      {/* 그 밖의 주소는 모두 자원 찾기로 */}
      <Route path="*" element={<Navigate to="/resources" replace />} />
    </Routes>
  );
}
