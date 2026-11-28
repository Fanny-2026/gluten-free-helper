import { createRoot } from 'react-dom/client';
import { BrowserKeyValueStore } from './storage/keyValueStore';
import { App } from './ui/App';
import './styles/app.css';

// Resolve the browser property lazily so denied storage access reaches the app's recovery UI.
const store = new BrowserKeyValueStore({
  get length() { return localStorage.length; },
  key: (index) => localStorage.key(index),
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: (key) => localStorage.removeItem(key),
  clear: () => localStorage.clear()
});
const root = document.getElementById('root');
if (root) createRoot(root).render(<App store={store} />);
