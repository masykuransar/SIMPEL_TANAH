import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

// Daftarkan service worker hanya pada build produksi agar mode pengembangan tidak memakai cache lama.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Offline shell opsional: abaikan bila pendaftaran gagal.
    });
  });
}
