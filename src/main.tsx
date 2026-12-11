import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { seedIfEmpty } from './utils/seedTemplates';
import './index.css';

registerSW({ immediate: true });
// Ask the browser not to evict the vault when disk space runs low
navigator.storage?.persist?.();
seedIfEmpty().catch((e) => console.error('Starter templates could not be created', e));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
