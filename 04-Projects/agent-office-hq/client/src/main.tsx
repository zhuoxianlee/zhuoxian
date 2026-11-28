import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// dev-only handle for debugging / scripted screenshots: window.__office.getState()
if (import.meta.env.DEV) {
  void import('./store/useOffice').then(({ useOffice }) => {
    (window as unknown as { __office: typeof useOffice }).__office = useOffice;
  });
}
