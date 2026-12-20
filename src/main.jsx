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

// Single-Version Enforcement: clear any legacy CacheStorage copies and keep one live SW
if (typeof window !== 'undefined' && 'caches' in window) {
  window.caches.keys().then((keys) => {
    keys.forEach((key) => window.caches.delete(key));
  }).catch(() => {});
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((reg) => reg.update().catch(() => {}))
      .catch((err) => {
        console.warn('[PWA] Service worker registration failed:', err);
      });
  });
}
