import './render/air.js';
import React from 'react';
import ReactDOM from 'react-dom/client';
import gsap from 'gsap';
import App from './App.jsx';
import './fonts.css';
import './index.css';

// Keep tweens time-accurate on slow devices instead of stretching them after long frames.
gsap.ticker.lagSmoothing(0);

// index.html shows a static loading screen with the same layout as the title screen; React replaces it.
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
