/*
 * 여러 화면에서 쓰는 작은 컴포넌트 모음
 */

// 상태 배지. CSS의 .pill--available 같은 클래스와 짝을 이룬다
export function StatusPill({ status, labels }) {
  return <span className={`pill pill--${status.toLowerCase()}`}>{labels[status] ?? status}</span>;
}

// 이전 / 다음 페이지. 서버 PageResponse의 page, totalPages, last를 그대로 쓴다
export function Pager({ data, onPage }) {
  if (!data || data.totalPages <= 1) return null;
  return (
    <nav className="pager" aria-label="페이지 이동">
      <button className="btn btn--ghost btn--sm" disabled={data.page === 0} onClick={() => onPage(data.page - 1)}>이전</button>
      <span>{data.page + 1} / {data.totalPages}</span>
      <button className="btn btn--ghost btn--sm" disabled={data.last} onClick={() => onPage(data.page + 1)}>다음</button>
    </nav>
  );
}

// 빈 화면 / 오류 안내 (무엇을 하면 되는지 함께 알려 준다)
export function Empty({ title, children }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children}
    </div>
  );
}

export function Loading() {
  return <p className="loading">불러오는 중…</p>;
}
