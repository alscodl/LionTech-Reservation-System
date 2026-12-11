import { useState } from 'react';
import { api } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';

// 시연·검증용 시드 계정 (백엔드 DataInitializer가 만드는 계정과 같다)
const DEMO_ACCOUNTS = [
  { label: '총무 관리자', email: 'admin@company.com', password: 'admin1234' },
  { label: '직원 1', email: 'user1@company.com', password: 'user1234' },
  { label: '직원 2', email: 'user2@company.com', password: 'user1234' },
];

/*
 * 로그인 / 회원가입 화면
 *  로그인:   POST /api/auth/login  → 토큰 저장 후 자원 찾기로 (App이 자동 이동)
 *  회원가입: POST /api/auth/signup → 201, 역할은 서버가 항상 USER로 정함
 */
export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();

  const [mode, setMode] = useState('login');            // 'login' | 'signup'
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isLogin = mode === 'login';

  // 입력칸 하나만 바꾸는 도우미: name 속성으로 어느 칸인지 구분
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  function switchMode() {
    setMode(isLogin ? 'signup' : 'login');
    setError('');
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    const email = form.email.trim();
    try {
      if (isLogin) {
        await login(email, form.password);                // 성공하면 App이 /resources로 보낸다
      } else {
        await api('POST', '/api/auth/signup', {
          body: { email, password: form.password, name: form.name.trim() },
        });
        toast('가입했습니다. 로그인하세요.');
        setMode('login');
        setForm({ name: '', email, password: '' });
        setBusy(false);
      }
    } catch (err) {
      setError(err.message);                              // 예: "이메일 또는 비밀번호가 올바르지 않습니다."
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <section className="auth__brand">
        <div className="brand">
          <span className="brand__mark" aria-hidden="true">LT</span>
          <span className="brand__name">LionTech</span>
        </div>
        <div>
          <h1 className="auth__headline">회의실과 장비,<br />겹치지 않게.</h1>
          <p className="auth__lead">
            (주)라이온테크 임직원 공유자원 예약 시스템입니다. 이미 예약된 시간은 신청할 수 없고,
            점검 중인 자원은 미리 알려 드립니다.
          </p>
        </div>
        {/* 로비 층별 안내판: 실제 시드 자원의 층 구성 */}
        <div className="directory" aria-hidden="true">
          {[['5F', '대회의실 A · B'], ['4F', '중회의실 A · B'], ['3F', '소회의실 A · B'], ['2F', '비품실 · 노트북, 빔프로젝터, DSLR']].map(([f, n]) => (
            <div className="directory__row" key={f}>
              <div className="directory__floor">{f}</div>
              <div className="directory__name">{n}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="auth__panel">
        <div className="auth__card">
          <h2>{isLogin ? '로그인' : '회원가입'}</h2>
          <p className="muted">{isLogin ? '회사 이메일로 로그인하세요.' : '가입하면 직원 권한으로 예약을 신청할 수 있습니다.'}</p>

          <form onSubmit={submit} noValidate>
            {!isLogin && (
              <label className="field">
                <span className="field__label">이름</span>
                <input className="input" name="name" autoComplete="name" maxLength={50} value={form.name} onChange={change} />
              </label>
            )}
            <label className="field">
              <span className="field__label">이메일</span>
              <input className="input" name="email" type="email" autoComplete="email" value={form.email} onChange={change} autoFocus />
            </label>
            <label className="field">
              <span className="field__label">비밀번호</span>
              <input
                className="input" name="password" type="password" value={form.password} onChange={change}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
              />
              {!isLogin && <span className="field__hint">8자 이상</span>}
            </label>
            {error && <p className="alert" role="alert">{error}</p>}
            <button className="btn btn--primary btn--block" type="submit" disabled={busy}>
              {isLogin ? '로그인' : '가입하기'}
            </button>
          </form>

          <p className="auth__switch">
            {isLogin ? '계정이 없나요? ' : '이미 계정이 있나요? '}
            <button type="button" onClick={switchMode}>{isLogin ? '회원가입' : '로그인'}</button>
          </p>

          {isLogin && (
            <div className="demo-accounts">
              <p>시연용 테스트 계정으로 바로 입력</p>
              <div className="demo-accounts__list">
                {DEMO_ACCOUNTS.map((a) => (
                  <button
                    key={a.email} type="button" className="btn btn--ghost btn--sm"
                    onClick={() => setForm({ ...form, email: a.email, password: a.password })}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
