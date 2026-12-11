import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { AdminHeader } from '../components/AdminParts.jsx';
import Modal, { ConfirmModal } from '../components/Modal.jsx';
import { useToast } from '../components/Toast.jsx';
import { Empty, Loading, Pager } from '../components/common.jsx';
import { RESOURCE_STATUS, TYPE_LABEL, floorOf } from '../lib/format.js';

/*
 * 관리자: 자원 관리
 *   목록:      GET    /api/resources (활성 자원)
 *   등록:      POST   /api/admin/resources
 *   수정:      PUT    /api/admin/resources/{id}
 *   상태 변경: PATCH  /api/admin/resources/{id}/status  (점검 중·사용 불가 → 미래 예약 자동 반려)
 *   비활성화:  DELETE /api/admin/resources/{id}         (204, 목록에서 숨김, 지난 기록은 유지)
 */
export default function AdminResourcesPage() {
  const toast = useToast();
  const [page, setPage] = useState(0);
  const [version, setVersion] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState(null);         // 등록·수정 팝업: { resource: null(등록) | 자원(수정) }
  const [confirm, setConfirm] = useState(null);   // 확인 팝업: { title, message, label, action }

  const reload = () => setVersion((v) => v + 1);

  useEffect(() => {
    let ignore = false;
    setError('');
    api('GET', '/api/resources', { query: { page, size: 10, sort: 'id' } })
      .then((res) => { if (!ignore) setData(res); })
      .catch((err) => { if (!ignore) setError(err.message); });
    return () => { ignore = true; };
  }, [page, version]);

  async function changeStatus(r, next) {
    await api('PATCH', `/api/admin/resources/${r.id}/status`, { body: { status: next } });
    toast(`${r.name}: ${RESOURCE_STATUS[next]}(으)로 바꿨습니다.`);
    reload();
  }

  // 사용 가능으로 되돌리는 건 바로, 점검 중·사용 불가는 자동 반려가 일어나므로 먼저 확인받는다
  function onStatusSelect(r, next) {
    if (next === r.status) return;
    if (next === 'AVAILABLE') {
      changeStatus(r, next).catch((err) => toast(err.message, 'error'));
      return;
    }
    setConfirm({
      title: `${RESOURCE_STATUS[next]}(으)로 변경`,
      message: `${r.name}을(를) ${RESOURCE_STATUS[next]}(으)로 바꿉니다. 아직 시작하지 않은 예약은 사유와 함께 자동 반려됩니다.`,
      label: '상태 변경',
      action: () => changeStatus(r, next),
    });
  }

  function onDeactivate(r) {
    setConfirm({
      title: '자원 비활성화',
      message: `${r.name}을(를) 목록에서 숨깁니다. 지난 예약 기록은 그대로 남고, 아직 시작하지 않은 예약은 자동 반려됩니다.`,
      label: '비활성화',
      action: async () => {
        await api('DELETE', `/api/admin/resources/${r.id}`);
        toast(`${r.name}을(를) 비활성화했습니다.`);
        reload();
      },
    });
  }

  return (
    <>
      <AdminHeader
        title="자원 관리"
        desc="회의실과 장비를 등록·수정하고, 점검이나 고장이 생기면 상태를 바꾸세요."
        version={version}
      />
      <div className="page__head" style={{ marginBottom: 12 }}>
        <span />
        <button className="btn btn--primary" onClick={() => setForm({ resource: null })}>자원 등록</button>
      </div>

      {error && <Empty title="자원을 불러오지 못했습니다">{error}</Empty>}
      {!error && !data && <Loading />}
      {data && data.content.length === 0 && (
        <Empty title="등록된 자원이 없습니다">"자원 등록"으로 첫 회의실이나 장비를 추가하세요.</Empty>
      )}
      {data && data.content.length > 0 && (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>층</th><th>이름</th><th>유형</th><th>상세</th><th>상태</th>
                  <th><span className="sr-only">관리</span></th>
                </tr>
              </thead>
              <tbody>
                {data.content.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{floorOf(r.location)}</strong></td>
                    <td><strong>{r.name}</strong><br /><span className="muted">{r.location}</span></td>
                    <td>{TYPE_LABEL[r.type]}</td>
                    <td className="muted">
                      {r.type === 'MEETING_ROOM' ? `최대 ${r.capacity}명` : `${r.category} · ${r.serialNumber}`}
                    </td>
                    <td>
                      {/* value는 서버 값 그대로 → 확인 팝업에서 취소하면 원래 상태로 보인다 */}
                      <select
                        className="select" aria-label={`${r.name} 상태`} value={r.status}
                        onChange={(e) => onStatusSelect(r, e.target.value)}
                      >
                        {Object.entries(RESOURCE_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </td>
                    <td>
                      <div className="table__actions">
                        <button className="btn btn--ghost btn--sm" onClick={() => setForm({ resource: r })}>수정</button>
                        <button className="btn btn--danger btn--sm" onClick={() => onDeactivate(r)}>비활성화</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager data={data} onPage={setPage} />
        </>
      )}

      {form && <ResourceFormModal resource={form.resource} onSaved={reload} onClose={() => setForm(null)} />}

      {confirm && (
        <ConfirmModal
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.label}
          danger
          onConfirm={confirm.action}
          onClose={() => setConfirm(null)}
        />
      )}
    </>
  );
}

/*
 * 자원 등록·수정 팝업
 *  유형에 따라 회의실 칸(인원·비품) / 장비 칸(분류·모델·관리 번호)을 바꿔 보여 준다
 *  수정할 때는 유형을 바꿀 수 없어서 선택칸을 잠근다 (서버도 요청의 type을 무시)
 */
function ResourceFormModal({ resource, onSaved, onClose }) {
  const toast = useToast();
  const editing = Boolean(resource);
  const [f, setF] = useState({
    type: resource?.type ?? 'MEETING_ROOM',
    name: resource?.name ?? '',
    location: resource?.location ?? '',
    description: resource?.description ?? '',
    capacity: resource?.capacity ?? '',
    amenities: resource?.amenities ?? '',
    category: resource?.category ?? '',
    modelName: resource?.modelName ?? '',
    serialNumber: resource?.serialNumber ?? '',
  });
  const change = (e) => setF({ ...f, [e.target.name]: e.target.value });
  const isRoom = f.type === 'MEETING_ROOM';

  async function submit() {
    const text = (v) => (String(v).trim() || null);       // 빈칸은 null로 보내 "값 없음"으로 처리
    const body = {
      name: f.name.trim(),
      type: f.type,
      description: text(f.description),
      location: f.location.trim(),
      capacity: isRoom && f.capacity !== '' ? Number(f.capacity) : null,
      amenities: isRoom ? text(f.amenities) : null,
      category: isRoom ? null : text(f.category),
      modelName: isRoom ? null : text(f.modelName),
      serialNumber: isRoom ? null : text(f.serialNumber),
    };
    if (editing) {
      await api('PUT', `/api/admin/resources/${resource.id}`, { body });
      toast(`${body.name}을(를) 저장했습니다.`);
    } else {
      await api('POST', '/api/admin/resources', { body });
      toast(`${body.name}을(를) 등록했습니다.`);
    }
    onSaved();
  }

  return (
    <Modal
      title={editing ? '자원 수정' : '자원 등록'}
      subtitle={editing ? '유형은 등록 후 바꿀 수 없습니다.' : '등록하면 바로 "사용 가능" 상태가 됩니다.'}
      submitLabel={editing ? '저장' : '등록'}
      onSubmit={submit}
      onClose={onClose}
    >
      <label className="field">
        <span className="field__label">유형</span>
        <select className="select" name="type" value={f.type} onChange={change} disabled={editing}>
          <option value="MEETING_ROOM">회의실</option>
          <option value="EQUIPMENT">공용 장비</option>
        </select>
      </label>
      <div className="form-row">
        <label className="field">
          <span className="field__label">이름</span>
          <input className="input" name="name" maxLength={100} placeholder="예: 소회의실 C" value={f.name} onChange={change} />
        </label>
        <label className="field">
          <span className="field__label">위치</span>
          <input className="input" name="location" maxLength={100} placeholder="예: 3층 303호" value={f.location} onChange={change} />
        </label>
      </div>
      <label className="field">
        <span className="field__label">설명 (선택)</span>
        <input className="input" name="description" maxLength={500} value={f.description} onChange={change} />
      </label>

      {isRoom ? (
        <div className="form-row">
          <label className="field">
            <span className="field__label">수용 인원</span>
            <input className="input" name="capacity" type="number" min="1" value={f.capacity} onChange={change} />
          </label>
          <label className="field">
            <span className="field__label">구비 비품 (쉼표로 구분)</span>
            <input className="input" name="amenities" maxLength={255} placeholder="화이트보드,대형 모니터" value={f.amenities} onChange={change} />
          </label>
        </div>
      ) : (
        <>
          <div className="form-row">
            <label className="field">
              <span className="field__label">분류</span>
              <input className="input" name="category" maxLength={50} placeholder="예: 노트북" value={f.category} onChange={change} />
            </label>
            <label className="field">
              <span className="field__label">모델명 (선택)</span>
              <input className="input" name="modelName" maxLength={100} value={f.modelName} onChange={change} />
            </label>
          </div>
          <label className="field">
            <span className="field__label">관리 번호</span>
            <input className="input" name="serialNumber" maxLength={100} placeholder="예: NB-003" value={f.serialNumber} onChange={change} />
          </label>
        </>
      )}
    </Modal>
  );
}
