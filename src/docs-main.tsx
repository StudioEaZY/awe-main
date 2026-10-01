import React from 'react';
import ReactDOM from 'react-dom/client';
import DocsViewer from './dev/docs/DocsViewer';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <DocsViewer isStandalone={true} />
  </React.StrictMode>
);
