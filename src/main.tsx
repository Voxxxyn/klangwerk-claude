import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-700.css';
import '@fontsource/nunito/latin-500.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import '@fontsource/noto-music/400.css';
import './styles/base.css';
import './styles/world.css';
import './styles/instruments.css';
import './styles/learn.css';
import './styles/studio.css';
import './styles/stage.css';
import './styles/parents.css';
import { App } from './app/App';
import { installUnlock } from './audio/engine';
import { registerSW } from './pwa/offline';

installUnlock();
void registerSW();
// Doppeltipp-Zoom und Pinch auf iPadOS verhindern, während gespielt wird
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
