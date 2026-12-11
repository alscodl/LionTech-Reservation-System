'use strict';
/* =========================================================
 * LionTech 공유자원 예약 — 프론트엔드 (순수 JavaScript, 빌드 도구 없음)
 *
 * 이 파일들은 Spring Boot의 src/main/resources/static 아래에 있어서
 * 백엔드와 "같은 주소(localhost:8080)"에서 서빙된다.
 *  → fetch('/api/...')를 그대로 쓰면 되고, CORS 설정이 필요 없다.
 *  → Docker도 바뀌지 않는다 (jar 안에 이 파일들이 같이 들어간다).
 *
 * 구성
 *  1. 공통 도구 (DOM, 날짜, 라벨)
 *  2. 로그인 정보 (토큰 저장·해석)
 *  3. API 호출
 *  4. 알림·팝업
 *  5. 화면 전환 (주소의 #/... 로 화면을 고른다)
 *  6. 화면들: 로그인 / 자원 찾기 / 내 예약 / 관리자(승인 대기·전체 예약·자원 관리)
 * ========================================================= */


/* =========================================================
 * 1. 공통 도구
 * ========================================================= */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// 서버에서 온 글자를 HTML에 넣기 전에 특수문자를 바꾼다.
// 자원 이름 등에 <script>가 들어 있어도 실행되지 않게 하는 보안 처리 (XSS 방지)
function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

// 서버 enum 값 → 화면에 보일 한글
const TYPE_LABEL = { MEETING_ROOM: '회의실', EQUIPMENT: '공용 장비' };
const RESOURCE_STATUS = { AVAILABLE: '사용 가능', MAINTENANCE: '점검 중', UNAVAILABLE: '사용 불가' };
const RSV_STATUS = {
  PENDING: '승인 대기', APPROVED: '예약 확정', REJECTED: '반려',
  CANCELED: '취소', COMPLETED: '반납 완료', NO_SHOW: '노쇼',
};

// 상태 배지 HTML. CSS의 .pill--available 같은 클래스와 짝을 이룬다
const pill = (status, labels) =>
  `<span class="pill pill--${status.toLowerCase()}">${labels[status] ?? status}</span>`;

// "3층 301호" → "3F". 안내판의 층 타일에 쓴다. 층이 없으면 줄표
function floorOf(location) {
  const m = /(\d+)\s*층/.exec(location ?? '');
  return m ? `${m[1]}F` : '—';
}

// ----- 날짜·시간 -----
// 서버는 시간대 없는 한국 시간("2026-12-11T10:00:00")을 쓴다.
// 브라우저도 한국 시간이므로 new Date()가 그대로 같은 시각으로 해석한다.
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const pad = (n) => String(n).padStart(2, '0');
const fmtDate = (d) => `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK[d.getDay()]})`;
const fmtTime = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

function fmtRange(startIso, endIso) {
  const s = new Date(startIso), e = new Date(endIso);
  const sameDay = s.toDateString() === e.toDateString();
  return sameDay
    ? `${fmtDate(s)} ${fmtTime(s)} ~ ${fmtTime(e)}`
    : `${fmtDate(s)} ${fmtTime(s)} ~ ${fmtDate(e)} ${fmtTime(e)}`;
}

// <input type="datetime-local">에 넣을 값: "2026-12-11T10:00"
const toInputValue = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

// 입력값을 API 형식으로: 초가 없으면 ":00"을 붙인다 ("2026-12-11T10:00" → "2026-12-11T10:00:00")
const toApiDateTime = (v) => (v && v.length === 16 ? `${v}:00` : v);

