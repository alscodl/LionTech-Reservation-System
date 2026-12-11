import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';

/*
 * 로그인 후 공통 틀: 상단 바(로고·메뉴·사용자) + 아래에 각 화면(<Outlet />)
 * NavLink는 현재 주소와 맞으면 aria-current="page"를 붙여 준다 → CSS가 오렌지 밑줄로 표시
 */
export default function Layout() {
  const { session, logout } = useAuth();

  return (
    <>
      <header className="topbar">
        <div className="topbar__inner">
          <Link className="brand" to="/resources" aria-label="LionTech 공유자원 예약 홈">
            <span className="brand__mark" aria-hidden="true">LT</span>
            <span className="brand__name">LionTech</span>
            <span className="brand__sub">공유자원 예약</span>
          </Link>
          <nav className="nav" aria-label="주 메뉴">
            <NavLink to="/resources">자원 찾기</NavLink>
            <NavLink to="/my">내 예약</NavLink>
            {/* 관리 메뉴는 관리자에게만 보인다 (직원이 주소로 들어와도 App의 AdminOnly가 막는다) */}
            {session.isAdmin && <NavLink to="/admin">관리</NavLink>}
          </nav>
          <div className="who">
            <span className={`who__role ${session.isAdmin ? 'who__role--admin' : ''}`}>
              {session.isAdmin ? '총무 관리자' : '직원'}
            </span>
            <span>{session.email}</span>
            <button className="btn btn--sm" onClick={logout}>로그아웃</button>
          </div>
        </div>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </>
  );
}
