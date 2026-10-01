import React from 'react';
import { createRoot } from 'react-dom/client';
import { registerDemoPanels } from './panels/index.js';
import WorkspaceDemo from './demos/WorkspaceDemo.jsx';
import './styles.css';

registerDemoPanels();

try {
  const t = localStorage.getItem('awe.theme');
  if (t) document.documentElement.setAttribute('data-theme', t);
} catch (e) { /* storage may be unavailable; the media query still applies */ }

createRoot(document.getElementById('root')).render(<WorkspaceDemo />);