// <input type="date"> 값("2026-12-11") → 그날 0시 / 다음 날 0시 (기간 검색용)
const dayStart = (dateStr) => `${dateStr}T00:00:00`;
function nextDayStart(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T00:00:00`;
}
const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};


/* =========================================================
 * 2. 로그인 정보
 *   - 로그인하면 받은 JWT를 localStorage에 저장한다 (새로고침해도 유지)
 *   - 토큰 안의 내용(payload)은 누구나 읽을 수 있어서, 역할(role)과 회원 번호(sub)를 여기서 꺼내 쓴다
 *     (위조 여부 검사는 서버가 한다. 화면은 "무엇을 보여 줄지"만 결정)
 * ========================================================= */

const TOKEN_KEY = 'lt_token';
const EMAIL_KEY = 'lt_email';

function readStorage(key) { try { return localStorage.getItem(key); } catch { return null; } }
function writeStorage(key, value) { try { localStorage.setItem(key, value); } catch { /* 저장 불가 환경은 무시 */ } }
function removeStorage(key) { try { localStorage.removeItem(key); } catch { /* 무시 */ } }

// JWT의 가운데 부분(base64url)을 풀어서 JSON으로. 한글이 깨지지 않게 UTF-8로 복원한다
function decodeJwt(token) {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

// 지금 로그인 상태. 토큰이 없거나 만료됐으면 null
function session() {
  const token = readStorage(TOKEN_KEY);
  if (!token) return null;
  const claims = decodeJwt(token);
  if (!claims || (claims.exp && claims.exp * 1000 < Date.now())) {
    clearSession();
    return null;
  }
  return {
    token,
    memberId: Number(claims.sub),
    role: claims.role,                 // "USER" 또는 "ADMIN"
    isAdmin: claims.role === 'ADMIN',
    email: readStorage(EMAIL_KEY) ?? '',
  };
}

function saveSession(token, email) {
  writeStorage(TOKEN_KEY, token);
  writeStorage(EMAIL_KEY, email);
}
function clearSession() {
  removeStorage(TOKEN_KEY);
  removeStorage(EMAIL_KEY);
}
function logout() {
  clearSession();
  location.hash = '#/login';
  render();
}


/* =========================================================
 * 3. API 호출
 *   - 모든 요청이 이 함수 하나를 거친다 → 토큰 첨부, 오류 처리를 한곳에서
 *   - 서버 오류 응답 { status, code, message }를 ApiError로 바꿔 던진다
 *     → 화면은 err.message를 그대로 보여 주면 된다 (예: "해당 시간에 이미 예약이 있습니다.")
 * ========================================================= */

class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function api(method, path, { body, query } = {}) {
  // 검색 조건 중 비어 있는 값은 주소에 붙이지 않는다 (서버에서 "조건 없음"으로 처리됨)
  const url = new URL(path, location.origin);
  Object.entries(query ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') url.searchParams.append(key, value);
  });

  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const s = session();
  if (s) headers.Authorization = `Bearer ${s.token}`;     // Swagger의 Authorize와 같은 역할

  let res;
  try {
    res = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, 'NETWORK', '서버에 연결할 수 없습니다. 서버가 실행 중인지 확인하세요.');
  }

  if (res.status === 204) return null;                    // 비활성화처럼 본문이 없는 성공
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    // 로그인한 상태에서 401 = 토큰 만료 → 로그인 화면으로
    if (res.status === 401 && s) {
      logout();
      toast('로그인이 만료되었습니다. 다시 로그인하세요.', 'error');
    }
    throw new ApiError(res.status, data?.code ?? 'UNKNOWN', data?.message ?? '요청을 처리하지 못했습니다.');
  }
  return data;
}


/* =========================================================
 * 4. 알림·팝업
 * ========================================================= */

// 화면 오른쪽 아래에 3.5초 동안 메시지를 띄운다
function toast(message, type = 'ok') {
  const el = document.createElement('div');
  el.className = `toast${type === 'error' ? ' toast--error' : ''}`;
  el.textContent = message;
  $('#toasts').append(el);
  setTimeout(() => el.remove(), 3500);
}

/*
 * 팝업 열기. <dialog>에 내용을 채우고 showModal()로 연다.
 * onSubmit이 Promise를 돌려주는 동안 버튼을 잠그고, 오류가 나면 팝업 안의 .alert에 메시지를 보여 준다.
 * 성공하면 팝업을 닫는다.
 */
function openModal({ title, subtitle = '', body, submitLabel, submitClass = 'btn--primary', onSubmit }) {
  const dialog = $('#modal');
  dialog.innerHTML = `
    <form method="dialog" novalidate>
      <div class="modal__head">
        <h2 class="modal__title">${esc(title)}</h2>
        ${subtitle ? `<p class="modal__sub">${esc(subtitle)}</p>` : ''}
      </div>
      <div class="modal__body">
        ${body}
        <p class="alert" role="alert" hidden></p>
      </div>
      <div class="modal__foot">
        <button type="button" class="btn btn--ghost" data-close>닫기</button>
        <button type="submit" class="btn ${submitClass}">${esc(submitLabel)}</button>
      </div>
    </form>`;

  const form = $('form', dialog);
  const alertBox = $('.alert', dialog);
  const submitBtn = $('button[type="submit"]', dialog);

  $('[data-close]', dialog).addEventListener('click', () => dialog.close());

  form.addEventListener('submit', async (event) => {
    event.preventDefault();                 // method="dialog" 기본 동작(바로 닫힘)을 막고 직접 처리
    alertBox.hidden = true;
    submitBtn.disabled = true;
    try {
      await onSubmit(form);
      dialog.close();
    } catch (err) {
      alertBox.textContent = err.message;
      alertBox.hidden = false;
    } finally {
      submitBtn.disabled = false;
    }
  });

  dialog.showModal();
  // 첫 입력칸에 커서를 둔다 (없으면 확인 버튼)
  ($('input, select, textarea', dialog) ?? submitBtn).focus();
  return dialog;
}

// "정말 하시겠어요?" 확인 팝업. 확인 버튼을 누르면 action을 실행한다
function confirmAction({ title, message, confirmLabel, danger = false, action }) {
  openModal({
    title,
    body: `<p>${esc(message)}</p>`,
    submitLabel: confirmLabel,
    submitClass: danger ? 'btn--danger' : 'btn--primary',
    onSubmit: action,
  });
}

// 버튼을 누른 동안 잠그고, 오류는 알림으로 보여 주는 공통 처리 (승인·반납 등 즉시 실행 버튼용)
async function runButton(button, task) {
  button.disabled = true;
  try {
    await task();
  } catch (err) {
    toast(err.message, 'error');
  } finally {
    button.disabled = false;
  }
}


/* =========================================================
 * 5. 화면 전환
 *   주소의 # 뒤를 보고 어떤 화면을 그릴지 정한다 (페이지 새로고침 없이 전환)
 *   #/resources  자원 찾기 | #/my 내 예약 | #/admin/... 관리자 화면
 * ========================================================= */

const app = $('#app');

const ROUTES = {
  resources: viewResources,
  my: viewMyReservations,
  'admin/pending': viewAdminPending,
  'admin/reservations': viewAdminReservations,
  'admin/resources': viewAdminResources,
};

function currentRoute() {
  return location.hash.replace(/^#\/?/, '') || 'resources';
}

function render() {
  const s = session();
  if (!s) {
    renderAuth();
    return;
  }

  let route = currentRoute();
  if (route === 'login' || !ROUTES[route]) route = 'resources';
  // 직원이 관리자 주소를 직접 입력해도 화면을 보여 주지 않는다 (서버도 403으로 막는다)
  if (route.startsWith('admin') && !s.isAdmin) route = 'resources';

  renderShell(s, route);
  ROUTES[route]($('#view'), s);
}

window.addEventListener('hashchange', render);
document.addEventListener('DOMContentLoaded', render);

// 로그인 후 공통 틀: 상단 바(로고, 메뉴, 사용자) + 화면이 들어갈 자리(#view)
function renderShell(s, route) {
  const navItem = (href, label, active) =>
    `<a href="#/${href}" ${active ? 'aria-current="page"' : ''}>${label}</a>`;

  app.innerHTML = `
    <header class="topbar">
      <div class="topbar__inner">
        <a class="brand" href="#/resources" aria-label="LionTech 공유자원 예약 홈">
          <span class="brand__mark" aria-hidden="true">LT</span>
          <span class="brand__name">LionTech</span>
          <span class="brand__sub">공유자원 예약</span>
        </a>
        <nav class="nav" aria-label="주 메뉴">
          ${navItem('resources', '자원 찾기', route === 'resources')}
          ${navItem('my', '내 예약', route === 'my')}
          ${s.isAdmin ? navItem('admin/pending', '관리', route.startsWith('admin')) : ''}
        </nav>
        <div class="who">
          <span class="who__role ${s.isAdmin ? 'who__role--admin' : ''}">${s.isAdmin ? '총무 관리자' : '직원'}</span>
          <span>${esc(s.email)}</span>
          <button class="btn btn--sm" id="logout">로그아웃</button>
        </div>
      </div>
    </header>
    <main class="page" id="view"></main>`;

  $('#logout').addEventListener('click', logout);
}

// 이전 / 다음 페이지 버튼. PageResponse의 page, totalPages, last를 그대로 쓴다
function pagerHtml(pageData) {
  if (pageData.totalPages <= 1) return '';
  return `
    <nav class="pager" aria-label="페이지 이동">
      <button class="btn btn--ghost btn--sm" data-page="${pageData.page - 1}" ${pageData.page === 0 ? 'disabled' : ''}>이전</button>
      <span>${pageData.page + 1} / ${pageData.totalPages}</span>
      <button class="btn btn--ghost btn--sm" data-page="${pageData.page + 1}" ${pageData.last ? 'disabled' : ''}>다음</button>
    </nav>`;
}
function bindPager(root, onPage) {
  $$('[data-page]', root).forEach((btn) =>
    btn.addEventListener('click', () => onPage(Number(btn.dataset.page))));
}


/* =========================================================
 * 6-1. 로그인 / 회원가입
 * ========================================================= */

// 시연·검증용 시드 계정 (DataInitializer가 만드는 계정과 같다)
const DEMO_ACCOUNTS = [
  { label: '총무 관리자', email: 'admin@company.com', password: 'admin1234' },
  { label: '직원 1', email: 'user1@company.com', password: 'user1234' },
  { label: '직원 2', email: 'user2@company.com', password: 'user1234' },
];

function renderAuth(mode = 'login', presetEmail = '') {
  const isLogin = mode === 'login';
  app.innerHTML = `
    <div class="auth">
      <section class="auth__brand">
        <a class="brand" href="#/login" aria-label="LionTech">
          <span class="brand__mark" aria-hidden="true">LT</span>
          <span class="brand__name">LionTech</span>
        </a>
        <div>
          <h1 class="auth__headline">회의실과 장비,<br>겹치지 않게.</h1>
          <p class="auth__lead">(주)라이온테크 임직원 공유자원 예약 시스템입니다. 이미 예약된 시간은 신청할 수 없고, 점검 중인 자원은 미리 알려 드립니다.</p>
        </div>
        <div class="directory" aria-hidden="true">
          <div class="directory__row"><div class="directory__floor">5F</div><div class="directory__name">대회의실 A · B</div></div>
          <div class="directory__row"><div class="directory__floor">4F</div><div class="directory__name">중회의실 A · B</div></div>
          <div class="directory__row"><div class="directory__floor">3F</div><div class="directory__name">소회의실 A · B</div></div>
          <div class="directory__row"><div class="directory__floor">2F</div><div class="directory__name">비품실 · 노트북, 빔프로젝터, DSLR</div></div>
        </div>
      </section>

      <section class="auth__panel">
        <div class="auth__card">
          <h2>${isLogin ? '로그인' : '회원가입'}</h2>
          <p class="muted">${isLogin ? '회사 이메일로 로그인하세요.' : '가입하면 직원 권한으로 예약을 신청할 수 있습니다.'}</p>

          <form id="auth-form" novalidate>
            ${isLogin ? '' : `
              <label class="field">
                <span class="field__label">이름</span>
                <input class="input" name="name" autocomplete="name" required maxlength="50">
              </label>`}
            <label class="field">
              <span class="field__label">이메일</span>
              <input class="input" name="email" type="email" autocomplete="email" required value="${esc(presetEmail)}">
            </label>
            <label class="field">
              <span class="field__label">비밀번호</span>
              <input class="input" name="password" type="password" required
                     autocomplete="${isLogin ? 'current-password' : 'new-password'}" ${isLogin ? '' : 'minlength="8"'}>
              ${isLogin ? '' : '<span class="field__hint">8자 이상</span>'}
            </label>
            <p class="alert" role="alert" hidden></p>
            <button class="btn btn--primary btn--block" type="submit">${isLogin ? '로그인' : '가입하기'}</button>
          </form>

          <p class="auth__switch">
            ${isLogin ? '계정이 없나요?' : '이미 계정이 있나요?'}
            <button type="button" id="switch-mode">${isLogin ? '회원가입' : '로그인'}</button>
          </p>

          ${isLogin ? `
            <div class="demo-accounts">
              <p>시연용 테스트 계정으로 바로 입력</p>
              <div class="demo-accounts__list">
                ${DEMO_ACCOUNTS.map((a, i) => `<button type="button" class="btn btn--ghost btn--sm" data-demo="${i}">${a.label}</button>`).join('')}
              </div>
            </div>` : ''}
        </div>
      </section>
    </div>`;

  const form = $('#auth-form');
  const alertBox = $('.alert', form);

  $('#switch-mode').addEventListener('click', () => renderAuth(isLogin ? 'signup' : 'login'));

  // 테스트 계정 버튼: 이메일·비밀번호 칸을 채워 준다 (로그인은 직접 누름)
  $$('[data-demo]').forEach((btn) => btn.addEventListener('click', () => {
    const account = DEMO_ACCOUNTS[Number(btn.dataset.demo)];
    form.email.value = account.email;
    form.password.value = account.password;
    $('button[type="submit"]', form).focus();
  }));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    alertBox.hidden = true;
    const submitBtn = $('button[type="submit"]', form);
    submitBtn.disabled = true;

    const email = form.email.value.trim();
    const password = form.password.value;
    try {
      if (isLogin) {
        // POST /api/auth/login → { accessToken, tokenType, expiresIn }
        const data = await api('POST', '/api/auth/login', { body: { email, password } });
        saveSession(data.accessToken, email);
        location.hash = '#/resources';
        render();
      } else {
        // POST /api/auth/signup → 201. 역할은 서버가 항상 USER로 정한다
        await api('POST', '/api/auth/signup', { body: { email, password, name: form.name.value.trim() } });
        toast('가입했습니다. 로그인하세요.');
        renderAuth('login', email);
      }
    } catch (err) {
      alertBox.textContent = err.message;      // 예: "이메일 또는 비밀번호가 올바르지 않습니다."
      alertBox.hidden = false;
      submitBtn.disabled = false;
    }
  });

  form.email.focus();
}


/* =========================================================
 * 6-2. 자원 찾기 (직원·관리자 공통)
 *   GET /api/resources?type=&status=&minCapacity=&keyword=&page=&size=
 *   목록은 "층별 안내판" 모양: 왼쪽 층 번호 타일 + 자원 정보 + 상태 + 예약 버튼
 * ========================================================= */

// 화면을 다시 그려도 검색 조건이 유지되도록 바깥에 둔다
const resourceFilter = { type: '', status: '', minCapacity: '', keyword: '', page: 0 };

function viewResources(view) {
  view.innerHTML = `
    <div class="page__head">
      <div>
        <h1 class="page__title">자원 찾기</h1>
        <p class="page__desc">회의실과 공용 장비를 찾아 예약을 신청하세요. 신청 후 총무팀 승인으로 확정됩니다.</p>
      </div>
    </div>

    <form class="filters" id="resource-filter">
      <div class="field">
        <span class="field__label">유형</span>
        <div class="segmented" role="group" aria-label="자원 유형">
          <button type="button" data-type="">전체</button>
          <button type="button" data-type="MEETING_ROOM">회의실</button>
          <button type="button" data-type="EQUIPMENT">공용 장비</button>
        </div>
      </div>
      <label class="field">
        <span class="field__label">상태</span>
        <select class="select" name="status">
          <option value="">전체</option>
          ${Object.entries(RESOURCE_STATUS).map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}
        </select>
      </label>
      <label class="field field--narrow" id="capacity-field">
        <span class="field__label">최소 인원</span>
        <input class="input" name="minCapacity" type="number" min="1" placeholder="예: 6">
      </label>
      <label class="field field--grow">
        <span class="field__label">이름 또는 위치</span>
        <input class="input" name="keyword" type="search" placeholder="예: 대회의실, 3층, 노트북">
      </label>
      <button class="btn btn--ink" type="submit">검색</button>
    </form>

    <div id="resource-result"><p class="loading">불러오는 중…</p></div>`;

  const form = $('#resource-filter');
  form.status.value = resourceFilter.status;
  form.minCapacity.value = resourceFilter.minCapacity;
  form.keyword.value = resourceFilter.keyword;

  // 유형 버튼: 누른 것만 aria-pressed="true" (CSS가 선택된 모양으로 바꿈)
  const syncType = () => {
    $$('[data-type]', form).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.type === resourceFilter.type)));
    // 수용 인원은 회의실에만 있으므로 "공용 장비"를 고르면 숨긴다
    $('#capacity-field').hidden = resourceFilter.type === 'EQUIPMENT';
  };
  syncType();

  $$('[data-type]', form).forEach((btn) => btn.addEventListener('click', () => {
    resourceFilter.type = btn.dataset.type;
    if (resourceFilter.type === 'EQUIPMENT') resourceFilter.minCapacity = '';
    resourceFilter.page = 0;
    syncType();
    loadResources();
  }));

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    resourceFilter.status = form.status.value;
    resourceFilter.minCapacity = form.minCapacity.value;
    resourceFilter.keyword = form.keyword.value.trim();
    resourceFilter.page = 0;
    loadResources();
  });
  form.status.addEventListener('change', () => form.requestSubmit());

  loadResources();
}

async function loadResources() {
  const box = $('#resource-result');
  if (!box) return;
  try {
    const data = await api('GET', '/api/resources', {
      query: {
        type: resourceFilter.type,
        status: resourceFilter.status,
        minCapacity: resourceFilter.type === 'EQUIPMENT' ? '' : resourceFilter.minCapacity,
        keyword: resourceFilter.keyword,
        page: resourceFilter.page,
        size: 8,
      },
    });

    if (data.content.length === 0) {
      box.innerHTML = `<div class="empty"><strong>조건에 맞는 자원이 없습니다</strong>검색어를 줄이거나 유형·상태를 "전체"로 바꿔 보세요.</div>`;
      return;
    }

    box.innerHTML = `
      <p class="result-count">조건에 맞는 자원 ${data.totalElements}개</p>
      <ul class="dir-list">${data.content.map(resourceRowHtml).join('')}</ul>
      ${pagerHtml(data)}`;

    // 예약 버튼 → 해당 자원 정보로 예약 팝업
    $$('[data-book]', box).forEach((btn) => btn.addEventListener('click', () => {
      const resource = data.content.find((r) => r.id === Number(btn.dataset.book));
      openReservationModal(resource);
    }));
    bindPager(box, (page) => { resourceFilter.page = page; loadResources(); });
  } catch (err) {
    box.innerHTML = `<div class="empty"><strong>자원 목록을 불러오지 못했습니다</strong>${esc(err.message)}</div>`;
  }
}

// 자원 한 줄. 회의실은 인원·비품, 장비는 분류·모델·관리 번호를 보여 준다
function resourceRowHtml(r) {
  const reservable = r.status === 'AVAILABLE';
  const meta = r.type === 'MEETING_ROOM'
    ? [`최대 ${r.capacity}명`, r.amenities ? r.amenities.split(',').join(', ') : '']
    : [r.category, r.modelName, r.serialNumber ? `관리 번호 ${r.serialNumber}` : ''];

  // 예약할 수 없는 자원은 버튼을 잠그고 이유를 적는다 (요구사항: 점검 중·사용 불가는 직원에게 안내)
  const note = {
    MAINTENANCE: '점검이 끝나면 예약할 수 있습니다',
    UNAVAILABLE: '현재 사용할 수 없는 자원입니다',
  }[r.status];

  return `
    <li class="dir-row ${reservable ? '' : 'dir-row--off'}">
      <div class="dir-row__floor">${floorOf(r.location)}<small>${r.type === 'MEETING_ROOM' ? '회의실' : '장비'}</small></div>
      <div class="dir-row__main">
        <h3 class="dir-row__name">${esc(r.name)} <span class="dir-row__type">${TYPE_LABEL[r.type]}</span></h3>
        <div class="dir-row__meta">
          <span>${esc(r.location)}</span>
          ${meta.filter(Boolean).map((m) => `<span>${esc(m)}</span>`).join('')}
        </div>
        ${r.description ? `<p class="dir-row__desc">${esc(r.description)}</p>` : ''}
      </div>
      <div class="dir-row__status">${pill(r.status, RESOURCE_STATUS)}</div>
      <div class="dir-row__action">
        <button class="btn btn--primary btn--sm" data-book="${r.id}" ${reservable ? '' : 'disabled'}>예약 신청</button>
        ${note ? `<span class="dir-row__note">${note}</span>` : ''}
      </div>
    </li>`;
}

/*
 * 예약 신청 팝업 → POST /api/reservations
 * 화면에서도 기본 검사(과거·순서·4시간)를 하지만, 최종 판단(시간 중복, 하루 3건 등)은 서버가 한다.
 * 서버가 409를 돌려주면 그 메시지가 팝업 안에 그대로 표시된다.
 */
function openReservationModal(resource) {
  // 기본값: 다음 정각부터 1시간
  const start = new Date();
  start.setMinutes(0, 0, 0);
  start.setHours(start.getHours() + 1);
  const end = new Date(start.getTime() + 60 * 60 * 1000);

  openModal({
    title: '예약 신청',
    subtitle: '신청 후 총무팀이 승인하면 확정됩니다.',
    submitLabel: '예약 신청',
    body: `
      <div class="picked">
        <div class="picked__floor">${floorOf(resource.location)}</div>
        <div class="picked__info">
          <strong>${esc(resource.name)}</strong>
          <span class="muted">${esc(resource.location)}</span>
        </div>
      </div>
      <div class="form-row">
        <label class="field">
          <span class="field__label">시작</span>
          <input class="input" type="datetime-local" name="startAt" step="600" required value="${toInputValue(start)}">
        </label>
        <label class="field">
          <span class="field__label">종료</span>
          <input class="input" type="datetime-local" name="endAt" step="600" required value="${toInputValue(end)}">
        </label>
      </div>
      <label class="field">
        <span class="field__label">사용 목적</span>
        <input class="input" name="purpose" required maxlength="255" placeholder="예: 주간 회의, 고객 미팅">
      </label>
      <p class="notice">한 번에 최대 4시간, 하루 3건까지 신청할 수 있습니다.</p>`,
    onSubmit: async (form) => {
      const startAt = form.startAt.value;
      const endAt = form.endAt.value;
      const purpose = form.purpose.value.trim();

      if (!startAt || !endAt || !purpose) throw new Error('시작, 종료, 사용 목적을 모두 입력하세요.');
      const s = new Date(startAt), e = new Date(endAt);
      if (s < new Date()) throw new Error('현재 시각 이전으로는 예약할 수 없습니다.');
      if (e <= s) throw new Error('종료 시각은 시작 시각보다 나중이어야 합니다.');
      if (e - s > 4 * 60 * 60 * 1000) throw new Error('1회 최대 4시간까지 예약할 수 있습니다.');

      await api('POST', '/api/reservations', {
        body: {
          resourceId: resource.id,
          startAt: toApiDateTime(startAt),
          endAt: toApiDateTime(endAt),
          purpose,
        },
      });
      toast('예약을 신청했습니다. 승인되면 "내 예약"에서 확정으로 바뀝니다.');
    },
  });
}


/* =========================================================
 * 6-3. 내 예약
 *   GET /api/reservations/me?status=&page=   취소: PATCH /api/reservations/{id}/cancel
 * ========================================================= */

const myFilter = { status: '', page: 0 };

function viewMyReservations(view) {
  view.innerHTML = `
    <div class="page__head">
      <div>
        <h1 class="page__title">내 예약</h1>
        <p class="page__desc">이용 시작 전까지는 직접 취소할 수 있습니다.</p>
      </div>
      <a class="btn btn--primary" href="#/resources">새 예약 신청</a>
    </div>
    <div class="subnav" role="group" aria-label="상태로 걸러 보기">
      ${[['', '전체'], ...Object.entries(RSV_STATUS)].map(([v, l]) =>
        `<a href="#/my" data-status="${v}" ${myFilter.status === v ? 'aria-current="page"' : ''}>${l}</a>`).join('')}
    </div>
    <div id="my-result"><p class="loading">불러오는 중…</p></div>`;

  // 상태 칩: 주소는 그대로 두고 목록만 다시 불러온다
  $$('[data-status]', view).forEach((chip) => chip.addEventListener('click', (event) => {
    event.preventDefault();
    myFilter.status = chip.dataset.status;
    myFilter.page = 0;
    $$('[data-status]', view).forEach((c) => {
      if (c === chip) c.setAttribute('aria-current', 'page');
      else c.removeAttribute('aria-current');
    });
    loadMyReservations();
  }));

  loadMyReservations();
}

async function loadMyReservations() {
  const box = $('#my-result');
  if (!box) return;
  try {
    const data = await api('GET', '/api/reservations/me', {
      query: { status: myFilter.status, page: myFilter.page, size: 10 },
    });

    if (data.content.length === 0) {
      box.innerHTML = `<div class="empty"><strong>예약이 없습니다</strong><a href="#/resources">자원 찾기</a>에서 회의실이나 장비를 예약하세요.</div>`;
      return;
    }

    box.innerHTML = `
      <ul class="rsv-list">${data.content.map((r) => reservationItemHtml(r, { mine: true })).join('')}</ul>
      ${pagerHtml(data)}`;

    $$('[data-cancel]', box).forEach((btn) => btn.addEventListener('click', () => {
      const r = data.content.find((x) => x.id === Number(btn.dataset.cancel));
      confirmAction({
        title: '예약 취소',
        message: `${r.resourceName} · ${fmtRange(r.startAt, r.endAt)} 예약을 취소합니다. 취소한 예약은 되돌릴 수 없습니다.`,
        confirmLabel: '예약 취소',
        danger: true,
        action: async () => {
          await api('PATCH', `/api/reservations/${r.id}/cancel`);
          toast('예약을 취소했습니다.');
          loadMyReservations();
        },
      });
    }));
    bindPager(box, (page) => { myFilter.page = page; loadMyReservations(); });
  } catch (err) {
    box.innerHTML = `<div class="empty"><strong>예약을 불러오지 못했습니다</strong>${esc(err.message)}</div>`;
  }
}

/*
 * 예약 한 건. 같은 모양을 "내 예약"과 관리자 화면이 함께 쓴다.
 *  mine: 내 예약 화면 → 취소 버튼
 *  admin: 관리자 화면 → 신청자 이름 + 상태별 처리 버튼(승인·반려 / 반납·노쇼)
 */
function reservationItemHtml(r, { mine = false, admin = false } = {}) {
  const start = new Date(r.startAt);
  const cancelable = mine && ['PENDING', 'APPROVED'].includes(r.status) && start > new Date();

  let actions = '';
  if (cancelable) {
    actions = `<button class="btn btn--danger btn--sm" data-cancel="${r.id}">취소</button>`;
  }
  if (admin && r.status === 'PENDING') {
    actions = `
      <button class="btn btn--primary btn--sm" data-approve="${r.id}">승인</button>
      <button class="btn btn--danger btn--sm" data-reject="${r.id}">반려</button>`;
  }
  if (admin && r.status === 'APPROVED') {
    actions = `
      <button class="btn btn--ink btn--sm" data-complete="${r.id}">반납 확인</button>
      <button class="btn btn--danger btn--sm" data-noshow="${r.id}">노쇼 처리</button>`;
  }

  return `
    <li class="rsv">
      <div class="rsv__date">
        <div class="rsv__day">${start.getDate()}</div>
        <div class="rsv__month">${start.getMonth() + 1}월 (${WEEK[start.getDay()]})</div>
      </div>
      <div>
        <div class="rsv__title">${esc(r.resourceName)}${admin ? ` <span class="muted">· ${esc(r.memberName)}</span>` : ''}</div>
        <div class="rsv__time">${fmtRange(r.startAt, r.endAt)}</div>
        <div class="rsv__purpose">${esc(r.purpose)}</div>
        ${r.status === 'REJECTED' && r.rejectReason ? `<div class="rsv__reason">반려 사유: ${esc(r.rejectReason)}</div>` : ''}
      </div>
      <div class="rsv__side">
        ${pill(r.status, RSV_STATUS)}
        ${actions ? `<div class="rsv__actions">${actions}</div>` : ''}
      </div>
    </li>`;
}


/* =========================================================
 * 6-4. 관리자 화면 (총무 관리자만 메뉴가 보인다)
 *   모든 요청이 /api/admin/** 이라 직원 토큰이면 서버가 403으로 막는다
 * ========================================================= */

// 관리자 화면 위쪽 공통: 하위 탭 + 요약 수치
function adminHeader(view, active, title, desc) {
  const tab = (href, label) =>
    `<a href="#/admin/${href}" ${active === href ? 'aria-current="page"' : ''}>${label}</a>`;
  view.innerHTML = `
    <div class="page__head">
      <div>
        <h1 class="page__title">${title}</h1>
        <p class="page__desc">${desc}</p>
      </div>
    </div>
    <nav class="subnav" aria-label="관리 메뉴">
      ${tab('pending', '승인 대기')}
      ${tab('reservations', '전체 예약')}
      ${tab('resources', '자원 관리')}
    </nav>
    <section class="stats" id="stats" aria-label="오늘의 현황"></section>
    <div id="admin-body"><p class="loading">불러오는 중…</p></div>`;
  loadStats();
}

/*
 * 요약 수치 3개. 별도 통계 API 없이 검색 API의 totalElements(전체 개수)를 활용한다.
 * size=1로 요청해서 데이터는 최소로 받고 개수만 쓴다.
 */
async function loadStats() {
  const box = $('#stats');
  if (!box) return;
  const today = todayStr();
  try {
    const [pending, todayRsv, maintenance, unavailable] = await Promise.all([
      api('GET', '/api/admin/reservations', { query: { status: 'PENDING', size: 1 } }),
      api('GET', '/api/admin/reservations', { query: { from: dayStart(today), to: nextDayStart(today), size: 1 } }),
      api('GET', '/api/resources', { query: { status: 'MAINTENANCE', size: 1 } }),
      api('GET', '/api/resources', { query: { status: 'UNAVAILABLE', size: 1 } }),
    ]);
    box.innerHTML = `
      <div class="stat ${pending.totalElements > 0 ? 'stat--alert' : ''}">
        <div class="stat__label">승인을 기다리는 예약</div>
        <div class="stat__value">${pending.totalElements}건</div>
      </div>
      <div class="stat">
        <div class="stat__label">오늘 시작하는 예약</div>
        <div class="stat__value">${todayRsv.totalElements}건</div>
      </div>
      <div class="stat">
        <div class="stat__label">점검 중·사용 불가 자원</div>
        <div class="stat__value">${maintenance.totalElements + unavailable.totalElements}개</div>
      </div>`;
  } catch {
    box.remove();     // 수치는 보조 정보라 실패하면 조용히 숨긴다
  }
}

// 관리자 예약 목록의 버튼들(승인·반려·반납·노쇼)을 연결한다. 처리 후 reload로 목록·수치를 새로 고침
function bindAdminActions(box, list, reload) {
  const find = (id) => list.find((r) => r.id === Number(id));

  $$('[data-approve]', box).forEach((btn) => btn.addEventListener('click', () =>
    runButton(btn, async () => {
      await api('PATCH', `/api/admin/reservations/${btn.dataset.approve}/approve`);
      toast('예약을 승인했습니다.');
      reload();
    })));

  // 반려는 사유가 필수 → 사유 입력 팝업
  $$('[data-reject]', box).forEach((btn) => btn.addEventListener('click', () => {
    const r = find(btn.dataset.reject);
    openModal({
      title: '예약 반려',
      subtitle: `${r.memberName} · ${r.resourceName} · ${fmtRange(r.startAt, r.endAt)}`,
      submitLabel: '반려',
      submitClass: 'btn--danger',
      body: `
        <label class="field">
          <span class="field__label">반려 사유</span>
          <textarea class="textarea" name="reason" maxlength="255" required placeholder="예: 해당 시간 임원 회의 우선 배정"></textarea>
          <span class="field__hint">신청자가 "내 예약"에서 이 사유를 확인합니다.</span>
        </label>`,
      onSubmit: async (form) => {
        const reason = form.reason.value.trim();
        if (!reason) throw new Error('반려 사유를 입력하세요.');
        await api('PATCH', `/api/admin/reservations/${r.id}/reject`, { body: { reason } });
        toast('예약을 반려했습니다.');
        reload();
      },
    });
  }));

  $$('[data-complete]', box).forEach((btn) => btn.addEventListener('click', () =>
    runButton(btn, async () => {
      await api('PATCH', `/api/admin/reservations/${btn.dataset.complete}/complete`);
      toast('반납을 확인했습니다.');
      reload();
    })));

  $$('[data-noshow]', box).forEach((btn) => btn.addEventListener('click', () => {
    const r = find(btn.dataset.noshow);
    confirmAction({
      title: '노쇼 처리',
      message: `${r.memberName}님의 ${r.resourceName} 예약을 노쇼로 기록합니다. 기록은 되돌릴 수 없습니다.`,
      confirmLabel: '노쇼 처리',
      danger: true,
      action: async () => {
        await api('PATCH', `/api/admin/reservations/${r.id}/no-show`);
        toast('노쇼로 기록했습니다.');
        reload();
      },
    });
  }));
}

// ----- 관리자: 승인 대기 (GET /api/admin/reservations?status=PENDING) -----
const pendingFilter = { page: 0 };

function viewAdminPending(view) {
  adminHeader(view, 'pending', '승인 대기', '직원이 신청한 예약을 확인하고 승인하거나 사유와 함께 반려하세요.');
  loadPending();
}

async function loadPending() {
  const box = $('#admin-body');
  if (!box) return;
  try {
    const data = await api('GET', '/api/admin/reservations', {
      // 승인 대기는 먼저 시작하는 예약부터 처리하도록 시작 시각 오름차순
      query: { status: 'PENDING', page: pendingFilter.page, size: 10, sort: 'startAt,asc' },
    });
    if (data.content.length === 0) {
      box.innerHTML = `<div class="empty"><strong>승인을 기다리는 예약이 없습니다</strong>새 신청이 들어오면 여기에 표시됩니다.</div>`;
      return;
    }
    box.innerHTML = `
      <ul class="rsv-list">${data.content.map((r) => reservationItemHtml(r, { admin: true })).join('')}</ul>
      ${pagerHtml(data)}`;
    bindAdminActions(box, data.content, () => { loadPending(); loadStats(); });
    bindPager(box, (page) => { pendingFilter.page = page; loadPending(); });
  } catch (err) {
    box.innerHTML = `<div class="empty"><strong>예약을 불러오지 못했습니다</strong>${esc(err.message)}</div>`;
  }
}

// ----- 관리자: 전체 예약 (상태·자원·날짜로 검색) -----
const allFilter = { status: '', resourceId: '', date: '', page: 0 };

async function viewAdminReservations(view) {
  adminHeader(view, 'reservations', '전체 예약', '상태·자원·날짜로 예약을 찾고, 이용이 끝난 예약은 반납이나 노쇼로 처리하세요.');

  // 자원 선택 목록용 (최대 100개)
  let resources = [];
  try {
    resources = (await api('GET', '/api/resources', { query: { size: 100, sort: 'name' } })).content;
  } catch { /* 자원 목록을 못 받아도 다른 조건으로 검색은 가능 */ }

  const body = $('#admin-body');
  body.insertAdjacentHTML('beforebegin', `
    <form class="filters" id="all-filter">
      <label class="field">
        <span class="field__label">상태</span>
        <select class="select" name="status">
          <option value="">전체</option>
          ${Object.entries(RSV_STATUS).map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}
        </select>
      </label>
      <label class="field field--grow">
        <span class="field__label">자원</span>
        <select class="select" name="resourceId">
          <option value="">전체</option>
          ${resources.map((r) => `<option value="${r.id}">${esc(r.name)} (${esc(r.location)})</option>`).join('')}
        </select>
      </label>
      <label class="field">
        <span class="field__label">이용 날짜</span>
        <input class="input" type="date" name="date">
      </label>
      <button class="btn btn--ghost" type="button" id="today-btn">오늘</button>
      <button class="btn btn--ink" type="submit">검색</button>
    </form>`);

  const form = $('#all-filter');
  form.status.value = allFilter.status;
  form.resourceId.value = allFilter.resourceId;
  form.date.value = allFilter.date;

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    allFilter.status = form.status.value;
    allFilter.resourceId = form.resourceId.value;
    allFilter.date = form.date.value;
    allFilter.page = 0;
    loadAllReservations();
  });
  $('#today-btn').addEventListener('click', () => { form.date.value = todayStr(); form.requestSubmit(); });

  loadAllReservations();
}

async function loadAllReservations() {
  const box = $('#admin-body');
  if (!box) return;
  try {
    const data = await api('GET', '/api/admin/reservations', {
      query: {
        status: allFilter.status,
        resourceId: allFilter.resourceId,
        // 날짜 하나를 고르면 "그날 0시 이상 ~ 다음 날 0시 미만"으로 검색 (서버 규칙과 같음)
        from: allFilter.date ? dayStart(allFilter.date) : '',
        to: allFilter.date ? nextDayStart(allFilter.date) : '',
        page: allFilter.page,
        size: 10,
      },
    });
    if (data.content.length === 0) {
      box.innerHTML = `<div class="empty"><strong>조건에 맞는 예약이 없습니다</strong>상태나 날짜 조건을 바꿔 보세요.</div>`;
      return;
    }
    box.innerHTML = `
      <p class="result-count">예약 ${data.totalElements}건</p>
      <ul class="rsv-list">${data.content.map((r) => reservationItemHtml(r, { admin: true })).join('')}</ul>
      ${pagerHtml(data)}`;
    bindAdminActions(box, data.content, () => { loadAllReservations(); loadStats(); });
    bindPager(box, (page) => { allFilter.page = page; loadAllReservations(); });
  } catch (err) {
    box.innerHTML = `<div class="empty"><strong>예약을 불러오지 못했습니다</strong>${esc(err.message)}</div>`;
  }
}

// ----- 관리자: 자원 관리 (등록·수정·상태 변경·비활성화) -----
const manageFilter = { page: 0 };

function viewAdminResources(view) {
  adminHeader(view, 'resources', '자원 관리', '회의실과 장비를 등록·수정하고, 점검이나 고장이 생기면 상태를 바꾸세요.');
  $('#admin-body').insertAdjacentHTML('beforebegin', `
    <div class="page__head" style="margin-bottom:12px">
      <span></span>
      <button class="btn btn--primary" id="new-resource">자원 등록</button>
    </div>`);
  $('#new-resource').addEventListener('click', () => openResourceForm());
  loadManagedResources();
}

async function loadManagedResources() {
  const box = $('#admin-body');
  if (!box) return;
  try {
    const data = await api('GET', '/api/resources', { query: { page: manageFilter.page, size: 10, sort: 'id' } });
    if (data.content.length === 0) {
      box.innerHTML = `<div class="empty"><strong>등록된 자원이 없습니다</strong>"자원 등록"으로 첫 회의실이나 장비를 추가하세요.</div>`;
      return;
    }
    box.innerHTML = `
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr><th>층</th><th>이름</th><th>유형</th><th>상세</th><th>상태</th><th><span class="sr-only">관리</span></th></tr>
          </thead>
          <tbody>
            ${data.content.map((r) => `
              <tr>
                <td><strong>${floorOf(r.location)}</strong></td>
                <td><strong>${esc(r.name)}</strong><br><span class="muted">${esc(r.location)}</span></td>
                <td>${TYPE_LABEL[r.type]}</td>
                <td class="muted">${r.type === 'MEETING_ROOM'
                  ? `최대 ${r.capacity}명`
                  : `${esc(r.category)} · ${esc(r.serialNumber)}`}</td>
                <td>
                  <label class="sr-only" for="status-${r.id}">${esc(r.name)} 상태</label>
                  <select class="select" id="status-${r.id}" data-status-of="${r.id}">
                    ${Object.entries(RESOURCE_STATUS).map(([v, l]) =>
                      `<option value="${v}" ${r.status === v ? 'selected' : ''}>${l}</option>`).join('')}
                  </select>
                </td>
                <td>
                  <div class="table__actions">
                    <button class="btn btn--ghost btn--sm" data-edit="${r.id}">수정</button>
                    <button class="btn btn--danger btn--sm" data-deactivate="${r.id}">비활성화</button>
                  </div>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
      ${pagerHtml(data)}`;

    const find = (id) => data.content.find((r) => r.id === Number(id));
    const reload = () => { loadManagedResources(); loadStats(); };

    // 상태 변경: 점검 중·사용 불가로 바꾸면 서버가 미래 예약을 자동 반려하므로 먼저 확인받는다
    $$('[data-status-of]', box).forEach((select) => select.addEventListener('change', () => {
      const r = find(select.dataset.statusOf);
      const next = select.value;
      const change = async () => {
        await api('PATCH', `/api/admin/resources/${r.id}/status`, { body: { status: next } });
        toast(`${r.name}: ${RESOURCE_STATUS[next]}(으)로 바꿨습니다.`);
        reload();
      };
      if (next === 'AVAILABLE') {
        runButton(select, change);
        return;
      }
      select.value = r.status;      // 확인 전에는 원래 값으로 되돌려 둔다
      confirmAction({
        title: `${RESOURCE_STATUS[next]}(으)로 변경`,
        message: `${r.name}을(를) ${RESOURCE_STATUS[next]}(으)로 바꿉니다. 아직 시작하지 않은 예약은 사유와 함께 자동 반려됩니다.`,
        confirmLabel: '상태 변경',
        danger: true,
        action: change,
      });
    }));

    $$('[data-edit]', box).forEach((btn) => btn.addEventListener('click', () => openResourceForm(find(btn.dataset.edit))));

    $$('[data-deactivate]', box).forEach((btn) => btn.addEventListener('click', () => {
      const r = find(btn.dataset.deactivate);
      confirmAction({
        title: '자원 비활성화',
        message: `${r.name}을(를) 목록에서 숨깁니다. 지난 예약 기록은 그대로 남고, 아직 시작하지 않은 예약은 자동 반려됩니다.`,
        confirmLabel: '비활성화',
        danger: true,
        action: async () => {
          await api('DELETE', `/api/admin/resources/${r.id}`);
          toast(`${r.name}을(를) 비활성화했습니다.`);
          reload();
        },
      });
    }));

    bindPager(box, (page) => { manageFilter.page = page; loadManagedResources(); });
  } catch (err) {
    box.innerHTML = `<div class="empty"><strong>자원을 불러오지 못했습니다</strong>${esc(err.message)}</div>`;
  }
}

/*
 * 자원 등록·수정 팝업
 *  등록: POST /api/admin/resources (유형 선택 가능)
 *  수정: PUT  /api/admin/resources/{id} (유형은 바꿀 수 없어서 선택칸을 잠근다)
 * 유형에 따라 회의실 칸(인원·비품) / 장비 칸(분류·모델·관리 번호)을 바꿔 보여 준다
 */
function openResourceForm(resource = null) {
  const editing = Boolean(resource);
  const v = (key) => esc(resource?.[key] ?? '');

  const dialog = openModal({
    title: editing ? '자원 수정' : '자원 등록',
    subtitle: editing ? '유형은 등록 후 바꿀 수 없습니다.' : '등록하면 바로 "사용 가능" 상태가 됩니다.',
    submitLabel: editing ? '저장' : '등록',
    body: `
      <label class="field">
        <span class="field__label">유형</span>
        <select class="select" name="type" ${editing ? 'disabled' : ''}>
          <option value="MEETING_ROOM" ${resource?.type === 'MEETING_ROOM' ? 'selected' : ''}>회의실</option>
          <option value="EQUIPMENT" ${resource?.type === 'EQUIPMENT' ? 'selected' : ''}>공용 장비</option>
        </select>
      </label>
      <div class="form-row">
        <label class="field">
          <span class="field__label">이름</span>
          <input class="input" name="name" required maxlength="100" value="${v('name')}" placeholder="예: 소회의실 C">
        </label>
        <label class="field">
          <span class="field__label">위치</span>
          <input class="input" name="location" required maxlength="100" value="${v('location')}" placeholder="예: 3층 303호">
        </label>
      </div>
      <label class="field">
        <span class="field__label">설명 (선택)</span>
        <input class="input" name="description" maxlength="500" value="${v('description')}">
      </label>
      <div class="form-row" data-for="MEETING_ROOM">
        <label class="field">
          <span class="field__label">수용 인원</span>
          <input class="input" name="capacity" type="number" min="1" value="${v('capacity')}">
        </label>
        <label class="field">
          <span class="field__label">구비 비품 (쉼표로 구분)</span>
          <input class="input" name="amenities" maxlength="255" value="${v('amenities')}" placeholder="화이트보드,대형 모니터">
        </label>
      </div>
      <div data-for="EQUIPMENT" style="display:grid;gap:14px">
        <div class="form-row">
          <label class="field">
            <span class="field__label">분류</span>
            <input class="input" name="category" maxlength="50" value="${v('category')}" placeholder="예: 노트북">
          </label>
          <label class="field">
            <span class="field__label">모델명 (선택)</span>
            <input class="input" name="modelName" maxlength="100" value="${v('modelName')}">
          </label>
        </div>
        <label class="field">
          <span class="field__label">관리 번호</span>
          <input class="input" name="serialNumber" maxlength="100" value="${v('serialNumber')}" placeholder="예: NB-003">
        </label>
      </div>`,
    onSubmit: async (form) => {
      const type = form.type.value;
      const text = (name) => form[name].value.trim() || null;   // 빈칸은 null로 보내 "값 없음"으로 처리

      const body = {
        name: form.name.value.trim(),
        type,
        description: text('description'),
        location: form.location.value.trim(),
        capacity: type === 'MEETING_ROOM' && form.capacity.value ? Number(form.capacity.value) : null,
        amenities: type === 'MEETING_ROOM' ? text('amenities') : null,
        category: type === 'EQUIPMENT' ? text('category') : null,
        modelName: type === 'EQUIPMENT' ? text('modelName') : null,
        serialNumber: type === 'EQUIPMENT' ? text('serialNumber') : null,
      };

      if (editing) {
        await api('PUT', `/api/admin/resources/${resource.id}`, { body });
        toast(`${body.name}을(를) 저장했습니다.`);
      } else {
        await api('POST', '/api/admin/resources', { body });
        toast(`${body.name}을(를) 등록했습니다.`);
      }
      loadManagedResources();
      loadStats();
    },
  });

  // 유형에 맞는 칸만 보이게
  const syncFields = () => {
    const type = $('[name="type"]', dialog).value;
    $$('[data-for]', dialog).forEach((el) => { el.hidden = el.dataset.for !== type; });
  };
  $('[name="type"]', dialog).addEventListener('change', syncFields);
  syncFields();
}
