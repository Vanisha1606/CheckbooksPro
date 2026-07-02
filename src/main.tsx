import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { initializeDataLayer } from './data';
import { initializeEdgeToEdgeStatusBar } from './hooks/useStatusBar';

// Initialize app
async function initApp() {
  try {
    // Force Western (0-9) numerals even when device language is Hindi/regional
    document.documentElement.lang = "en-US";
    document.documentElement.setAttribute("xml:lang", "en-US");

    // Configure edge-to-edge status bar on startup
    await initializeEdgeToEdgeStatusBar();

    // Initialize the data layer (localStorage)
    await initializeDataLayer();
    if (import.meta.env.DEV) console.log('[App] Data layer initialized');
  } catch (error) {
    console.error('[App] Failed to initialize data layer:', error);
  }

  // Render the app
  const container = document.getElementById('root');
  const root = createRoot(container!);
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}

initApp();