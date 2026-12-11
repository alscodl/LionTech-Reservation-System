/*
 * API 호출 공통 함수
 *  - 모든 요청이 이 함수를 거친다 → 토큰 첨부, 오류 처리를 한곳에서
 *  - 서버 오류 응답 { status, code, message }를 ApiError로 바꿔 던진다
 *    → 화면은 err.message를 그대로 보여 주면 된다 (예: "해당 시간에 이미 예약이 있습니다.")
 *  - 주소는 "/api/..."(상대 경로). 개발 땐 Vite proxy가, Docker에선 nginx가 Spring으로 전달한다
 */

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const TOKEN_KEY = 'lt_token';

export function getToken() {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}
export function setToken(token) {
  try { localStorage.setItem(TOKEN_KEY, token); } catch { /* 저장 불가 환경은 무시 */ }
}
export function removeToken() {
  try { localStorage.removeItem(TOKEN_KEY); } catch { /* 무시 */ }
}

// 로그인한 상태에서 401이 오면(토큰 만료) 부를 함수. AuthProvider가 "로그아웃"을 등록한다
let onUnauthorized = () => {};
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

export async function api(method, path, { body, query } = {}) {
  // 검색 조건 중 비어 있는 값은 주소에 붙이지 않는다 (서버에서 "조건 없음"으로 처리됨)
  const url = new URL(path, window.location.origin);
  Object.entries(query ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') url.searchParams.append(key, value);
  });

  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;    // Swagger의 Authorize와 같은 역할

  let res;
  try {
    res = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, 'NETWORK', '서버에 연결할 수 없습니다. 서버가 실행 중인지 확인하세요.');
  }

  if (res.status === 204) return null;                     // 본문이 없는 성공 (비활성화 등)
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized();      // 토큰 만료 → 로그아웃
    throw new ApiError(res.status, data?.code ?? 'UNKNOWN', data?.message ?? '요청을 처리하지 못했습니다.');
  }
  return data;
}
