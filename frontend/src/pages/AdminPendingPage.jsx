import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { AdminHeader, AdminReservationList } from '../components/AdminParts.jsx';
import { Empty, Loading, Pager } from '../components/common.jsx';

/*
 * 관리자: 승인 대기
 *   GET /api/admin/reservations?status=PENDING&sort=startAt,asc
 *   먼저 시작하는 예약부터 처리하도록 시작 시각 오름차순
 */
export default function AdminPendingPage() {
  const [page, setPage] = useState(0);
  const [version, setVersion] = useState(0);     // 처리 후 목록·수치 새로 고침용
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    setError('');
    api('GET', '/api/admin/reservations', {
      query: { status: 'PENDING', page, size: 10, sort: 'startAt,asc' },
    })
      .then((res) => { if (!ignore) setData(res); })
      .catch((err) => { if (!ignore) setError(err.message); });
    return () => { ignore = true; };
  }, [page, version]);

  return (
    <>
      <AdminHeader
        title="승인 대기"
        desc="직원이 신청한 예약을 확인하고 승인하거나 사유와 함께 반려하세요."
        version={version}
      />
      {error && <Empty title="예약을 불러오지 못했습니다">{error}</Empty>}
      {!error && !data && <Loading />}
      {data && data.content.length === 0 && (
        <Empty title="승인을 기다리는 예약이 없습니다">새 신청이 들어오면 여기에 표시됩니다.</Empty>
      )}
      {data && data.content.length > 0 && (
        <>
          <AdminReservationList reservations={data.content} onChanged={() => setVersion((v) => v + 1)} />
          <Pager data={data} onPage={setPage} />
        </>
      )}
    </>
  );
}
