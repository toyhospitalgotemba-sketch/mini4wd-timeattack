import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AppProvider } from './store.jsx';
import App from './App.jsx';
import './styles.css';

class ErrorBoundary extends React.Component { constructor(props){super(props); this.state={error:null};} static getDerivedStateFromError(error){return {error};} render(){ if(this.state.error) return <div style={{padding:24,fontSize:18,whiteSpace:'pre-wrap'}}>エラー: {String(this.state.error?.stack||this.state.error)}</div>; return this.props.children; } }
createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AppProvider>
        <ErrorBoundary><App /></ErrorBoundary>
      </AppProvider>
    </BrowserRouter>
  </React.StrictMode>
);

// ホーム画面へインストールできるよう service worker を登録（本番のみ）
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then((reg) => reg.update()).catch(() => {});
  });
}
