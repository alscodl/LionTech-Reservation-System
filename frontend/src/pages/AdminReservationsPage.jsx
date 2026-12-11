import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { AdminHeader, AdminReservationList } from '../components/AdminParts.jsx';
import { Empty, Loading, Pager } from '../components/common.jsx';
import { RSV_STATUS, dayStart, nextDayStart, todayStr } from '../lib/format.js';

/*
 * 관리자: 전체 예약 (상태·자원·날짜로 검색)
 *   GET /api/admin/reservations?status=&resourceId=&from=&to=&page=
 *   날짜 하나를 고르면 "그날 0시 이상 ~ 다음 날 0시 미만"으로 검색 (서버 규칙과 같음)
 */
export default function AdminReservationsPage() {
  const [filter, setFilter] = useState({ status: '', resourceId: '', date: '' });
  const [draft, setDraft] = useState(filter);           // 입력 중인 값 (검색 버튼으로 반영)
  const [page, setPage] = useState(0);
  const [version, setVersion] = useState(0);
  const [resources, setResources] = useState([]);       // 자원 선택 목록
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  // 자원 선택 목록은 처음 한 번만 (최대 100개, 이름순)
  useEffect(() => {
    api('GET', '/api/resources', { query: { size: 100, sort: 'name' } })
      .then((res) => setResources(res.content))
      .catch(() => setResources([]));                  // 못 받아도 다른 조건으로 검색 가능
  }, []);

  useEffect(() => {
    let ignore = false;
    setData(null);
    setError('');
    api('GET', '/api/admin/reservations', {
      query: {
        status: filter.status,
        resourceId: filter.resourceId,
        from: filter.date ? dayStart(filter.date) : '',
        to: filter.date ? nextDayStart(filter.date) : '',
        page,
        size: 10,
      },
    })
      .then((res) => { if (!ignore) setData(res); })
      .catch((err) => { if (!ignore) setError(err.message); });
    return () => { ignore = true; };
  }, [filter, page, version]);

  const search = (next) => { setFilter(next); setPage(0); };

  return (
    <>
      <AdminHeader
        title="전체 예약"
        desc="상태·자원·날짜로 예약을 찾고, 이용이 끝난 예약은 반납이나 노쇼로 처리하세요."
        version={version}
      />

      <form className="filters" onSubmit={(e) => { e.preventDefault(); search(draft); }}>
        <label className="field">
          <span className="field__label">상태</span>
          <select className="select" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}>
            <option value="">전체</option>
            {Object.entries(RSV_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="field field--grow">
          <span className="field__label">자원</span>
          <select className="select" value={draft.resourceId} onChange={(e) => setDraft({ ...draft, resourceId: e.target.value })}>
            <option value="">전체</option>
            {resources.map((r) => <option key={r.id} value={r.id}>{r.name} ({r.location})</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field__label">이용 날짜</span>
          <input className="input" type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
        </label>
        <button
          className="btn btn--ghost" type="button"
          onClick={() => { const next = { ...draft, date: todayStr() }; setDraft(next); search(next); }}
        >
          오늘
        </button>
        <button className="btn btn--ink" type="submit">검색</button>
      </form>

      {error && <Empty title="예약을 불러오지 못했습니다">{error}</Empty>}
      {!error && !data && <Loading />}
      {data && data.content.length === 0 && (
        <Empty title="조건에 맞는 예약이 없습니다">상태나 날짜 조건을 바꿔 보세요.</Empty>
      )}
      {data && data.content.length > 0 && (
        <>
          <p className="result-count">예약 {data.totalElements}건</p>
          <AdminReservationList reservations={data.content} onChanged={() => setVersion((v) => v + 1)} />
          <Pager data={data} onPage={setPage} />
        </>
      )}
    </>
  );
}
