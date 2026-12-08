import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-600.css';
import '@fontsource/cormorant-garamond/latin-500-italic.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import App from './App';
import { AppProviders } from './lib/store';
import { startPhotoQueue } from './lib/photoQueue';
import { registerSW } from 'virtual:pwa-register';

// Fila de envio das fotos: recomeça sozinha quando o app volta a ficar visível.
startPhotoQueue();

// Service worker: o app abre sem internet e se atualiza sozinho quando há versão nova.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  registerSW({ immediate: true });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders>
      <HashRouter>
        <App />
      </HashRouter>
    </AppProviders>
  </StrictMode>,
);
