import { useEffect, useRef, useState } from 'react';

/*
 * 팝업 공통 틀 (<dialog> 사용: Esc로 닫기·포커스 가두기를 브라우저가 처리)
 *  - onSubmit이 끝날 때까지 버튼을 잠그고, 실패하면 팝업 안에 서버 메시지를 보여 준다
 *  - 성공하면 onClose를 불러 부모가 팝업을 없앤다
 *  - 부모는 {열려 있을 때만} <Modal>을 렌더링한다 → 열기/닫기 = 렌더링 여부
 */
export default function Modal({
  title, subtitle, submitLabel, submitClass = 'btn--primary', onSubmit, onClose, children,
}) {
  const ref = useRef(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // 처음 그려질 때 팝업 열기 + 첫 입력칸에 커서 (개발 모드 StrictMode의 두 번 실행에 대비해 open 확인)
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    const first = dialog.querySelector('input:not([disabled]), select:not([disabled]), textarea')
      ?? dialog.querySelector('button[type="submit"]');
    first?.focus();
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await onSubmit();
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    // onClose: Esc 키나 dialog.close()로 닫혔을 때 부모에게 알림
    <dialog ref={ref} className="modal" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="modal__head">
          <h2 className="modal__title">{title}</h2>
          {subtitle && <p className="modal__sub">{subtitle}</p>}
        </div>
        <div className="modal__body">
          {children}
          {error && <p className="alert" role="alert">{error}</p>}
        </div>
        <div className="modal__foot">
          <button type="button" className="btn btn--ghost" onClick={() => ref.current.close()}>닫기</button>
          <button type="submit" className={`btn ${submitClass}`} disabled={busy}>{submitLabel}</button>
        </div>
      </form>
    </dialog>
  );
}

// "정말 하시겠어요?" 확인 팝업
export function ConfirmModal({ title, message, confirmLabel, danger = false, onConfirm, onClose }) {
  return (
    <Modal
      title={title}
      submitLabel={confirmLabel}
      submitClass={danger ? 'btn--danger' : 'btn--primary'}
      onSubmit={onConfirm}
      onClose={onClose}
    >
      <p>{message}</p>
    </Modal>
  );
}
