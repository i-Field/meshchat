import {registerSW} from 'virtual:pwa-register';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {installGlobalButtonHaptics} from './utils/haptics';

if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  window.location.protocol !== 'file:' &&
  window.location.hostname !== 'appassets.androidplatform.net'
) {
  registerSW({immediate: true});
}

installGlobalButtonHaptics();

createRoot(document.getElementById('root')!).render(<App />);
