const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

// Exercise the actual browser request helpers with controlled transport and timers.
function harness(fetch) {
  const source = fs.readFileSync(path.join(__dirname, '../../public/js/main.js'), 'utf8');
  const start = source.indexOf('  async function readFormResponse');
  const end = source.indexOf('  /* Ranked lists:');
  const timers = new Map();
  let next = 0;
  const context = vm.createContext({
    fetch, URL, URLSearchParams, AbortController, Error, TypeError,
    FormData: class { constructor() { return [['status', 'playing'], ['remove', 'yes']]; } },
    window: {
      setTimeout(callback) { timers.set(++next, callback); return next; },
      clearTimeout(id) { timers.delete(id); },
    },
  });
  vm.runInContext(source.slice(start, end) + '\nglobalThis.post = postForm;', context);
  return { post: (extra) => context.post({ action: '/library/1/update' }, extra), timers };
}
const response = (data, options = {}) => ({ ok: true, status: 200, json: async () => data, ...options });

test('background saves preserve fields and apply explicit overrides', async () => {
  let options;
  const h = harness(async (_url, request) => { options = request; return response({ ok: true }); });
  await h.post({ status: 'completed', remove: null });
  assert.equal(options.body.get('status'), 'completed');
  assert.equal(options.body.has('remove'), false);
  assert.equal(options.credentials, 'same-origin');
  assert.equal(h.timers.size, 0);
});

test('background saves surface server validation messages', async () => {
  const h = harness(async () => response({ ok: false, message: 'Choose a rating.' }, { ok: false, status: 400 }));
  await assert.rejects(h.post(), /Choose a rating/);
  assert.equal(h.timers.size, 0);
});

for (const options of [{ status: 401 }, { redirected: true, url: 'https://example.test/login' }]) {
  test(`expired sessions explain sign-in (${JSON.stringify(options)})`, async () => {
    const h = harness(async () => response(null, options));
    await assert.rejects(h.post(), /session has expired/);
    assert.equal(h.timers.size, 0);
  });
}

test('network failure explains uncertain save without retrying the mutation', async () => {
  let calls = 0;
  const h = harness(async () => { calls++; throw new TypeError('Failed to fetch'); });
  await assert.rejects(h.post(), /Connection lost.*whether your change was saved/);
  assert.equal(calls, 1);
  assert.equal(h.timers.size, 0);
});

test('malformed responses show a useful fallback', async () => {
  const h = harness(async () => response(null, { json: async () => { throw new SyntaxError('Bad JSON'); } }));
  await assert.rejects(h.post(), /Something went wrong/);
  assert.equal(h.timers.size, 0);
});

for (const stage of ['headers', 'body']) {
  test(`timeout releases pending actions while awaiting ${stage}`, async () => {
    const h = harness(async (_url, { signal }) => {
      const pending = () => new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
      return stage === 'headers' ? pending() : response(null, { json: pending });
    });
    const save = h.post();
    await new Promise((resolve) => setImmediate(resolve));
    [...h.timers.values()][0]();
    await assert.rejects(save, /timed out.*whether your change was saved/);
    assert.equal(h.timers.size, 0);
  });
}

function paletteHarness() {
  const source = fs.readFileSync(path.join(__dirname, '../../public/js/main.js'), 'utf8');
  const makeNode = (_tag, _className, text) => ({
    textContent: text, children: [], events: {}, attrs: {}, value: '',
    addEventListener(name, fn) { this.events[name] = fn; },
    setAttribute(name, value) { this.attrs[name] = value; },
    removeAttribute(name) { delete this.attrs[name]; },
    replaceChildren(...children) { this.children = children; },
    append(...children) { this.children.push(...children); },
    prepend(child) { this.children.unshift(child); },
    showModal() { this.open = true; }, focus() {},
  });
  const palette = makeNode();
  const input = makeNode();
  const results = makeNode();
  const nodes = { '[data-palette]': palette, '[data-palette-input]': input, '[data-palette-results]': results };
  const timers = new Map();
  const requests = [];
  let next = 0;
  const context = vm.createContext({
    $: (key) => nodes[key], $$: () => [], element: makeNode, AbortController,
    document: { addEventListener() {} },
    window: {
      setTimeout(callback, delay) { timers.set(++next, { callback, delay }); return next; },
      clearTimeout(id) { timers.delete(id); },
    },
    fetch: (_url, options) => new Promise((resolve, reject) => requests.push({ resolve, reject, signal: options.signal })),
  });
  vm.runInContext(source.slice(source.indexOf('  function setUpPalette()'), source.indexOf('  /* Rails:')), context);
  return {
    palette, results, requests,
    type(query) { input.value = query; input.events.input(); },
    search() {
      const [id, timer] = [...timers].find(([, timer]) => timer.delay === 150);
      timers.delete(id);
      return timer.callback();
    },
  };
}

test('typing invalidates old search results before the next debounce fires', async () => {
  const h = paletteHarness();
  h.type('old'); const old = h.search();
  h.type('new');
  assert.equal(h.requests[0].signal.aborted, true);
  h.requests[0].resolve(response({ results: [] })); await old;
  assert.equal(h.results.children.length, 0);
  const current = h.search();
  h.requests[1].resolve(response({ results: [] })); await current;
  assert.match(h.results.children[0].textContent, /new/);
  assert.equal(h.results.attrs['aria-busy'], undefined);
});

test('closing search invalidates outstanding results', async () => {
  const h = paletteHarness();
  h.type('game'); const pending = h.search();
  h.palette.events.close();
  assert.equal(h.requests[0].signal.aborted, true);
  h.requests[0].resolve(response({ results: [] })); await pending;
  assert.equal(h.results.children.length, 0);
});

test('failed search is distinguished from a genuine empty result', async () => {
  const h = paletteHarness();
  h.type('game'); const pending = h.search();
  h.requests[0].reject(new TypeError('Offline')); await pending;
  assert.match(h.results.children[0].textContent, /Search is unavailable/);
  assert.equal(h.results.attrs['aria-busy'], undefined);
});
