import React from 'react';
import ReactDOM from 'react-dom/client';
import { Toaster } from 'react-hot-toast';
import App from './App.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
    <Toaster
      position="top-right"
      toastOptions={{
        style: {
          background: '#121624',
          color: '#f3f4f8',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          fontSize: '0.875rem',
        },
        success: {
          iconTheme: { primary: '#10b981', secondary: '#121624' },
        },
        error: {
          iconTheme: { primary: '#f43f5e', secondary: '#121624' },
        },
      }}
    />
  </React.StrictMode>
);
