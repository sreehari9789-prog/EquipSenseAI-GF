import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AppRoutes } from './routes.js';

export const App: React.FC = () => (
  <MotionConfig reducedMotion="user">
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  </MotionConfig>
);
