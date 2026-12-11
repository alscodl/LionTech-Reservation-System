import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import Modal from '../components/Modal.jsx';
import { useToast } from '../components/Toast.jsx';
import { Empty, Loading, Pager, StatusPill } from '../components/common.jsx';
import {
  RESOURCE_STATUS, TYPE_LABEL, floorOf, toApiDateTime, toInputValue,
} from '../lib/format.js';

/*
 * 자원 찾기 (직원·관리자 공통)
 *   GET /api/resources?type=&status=&minCapacity=&keyword=&page=&size=
 *   목록은 "층별 안내판" 모양: 왼쪽 층 번호 타일 + 자원 정보 + 상태 + 예약 버튼
 */
export default function ResourcesPage() {
  // 실제 검색에 쓰는 조건. 바뀌면 아래 useEffect가 다시 불러온다
  const [filter, setFilter] = useState({ type: '', status: '', minCapacity: '', keyword: '' });
  const [page, setPage] = useState(0);
  // 입력 중인 값 (검색 버튼을 눌러야 filter에 반영)
  const [draft, setDraft] = useState({ minCapacity: '', keyword: '' });

  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [booking, setBooking] = useState(null);           // 예약 팝업을 띄울 자원 (null이면 닫힘)

  useEffect(() => {
    let ignore = false;      // 응답이 늦게 와서 이전 검색 결과가 덮어쓰는 것을 막는다
    setData(null);
    setError('');
    api('GET', '/api/resources', {
      query: {
        ...filter,
        minCapacity: filter.type === 'EQUIPMENT' ? '' : filter.minCapacity,   // 장비엔 인원 조건 없음
        page,
        size: 8,
      },
    })
      .then((res) => { if (!ignore) setData(res); })
      .catch((err) => { if (!ignore) setError(err.message); });
    return () => { ignore = true; };
  }, [filter, page]);

  // 조건이 바뀌면 항상 첫 페이지부터
  const applyFilter = (next) => {
    setFilter({ ...filter, ...next });
    setPage(0);
  };

  function submit(e) {
    e.preventDefault();
    applyFilter({ minCapacity: draft.minCapacity, keyword: draft.keyword.trim() });
  }

  return (
    <>
      <div className="page__head">
        <div>
          <h1 className="page__title">자원 찾기</h1>
          <p className="page__desc">회의실과 공용 장비를 찾아 예약을 신청하세요. 신청 후 총무팀 승인으로 확정됩니다.</p>
        </div>
      </div>

      <form className="filters" onSubmit={submit}>
        <div className="field">
          <span className="field__label">유형</span>
          <div className="segmented" role="group" aria-label="자원 유형">
            {[['', '전체'], ['MEETING_ROOM', '회의실'], ['EQUIPMENT', '공용 장비']].map(([value, label]) => (
              <button
                key={value} type="button" aria-pressed={filter.type === value}
                onClick={() => applyFilter({ type: value })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <label className="field">
          <span className="field__label">상태</span>
          <select className="select" value={filter.status} onChange={(e) => applyFilter({ status: e.target.value })}>
            <option value="">전체</option>
            {Object.entries(RESOURCE_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        {/* 수용 인원은 회의실에만 있으므로 "공용 장비"를 고르면 숨긴다 */}
        {filter.type !== 'EQUIPMENT' && (
          <label className="field field--narrow">
            <span className="field__label">최소 인원</span>
            <input
              className="input" type="number" min="1" placeholder="예: 6"
              value={draft.minCapacity} onChange={(e) => setDraft({ ...draft, minCapacity: e.target.value })}
            />
          </label>
        )}
        <label className="field field--grow">
          <span className="field__label">이름 또는 위치</span>
          <input
            className="input" type="search" placeholder="예: 대회의실, 3층, 노트북"
            value={draft.keyword} onChange={(e) => setDraft({ ...draft, keyword: e.target.value })}
          />
        </label>
        <button className="btn btn--ink" type="submit">검색</button>
      </form>

      {error && <Empty title="자원 목록을 불러오지 못했습니다">{error}</Empty>}
      {!error && !data && <Loading />}
      {data && data.content.length === 0 && (
        <Empty title="조건에 맞는 자원이 없습니다">검색어를 줄이거나 유형·상태를 "전체"로 바꿔 보세요.</Empty>
      )}
      {data && data.content.length > 0 && (
        <>
          <p className="result-count">조건에 맞는 자원 {data.totalElements}개</p>
          <ul className="dir-list">
            {data.content.map((r) => <ResourceRow key={r.id} resource={r} onBook={() => setBooking(r)} />)}
          </ul>
          <Pager data={data} onPage={setPage} />
        </>
      )}

      {booking && <ReservationModal resource={booking} onClose={() => setBooking(null)} />}
    </>
  );
}

// 자원 한 줄. 회의실은 인원·비품, 장비는 분류·모델·관리 번호를 보여 준다
function ResourceRow({ resource: r, onBook }) {
  const reservable = r.status === 'AVAILABLE';
  const meta = r.type === 'MEETING_ROOM'
    ? [`최대 ${r.capacity}명`, r.amenities?.split(',').join(', ')]
    : [r.category, r.modelName, r.serialNumber && `관리 번호 ${r.serialNumber}`];

  // 예약할 수 없는 자원은 버튼을 잠그고 이유를 적는다 (요구사항: 점검 중·사용 불가는 직원에게 안내)
  const note = {
    MAINTENANCE: '점검이 끝나면 예약할 수 있습니다',
    UNAVAILABLE: '현재 사용할 수 없는 자원입니다',
  }[r.status];

  return (
    <li className={`dir-row ${reservable ? '' : 'dir-row--off'}`}>
      <div className="dir-row__floor">
        {floorOf(r.location)}
        <small>{r.type === 'MEETING_ROOM' ? '회의실' : '장비'}</small>
      </div>
      <div className="dir-row__main">
        <h3 className="dir-row__name">
          {r.name} <span className="dir-row__type">{TYPE_LABEL[r.type]}</span>
        </h3>
        <div className="dir-row__meta">
          <span>{r.location}</span>
          {meta.filter(Boolean).map((m) => <span key={m}>{m}</span>)}
        </div>
        {r.description && <p className="dir-row__desc">{r.description}</p>}
      </div>
      <div className="dir-row__status"><StatusPill status={r.status} labels={RESOURCE_STATUS} /></div>
      <div className="dir-row__action">
        <button className="btn btn--primary btn--sm" disabled={!reservable} onClick={onBook}>예약 신청</button>
        {note && <span className="dir-row__note">{note}</span>}
      </div>
    </li>
  );
}

/*
 * 예약 신청 팝업 → POST /api/reservations
 * 화면에서도 기본 검사(과거·순서·4시간)를 하지만, 최종 판단(시간 중복, 하루 3건 등)은 서버가 한다.
 * 서버가 409를 돌려주면 그 메시지가 팝업 안에 그대로 표시된다.
 */
function ReservationModal({ resource, onClose }) {
  const toast = useToast();

  // 기본값: 다음 정각부터 1시간
  const [form, setForm] = useState(() => {
    const start = new Date();
    start.setMinutes(0, 0, 0);
    start.setHours(start.getHours() + 1);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    return { startAt: toInputValue(start), endAt: toInputValue(end), purpose: '' };
  });
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit() {
    const purpose = form.purpose.trim();
    if (!form.startAt || !form.endAt || !purpose) throw new Error('시작, 종료, 사용 목적을 모두 입력하세요.');
    const s = new Date(form.startAt);
    const e = new Date(form.endAt);
    if (s < new Date()) throw new Error('현재 시각 이전으로는 예약할 수 없습니다.');
    if (e <= s) throw new Error('종료 시각은 시작 시각보다 나중이어야 합니다.');
    if (e - s > 4 * 60 * 60 * 1000) throw new Error('1회 최대 4시간까지 예약할 수 있습니다.');

    await api('POST', '/api/reservations', {
      body: {
        resourceId: resource.id,
        startAt: toApiDateTime(form.startAt),
        endAt: toApiDateTime(form.endAt),
        purpose,
      },
    });
    toast('예약을 신청했습니다. 승인되면 "내 예약"에서 확정으로 바뀝니다.');
  }

  return (
    <Modal title="예약 신청" subtitle="신청 후 총무팀이 승인하면 확정됩니다." submitLabel="예약 신청" onSubmit={submit} onClose={onClose}>
      <div className="picked">
        <div className="picked__floor">{floorOf(resource.location)}</div>
        <div className="picked__info">
          <strong>{resource.name}</strong>
          <span className="muted">{resource.location}</span>
        </div>
      </div>
      <div className="form-row">
        <label className="field">
          <span className="field__label">시작</span>
          <input className="input" type="datetime-local" name="startAt" step="600" value={form.startAt} onChange={change} />
        </label>
        <label className="field">
          <span className="field__label">종료</span>
          <input className="input" type="datetime-local" name="endAt" step="600" value={form.endAt} onChange={change} />
        </label>
      </div>
      <label className="field">
        <span className="field__label">사용 목적</span>
        <input className="input" name="purpose" maxLength={255} placeholder="예: 주간 회의, 고객 미팅" value={form.purpose} onChange={change} />
      </label>
      <p className="notice">한 번에 최대 4시간, 하루 3건까지 신청할 수 있습니다.</p>
    </Modal>
  );
}
