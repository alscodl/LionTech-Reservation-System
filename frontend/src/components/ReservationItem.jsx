import { StatusPill } from './common.jsx';
import { RSV_STATUS, WEEK, fmtRange } from '../lib/format.js';

/*
 * 예약 한 건. "내 예약"과 관리자 화면이 함께 쓴다.
 *  mine  : 내 예약 → 시작 전이고 진행 중(승인 대기·확정)이면 취소 버튼
 *  admin : 관리자 → 신청자 이름 + 상태별 처리 버튼
 *          승인 대기 → 승인·반려 / 예약 확정 → 반납 확인·노쇼
 *  onAction(종류, 예약)으로 부모에게 어떤 버튼을 눌렀는지 알린다
 *  busy  : 처리 중이면 버튼을 잠근다
 */
export default function ReservationItem({ reservation: r, mine = false, admin = false, busy = false, onAction }) {
  const start = new Date(r.startAt);
  const cancelable = mine && ['PENDING', 'APPROVED'].includes(r.status) && start > new Date();

  return (
    <li className="rsv">
      {/* 왼쪽 날짜 블록: 달력 한 장처럼 */}
      <div className="rsv__date">
        <div className="rsv__day">{start.getDate()}</div>
        <div className="rsv__month">{start.getMonth() + 1}월 ({WEEK[start.getDay()]})</div>
      </div>

      <div>
        <div className="rsv__title">
          {r.resourceName}
          {admin && <span className="muted">· {r.memberName}</span>}
        </div>
        <div className="rsv__time">{fmtRange(r.startAt, r.endAt)}</div>
        <div className="rsv__purpose">{r.purpose}</div>
        {r.status === 'REJECTED' && r.rejectReason && (
          <div className="rsv__reason">반려 사유: {r.rejectReason}</div>
        )}
      </div>

      <div className="rsv__side">
        <StatusPill status={r.status} labels={RSV_STATUS} />
        <div className="rsv__actions">
          {cancelable && (
            <button className="btn btn--danger btn--sm" disabled={busy} onClick={() => onAction('cancel', r)}>취소</button>
          )}
          {admin && r.status === 'PENDING' && (
            <>
              <button className="btn btn--primary btn--sm" disabled={busy} onClick={() => onAction('approve', r)}>승인</button>
              <button className="btn btn--danger btn--sm" disabled={busy} onClick={() => onAction('reject', r)}>반려</button>
            </>
          )}
          {admin && r.status === 'APPROVED' && (
            <>
              <button className="btn btn--ink btn--sm" disabled={busy} onClick={() => onAction('complete', r)}>반납 확인</button>
              <button className="btn btn--danger btn--sm" disabled={busy} onClick={() => onAction('noShow', r)}>노쇼 처리</button>
            </>
          )}
        </div>
      </div>
    </li>
  );
}
