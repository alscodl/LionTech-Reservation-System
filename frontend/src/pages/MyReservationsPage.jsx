import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { ConfirmModal } from '../components/Modal.jsx';
import ReservationItem from '../components/ReservationItem.jsx';
import { useToast } from '../components/Toast.jsx';
import { Empty, Loading, Pager } from '../components/common.jsx';
import { RSV_STATUS, fmtRange } from '../lib/format.js';

/*
 * 내 예약
 *   목록: GET /api/reservations/me?status=&page=   (회원 ID는 토큰 기준 → 남의 예약은 안 나옴)
 *   취소: PATCH /api/reservations/{id}/cancel     (이용 시작 전까지만)
 */
export default function MyReservationsPage() {
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const [version, setVersion] = useState(0);             // 취소 후 다시 불러오기용 숫자
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [canceling, setCanceling] = useState(null);      // 취소 확인 팝업 대상

  useEffect(() => {
    let ignore = false;
    setData(null);
    setError('');
    api('GET', '/api/reservations/me', { query: { status, page, size: 10 } })
      .then((res) => { if (!ignore) setData(res); })
      .catch((err) => { if (!ignore) setError(err.message); });
    return () => { ignore = true; };
  }, [status, page, version]);

  return (
    <>
      <div className="page__head">
        <div>
          <h1 className="page__title">내 예약</h1>
          <p className="page__desc">이용 시작 전까지는 직접 취소할 수 있습니다.</p>
        </div>
        <Link className="btn btn--primary" to="/resources">새 예약 신청</Link>
      </div>

      {/* 상태 칩: 누르면 그 상태의 예약만 */}
      <div className="subnav" role="group" aria-label="상태로 걸러 보기">
        {[['', '전체'], ...Object.entries(RSV_STATUS)].map(([value, label]) => (
          <a
            key={value} href="#"
            aria-current={status === value ? 'page' : undefined}
            onClick={(e) => { e.preventDefault(); setStatus(value); setPage(0); }}
          >
            {label}
          </a>
        ))}
      </div>

      {error && <Empty title="예약을 불러오지 못했습니다">{error}</Empty>}
      {!error && !data && <Loading />}
      {data && data.content.length === 0 && (
        <Empty title="예약이 없습니다"><Link to="/resources">자원 찾기</Link>에서 회의실이나 장비를 예약하세요.</Empty>
      )}
      {data && data.content.length > 0 && (
        <>
          <ul className="rsv-list">
            {data.content.map((r) => (
              <ReservationItem key={r.id} reservation={r} mine onAction={(_, target) => setCanceling(target)} />
            ))}
          </ul>
          <Pager data={data} onPage={setPage} />
        </>
      )}

      {canceling && (
        <ConfirmModal
          title="예약 취소"
          message={`${canceling.resourceName} · ${fmtRange(canceling.startAt, canceling.endAt)} 예약을 취소합니다. 취소한 예약은 되돌릴 수 없습니다.`}
          confirmLabel="예약 취소"
          danger
          onConfirm={async () => {
            await api('PATCH', `/api/reservations/${canceling.id}/cancel`);
            toast('예약을 취소했습니다.');
            setVersion((v) => v + 1);
          }}
          onClose={() => setCanceling(null)}
        />
      )}
    </>
  );
}
