import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { applyUiMode, loadUiMode } from './utils/uiMode';

// Before the first paint, so the wrong colours never flash
applyUiMode(loadUiMode());

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

