import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import { AuthProvider } from './context/AuthContext.jsx';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </React.StrictMode>
);

// Smoothly transition out the launch splash screen once React has mounted
if (typeof window !== 'undefined' && typeof window.__ocDismissSplash === 'function') {
  window.requestAnimationFrame(() => {
    window.__ocDismissSplash(false);
  });
}

// Register Service Worker for Android, iOS, and Desktop PWA installability
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((err) => {
      console.warn('[PWA] Service worker registration failed:', err);
    });
  });
}
