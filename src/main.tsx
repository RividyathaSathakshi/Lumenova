import React, { type ReactNode } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { MotionConfig, useReducedMotion } from 'motion/react';
import App from './App';
import './index.css';

/** Honour prefers-reduced-motion: skip every Motion animation, fades included. */
function Motion({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <MotionConfig reducedMotion="user" skipAnimations={!!reduce}>
      {children}
    </MotionConfig>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <Motion>
        <App />
      </Motion>
    </BrowserRouter>
  </React.StrictMode>,
);
