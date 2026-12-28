import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import '@fontsource/nunito/latin-900.css';
import '@fontsource/fredoka/latin-400.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-700.css';
import './index.css';
import { ErrorBoundary } from './components/ErrorBoundary';
import { applyUiMode, loadUiMode } from './utils/uiMode';

// Before the first paint, so the wrong colours never flash
applyUiMode(loadUiMode());

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);

