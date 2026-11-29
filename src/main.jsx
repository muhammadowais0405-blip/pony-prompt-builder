import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
if (import.meta.env.DEV) {
  ['dragstart', 'dragenter', 'dragover', 'drop', 'dragend'].forEach((t) =>
    window.addEventListener(t, (e) => {
      if (t === 'dragover' && Math.random() > 0.05) return; // throttle the spam
      console.log(
        t,
        '| accepted:', e.defaultPrevented,
        '| effect:', e.dataTransfer?.dropEffect,
        '| allowed:', e.dataTransfer?.effectAllowed,
        '| types:', Array.from(e.dataTransfer?.types || []).join(','),
        '| target:', String(e.target?.className || e.target?.tagName).slice(0, 40)
      );
    })
  );
}