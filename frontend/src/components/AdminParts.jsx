import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { api } from '../api/client.js';
import Modal, { ConfirmModal } from './Modal.jsx';
import ReservationItem from './ReservationItem.jsx';
import { useToast } from './Toast.jsx';
import { dayStart, fmtRange, nextDayStart, todayStr } from '../lib/format.js';

/*
 * 관리자 화면 공통 부품
 *  - AdminHeader          : 제목 + 하위 탭 + 요약 수치
 *  - AdminReservationList : 예약 목록 + 승인·반려·반납·노쇼 처리
 * 모든 요청이 /api/admin/** 이라 직원 토큰이면 서버가 403으로 막는다
 */

// version이 바뀔 때마다(처리 후) 요약 수치를 다시 불러온다
export function AdminHeader({ title, desc, version = 0 }) {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    let ignore = false;
    const today = todayStr();
    // 별도 통계 API 없이 검색 API의 totalElements(전체 개수)를 활용. size=1로 데이터는 최소로 받는다
    Promise.all([
      api('GET', '/api/admin/reservations', { query: { status: 'PENDING', size: 1 } }),
      api('GET', '/api/admin/reservations', { query: { from: dayStart(today), to: nextDayStart(today), size: 1 } }),
      api('GET', '/api/resources', { query: { status: 'MAINTENANCE', size: 1 } }),
      api('GET', '/api/resources', { query: { status: 'UNAVAILABLE', size: 1 } }),
    ])
      .then(([pending, todayRsv, maintenance, unavailable]) => {
        if (!ignore) {
          setStats({
            pending: pending.totalElements,
            today: todayRsv.totalElements,
            blocked: maintenance.totalElements + unavailable.totalElements,
          });
        }
      })
      .catch(() => { if (!ignore) setStats(null); });   // 수치는 보조 정보라 실패하면 조용히 숨김
    return () => { ignore = true; };
  }, [version]);

  return (
    <>
      <div className="page__head">
        <div>
          <h1 className="page__title">{title}</h1>
          <p className="page__desc">{desc}</p>
        </div>
      </div>
      <nav className="subnav" aria-label="관리 메뉴">
        <NavLink to="/admin/pending">승인 대기</NavLink>
        <NavLink to="/admin/reservations">전체 예약</NavLink>
        <NavLink to="/admin/resources">자원 관리</NavLink>
      </nav>
      {stats && (
        <section className="stats" aria-label="오늘의 현황">
          <div className={`stat ${stats.pending > 0 ? 'stat--alert' : ''}`}>
            <div className="stat__label">승인을 기다리는 예약</div>
            <div className="stat__value">{stats.pending}건</div>
          </div>
          <div className="stat">
            <div className="stat__label">오늘 시작하는 예약</div>
            <div className="stat__value">{stats.today}건</div>
          </div>
          <div className="stat">
            <div className="stat__label">점검 중·사용 불가 자원</div>
            <div className="stat__value">{stats.blocked}개</div>
          </div>
        </section>
      )}
    </>
  );
}

/*
 * 관리자 예약 목록 + 처리 버튼
 *  승인·반납 → 바로 실행 / 반려 → 사유 입력 팝업 / 노쇼 → 확인 팝업
 *  처리가 끝나면 onChanged()로 부모에게 알려 목록·수치를 새로 고친다
 */
export function AdminReservationList({ reservations, onChanged }) {
  const toast = useToast();
  const [dialog, setDialog] = useState(null);     // { kind: 'reject' | 'noShow', r }
  const [reason, setReason] = useState('');
  const [busyId, setBusyId] = useState(null);

  // 바로 실행하는 처리(승인·반납): 누르는 동안 그 예약의 버튼을 잠근다
  async function runNow(r, path, message) {
    setBusyId(r.id);
    try {
      await api('PATCH', `/api/admin/reservations/${r.id}/${path}`);
      toast(message);
      onChanged();
    } catch (err) {
      toast(err.message, 'error');             // 예: 이미 처리된 예약 → 409 메시지
    } finally {
      setBusyId(null);
    }
  }

  function handleAction(kind, r) {
    if (kind === 'approve') runNow(r, 'approve', '예약을 승인했습니다.');
    if (kind === 'complete') runNow(r, 'complete', '반납을 확인했습니다.');
    if (kind === 'reject') { setReason(''); setDialog({ kind, r }); }
    if (kind === 'noShow') setDialog({ kind, r });
  }

  return (
    <>
      <ul className="rsv-list">
        {reservations.map((r) => (
          // busy: 처리 중인 예약의 버튼을 잠가 두 번 누르는 것을 막는다
          <ReservationItem key={r.id} reservation={r} admin busy={busyId === r.id} onAction={handleAction} />
        ))}
      </ul>

      {dialog?.kind === 'reject' && (
        <Modal
          title="예약 반려"
          subtitle={`${dialog.r.memberName} · ${dialog.r.resourceName} · ${fmtRange(dialog.r.startAt, dialog.r.endAt)}`}
          submitLabel="반려"
          submitClass="btn--danger"
          onClose={() => setDialog(null)}
          onSubmit={async () => {
            if (!reason.trim()) throw new Error('반려 사유를 입력하세요.');
            await api('PATCH', `/api/admin/reservations/${dialog.r.id}/reject`, { body: { reason: reason.trim() } });
            toast('예약을 반려했습니다.');
            onChanged();
          }}
        >
          <label className="field">
            <span className="field__label">반려 사유</span>
            <textarea
              className="textarea" maxLength={255} placeholder="예: 해당 시간 임원 회의 우선 배정"
              value={reason} onChange={(e) => setReason(e.target.value)}
            />
            <span className="field__hint">신청자가 "내 예약"에서 이 사유를 확인합니다.</span>
          </label>
        </Modal>
      )}

      {dialog?.kind === 'noShow' && (
        <ConfirmModal
          title="노쇼 처리"
          message={`${dialog.r.memberName}님의 ${dialog.r.resourceName} 예약을 노쇼로 기록합니다. 기록은 되돌릴 수 없습니다.`}
          confirmLabel="노쇼 처리"
          danger
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await api('PATCH', `/api/admin/reservations/${dialog.r.id}/no-show`);
            toast('노쇼로 기록했습니다.');
            onChanged();
          }}
        />
      )}
    </>
  );
}
