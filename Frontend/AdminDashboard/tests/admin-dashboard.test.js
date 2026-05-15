const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function createStorage() {
  const state = new Map();
  return {
    getItem(key) {
      return state.has(key) ? state.get(key) : null;
    },
    setItem(key, value) {
      state.set(key, String(value));
    },
    removeItem(key) {
      state.delete(key);
    },
    clear() {
      state.clear();
    },
  };
}

function createElement(id = '') {
  return {
    id,
    textContent: '',
    className: '',
    dataset: {},
    disabled: false,
    children: [],
    firstChild: null,
    append(...nodes) {
      nodes.forEach((node) => this.appendChild(node));
    },
    appendChild(node) {
      this.children.push(node);
      this.firstChild = this.children[0] || null;
      return node;
    },
    removeChild(node) {
      this.children = this.children.filter((item) => item !== node);
      this.firstChild = this.children[0] || null;
      return node;
    },
    setAttribute(name, value) {
      this[name] = String(value);
    },
    classList: {
      toggle() {},
    },
    addEventListener() {},
  };
}

function createDocument() {
  const nodes = new Map();
  return {
    hidden: false,
    getElementById(id) {
      if (!nodes.has(id)) nodes.set(id, createElement(id));
      return nodes.get(id);
    },
    createElement,
    querySelectorAll() {
      return [];
    },
    addEventListener() {},
    nodes,
  };
}

function loadScript(relativePath, overrides = {}) {
  const document = overrides.document || createDocument();
  const redirects = [];
  const context = {
    console,
    Date,
    Error,
    Headers,
    JSON,
    Promise,
    TextDecoder,
    URLSearchParams,
    document,
    fetch: overrides.fetch || (() => Promise.reject(new Error('fetch not mocked'))),
    setTimeout: overrides.setTimeout || (() => 1),
    clearTimeout: overrides.clearTimeout || (() => {}),
    setInterval: overrides.setInterval || (() => 1),
    clearInterval: overrides.clearInterval || (() => {}),
    window: {
      localStorage: overrides.localStorage || createStorage(),
      sessionStorage: overrides.sessionStorage || createStorage(),
      location: {
        pathname: '/',
        search: '',
        replace: (url) => redirects.push(url),
      },
      atob: (value) => Buffer.from(value, 'base64').toString('binary'),
      addEventListener() {},
      setTimeout: overrides.setTimeout || (() => 1),
      clearTimeout: overrides.clearTimeout || (() => {}),
      setInterval: overrides.setInterval || (() => 1),
      clearInterval: overrides.clearInterval || (() => {}),
    },
    AbortController,
  };
  context.window.document = document;
  context.window.fetch = context.fetch;

  Object.assign(context.window, overrides.window || {});
  Object.assign(context, overrides.context || {});

  vm.createContext(context);
  const source = fs.readFileSync(path.join(ROOT, relativePath), 'utf8');
  vm.runInContext(source, context, { filename: relativePath });
  return { context, window: context.window, document, redirects };
}

function response(payload, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(payload),
  };
}

test('AdminAuth logs in, stores tokens and attaches bearer authorization', async () => {
  const calls = [];
  const { window } = loadScript('assets/js/auth.js', {
    fetch: async (url, options) => {
      calls.push({ url, options });
      if (url === '/api/admin/auth/login') {
        return response({
          accessToken: 'access-token',
          refreshToken: 'refresh-token',
        });
      }
      return response({ ok: true });
    },
  });

  await window.AdminAuth.login('admin@example.com', 'Secret1!');
  assert.equal(
    JSON.stringify(window.AdminAuth.readSession()),
    JSON.stringify({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
    }),
  );

  await window.AdminAuth.fetchJson('/api/admin/snapshot');

  assert.equal(calls[0].url, '/api/admin/auth/login');
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(calls[1].url, '/api/admin/snapshot');
  assert.equal(calls[1].options.headers.get('Authorization'), 'Bearer access-token');
});

test('AdminAuth clears session and redirects when an admin endpoint returns forbidden', async () => {
  const { window, redirects } = loadScript('assets/js/auth.js', {
    fetch: async () => response({ message: 'Forbidden' }, 403),
  });
  window.localStorage.setItem(
    'cerebro.admin.session',
    JSON.stringify({ accessToken: 'token', refreshToken: 'refresh' }),
  );
  window.location.pathname = '/tabs/datos.html';

  await assert.rejects(() => window.AdminAuth.fetchJson('/api/admin/snapshot'));

  assert.equal(
    JSON.stringify(window.AdminAuth.readSession()),
    JSON.stringify({
      accessToken: '',
      refreshToken: '',
    }),
  );
  assert.equal(redirects[0], '/');
  assert.equal(
    window.sessionStorage.getItem('cerebro.admin.flash'),
    'Tu cuenta no tiene permisos de administrador.',
  );
});

test('AdminAuth normalizes unsafe next paths to the dashboard route', () => {
  const { window } = loadScript('assets/js/auth.js');

  assert.equal(window.AdminAuth.normalizeNextPath('https://evil.test'), '/tabs/datos.html');
  assert.equal(window.AdminAuth.normalizeNextPath('//evil.test'), '/tabs/datos.html');
  assert.equal(window.AdminAuth.normalizeNextPath('/tabs/graficas.html'), '/tabs/graficas.html');
});

test('graficas renders live snapshot metrics, events and sessions', () => {
  const document = createDocument();
  const { context } = loadScript('assets/js/tabs/graficas.js', {
    document,
    window: {
      AdminAuth: {
        requireSession: () => ({ accessToken: 'token' }),
        fetchJson: async () => ({}),
        bindLogoutButtons() {},
        redirectToLogin() {},
      },
    },
  });

  context.renderLiveSnapshot({
    generatedAt: '2026-05-14T10:00:00.000Z',
    onlineUsers: 2,
    activeSessions: 3,
    sessionsByMode: {
      sudoku: 1,
      pvp: 1,
      torneo: 1,
      pvp_lobby: 0,
    },
    sessionsByDifficulty: {
      Experto: 2,
    },
    recentEvents: [
      {
        occurredAt: '2026-05-14T10:00:00.000Z',
        message: 'Alice entro a Sudoku.',
      },
    ],
    currentSessions: [
      {
        userName: 'Alice',
        email: 'alice@example.com',
        mode: 'sudoku',
        difficulty: 'Experto',
        state: 'playing',
        path: '/sudoku',
        lastSeenAt: new Date().toISOString(),
      },
    ],
  });

  assert.equal(document.getElementById('liveMetricUsers').textContent, '2');
  assert.equal(document.getElementById('liveMetricSessions').textContent, '3');
  assert.equal(document.getElementById('liveMetricSudoku').textContent, '1');
  assert.equal(document.getElementById('liveMetricPvp').textContent, '1');
  assert.equal(document.getElementById('liveMetricTorneos').textContent, '1');
  assert.equal(document.getElementById('liveDifficultyChips').children.length, 1);
  assert.equal(document.getElementById('liveEvents').children.length, 1);
  assert.equal(document.getElementById('liveSessionsBody').children.length, 1);
});
