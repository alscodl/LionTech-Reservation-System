/*
 * 화면 표시용 도구: enum 한글 라벨, 날짜 형식, 층 번호
 */

// 서버 enum 값 → 화면에 보일 한글
export const TYPE_LABEL = { MEETING_ROOM: '회의실', EQUIPMENT: '공용 장비' };
export const RESOURCE_STATUS = { AVAILABLE: '사용 가능', MAINTENANCE: '점검 중', UNAVAILABLE: '사용 불가' };
export const RSV_STATUS = {
  PENDING: '승인 대기', APPROVED: '예약 확정', REJECTED: '반려',
  CANCELED: '취소', COMPLETED: '반납 완료', NO_SHOW: '노쇼',
};

// "3층 301호" → "3F". 안내판의 층 타일에 쓴다
export function floorOf(location) {
  const m = /(\d+)\s*층/.exec(location ?? '');
  return m ? `${m[1]}F` : '—';
}

// 서버는 시간대 없는 한국 시간("2026-12-11T10:00:00")을 쓴다. 브라우저도 한국 시간이라 그대로 해석된다
export const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const pad = (n) => String(n).padStart(2, '0');
export const fmtDate = (d) => `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK[d.getDay()]})`;
export const fmtTime = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

export function fmtRange(startIso, endIso) {
  const s = new Date(startIso);
  const e = new Date(endIso);
  return s.toDateString() === e.toDateString()
    ? `${fmtDate(s)} ${fmtTime(s)} ~ ${fmtTime(e)}`
    : `${fmtDate(s)} ${fmtTime(s)} ~ ${fmtDate(e)} ${fmtTime(e)}`;
}

// <input type="datetime-local"> 값 형식: "2026-12-11T10:00"
export const toInputValue = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

// API 형식으로: 초가 없으면 ":00" 추가
export const toApiDateTime = (v) => (v && v.length === 16 ? `${v}:00` : v);

// 날짜("2026-12-11") → 그날 0시 / 다음 날 0시 (기간 검색: 이상 ~ 미만)
export const dayStart = (dateStr) => `${dateStr}T00:00:00`;
export function nextDayStart(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T00:00:00`;
}
export function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
