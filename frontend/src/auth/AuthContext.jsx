import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, removeToken, setToken, setUnauthorizedHandler } from '../api/client.js';
import { useToast } from '../components/Toast.jsx';

/*
 * 로그인 정보를 앱 전체가 함께 쓰게 하는 Context
 *  - 토큰은 localStorage에 저장 → 새로고침해도 로그인 유지
 *  - JWT의 가운데 부분(payload)은 누구나 읽을 수 있어서, 역할(role)과 회원 번호(sub)를 여기서 꺼낸다
 *    (위조 검사는 서버가 한다. 화면은 "무엇을 보여 줄지"만 결정)
 */

const AuthContext = createContext(null);
const EMAIL_KEY = 'lt_email';

// JWT payload(base64url) → JSON. 한글이 깨지지 않게 UTF-8로 복원
function decodeJwt(token) {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

// 저장된 토큰으로 로그인 상태를 만든다. 없거나 만료됐으면 null
function readSession() {
  const token = getToken();
  if (!token) return null;
  const claims = decodeJwt(token);
  if (!claims || (claims.exp && claims.exp * 1000 < Date.now())) {
    removeToken();
    return null;
  }
  let email = '';
  try { email = localStorage.getItem(EMAIL_KEY) ?? ''; } catch { /* 무시 */ }
  return {
    memberId: Number(claims.sub),
    role: claims.role,                 // "USER" 또는 "ADMIN"
    isAdmin: claims.role === 'ADMIN',
    email,
  };
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readSession);
  const toast = useToast();

  const logout = useCallback(() => {
    removeToken();
    try { localStorage.removeItem(EMAIL_KEY); } catch { /* 무시 */ }
    setSession(null);
  }, []);

  // POST /api/auth/login → 토큰 저장 → 로그인 상태 갱신
  const login = useCallback(async (email, password) => {
    const data = await api('POST', '/api/auth/login', { body: { email, password } });
    setToken(data.accessToken);
    try { localStorage.setItem(EMAIL_KEY, email); } catch { /* 무시 */ }
    setSession(readSession());
  }, []);

  // API가 401(토큰 만료)을 받으면 자동 로그아웃
  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout();
      toast('로그인이 만료되었습니다. 다시 로그인하세요.', 'error');
    });
  }, [logout, toast]);

  const value = useMemo(() => ({ session, login, logout }), [session, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
