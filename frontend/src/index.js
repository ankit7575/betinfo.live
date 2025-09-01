// src/index.js
import 'core-js/stable';
import 'regenerator-runtime/runtime';

import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import store from './store/store';
import { Provider } from 'react-redux';

import axios from 'axios';
import { Buffer } from 'buffer';
import process from 'process/browser';

// Make Buffer & process available globally (required by some libs)
window.Buffer = Buffer;
window.process = process;

// 1) Point Axios at your API base URL
//    (ensure REACT_APP_API_URL is set in .env, e.g. http://192.168.29.242:4000/api/v1)
axios.defaults.baseURL = process.env.REACT_APP_API_URL;

// 2) Always send cookies on cross-site requests
axios.defaults.withCredentials = true;

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element not found!');
}

const root = ReactDOM.createRoot(rootElement);

root.render(
  <React.StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </React.StrictMode>
);
