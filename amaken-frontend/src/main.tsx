import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { Provider } from 'react-redux';
import { store } from './app/store';
import { setSessionExpiredHandler } from './api/client';
import { restoreSession, expireSession } from './auth/authSlice';
import App from './App';
import './index.css';

// App startup, outside React: no effects, no cleanup, no StrictMode double-run.
setSessionExpiredHandler(() => store.dispatch(expireSession()));
store.dispatch(restoreSession());

// getElementById returns HTMLElement | null. A clear error beats the `!` shortcut,
// which would just crash later with a less helpful message.
const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('index.html is missing <div id="root">');

createRoot(rootElement).render(
  <StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </Provider>
  </StrictMode>,
);