import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './auth/AuthContext.jsx';
import { ToastProvider } from './components/Toast.jsx';
import './styles/app.css';

/*
 * 앱 시작점
 *  BrowserRouter : 주소(/resources, /my …)에 따라 화면을 바꾼다 (새로고침 없이)
 *  ToastProvider : 어디서든 toast('메시지')로 알림을 띄울 수 있게
 *  AuthProvider  : 로그인 정보(토큰·역할)를 모든 화면이 함께 쓰게
 */
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
