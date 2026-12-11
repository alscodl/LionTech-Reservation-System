import { createContext, useCallback, useContext, useState } from 'react';

/*
 * 알림(toast): 화면 오른쪽 아래에 3.5초 동안 메시지를 띄운다
 * 어느 컴포넌트에서든 const toast = useToast(); toast('저장했습니다.') 로 사용
 */
const ToastContext = createContext(() => {});

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);

  const toast = useCallback((message, type = 'ok') => {
    const id = Date.now() + Math.random();
    setItems((prev) => [...prev, { id, message, type }]);
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 3500);
  }, []);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      {/* aria-live: 화면 낭독기가 새 메시지를 읽어 준다 */}
      <div className="toasts" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast${t.type === 'error' ? ' toast--error' : ''}`}>{t.message}</div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
