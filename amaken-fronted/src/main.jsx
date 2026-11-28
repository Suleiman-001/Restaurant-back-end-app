import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { Provider } from 'react-redux';
import { store } from './app/store.js';
import { setSessionExpiredHandler } from './api/client.js';
import { restoreSession, expireSession } from './auth/authSlice.js';
import App from './App.jsx'
import './index.css'

// App startup, outside React: no effects, no cleanup, no StrictMode double-run.
// client.js can't use hooks, but it CAN call into the store directly.
setSessionExpiredHandler(() => store.dispatch(expireSession()));
store.dispatch(restoreSession());

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </Provider>
  </StrictMode>,
);
