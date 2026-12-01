import React from 'react';
import ReactDOM from 'react-dom/client';
import Root from './Root.jsx';
import './index.css';

// Service worker (installable PWA + offline shell). Skipped in dev, inside iframes/sandboxed
// previews, and wherever the browser refuses it.
if (import.meta.env.PROD && 'serviceWorker' in navigator && window.self === window.top && location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
);
