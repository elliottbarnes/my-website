import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../assets/optional-games.js', import.meta.url), 'utf8');
function harness() {
  let focus; const pending = [], nodes = new Map();
  class Element {
    constructor(tag = '') { this.tag = tag; this.listeners = {}; this.dataset = {}; this.children = []; this.open = false; this.isConnected = true; }
    addEventListener(name, fn) { (this.listeners[name] ||= []).push(fn); }
    fire(name, data = {}) { this.listeners[name]?.forEach(fn => fn({ preventDefault() {}, stopPropagation() {}, ...data })); }
    setAttribute() {} append(child) { this.children.push(child); if (child.tag === 'script' || child.tag === 'link') pending.push(child); if (child.id) nodes.set(child.id, child); }
    querySelector(selector) { if (!this[selector]) this[selector] = new Element(); return this[selector]; }
    closest() { return null; } showModal() { this.open = true; } close() { this.open = false; this.fire('close'); }
    remove() { this.removed = true; } focus() { focus = this; }
  }
  const footer = new Element(), root = new Element(), arcade = new Element('dialog');
  nodes.set('arcade-dialog', arcade);
  const document = { documentElement: root, activeElement: footer, body: new Element(), head: new Element(), createElement: tag => new Element(tag), getElementById: id => nodes.get(id), querySelector: () => footer, querySelectorAll: () => [] };
  const window = new Element(); window.dispatchEvent = () => {};
  vm.runInNewContext(source, { document, window, CustomEvent: class {}, console });
  const loading = nodes.get('game-loading-dialog');
  return { window, document, root, pending, loading, footer, arcade, focus: () => focus };
}
async function load(h, index, expected) {
  // Let cached dependencies settle before inspecting the next request.
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.pending.length, index + 1, 'dependencies must load in sequence');
  const request = h.pending[index];
  assert.equal(request.href || request.src, expected);
  request.onload();
  await new Promise(resolve => setImmediate(resolve));
}
function observe(h) {
  const calls = [];
  h.window.PortfolioArcade = { open(mode, trigger) { calls.push({ mode, trigger }); h.arcade.showModal(); } };
  return calls;
}

test('the shelf makes no initial requests and opens without fetching a cartridge', async () => {
  const h = harness();
  assert.equal(h.pending.length, 0);
  const opening = h.window.PortfolioGames.open('choose', h.footer);
  await load(h, 0, '/assets/arcade.css');
  const calls = observe(h);
  await load(h, 1, '/assets/hidden-games.js');
  assert.equal(await opening, true);
  assert.equal(h.pending.length, 2);
  assert.deepEqual(calls, [{ mode: 'choose', trigger: h.footer }]);
  assert.equal(h.loading.open, false);
});

test('a direct launch loads the shared shell first and caches only games that were opened', async () => {
  const h = harness();
  let opening = h.window.PortfolioGames.open('wake', h.footer);
  await load(h, 0, '/assets/arcade.css');
  const calls = observe(h);
  await load(h, 1, '/assets/hidden-games.js');
  assert.equal(calls.length, 0);
  for (const [i, mode] of ['wake', 'puffin', 'orbit', 'sonar'].entries()) {
    if (i) opening = h.window.PortfolioGames.open(mode, h.footer);
    await load(h, i + 2, '/assets/' + mode + '.js');
    assert.equal(await opening, true);
    assert.equal(await h.window.PortfolioGames.open(mode, h.footer), true);
    assert.equal(h.pending.length, i + 3);
    assert.deepEqual(calls.splice(0), [{ mode, trigger: h.footer }, { mode, trigger: h.footer }]);
    assert.equal(h.loading.open, false);
  }
});

test('switches close the current game immediately and cancellation stops the remaining dependency chain', async () => {
  const h = harness();
  h.arcade.showModal();
  const opening = h.window.PortfolioGames.open('orbit', h.footer);
  assert.equal(h.arcade.open, false); assert.equal(h.loading.open, true);
  await load(h, 0, '/assets/arcade.css');
  h.loading.fire('cancel'); assert.equal(h.loading.open, false); assert.equal(h.focus(), h.footer);
  await load(h, 1, '/assets/hidden-games.js');
  assert.equal(await opening, false); assert.equal(h.pending.length, 2);
});

test('a failed stylesheet can be retried without fetching scripts early', async () => {
  const h = harness(), first = h.window.PortfolioGames.open('sonar');
  h.pending[0].onerror();
  await assert.rejects(first, /styles could not load/);
  assert.equal(h.pending[0].removed, true); assert.equal(h.pending.length, 1);
  const second = h.window.PortfolioGames.open('sonar');
  await load(h, 1, '/assets/arcade.css');
  observe(h);
  await load(h, 2, '/assets/hidden-games.js');
  await load(h, 3, '/assets/sonar.js');
  assert.equal(await second, true);
});

test('a failed cartridge can be retried without fetching the shell again', async () => {
  const h = harness(), first = h.window.PortfolioGames.open('puffin');
  await load(h, 0, '/assets/arcade.css');
  const calls = observe(h);
  await load(h, 1, '/assets/hidden-games.js');
  h.pending[2].onerror();
  await assert.rejects(first, /could not load/);
  assert.equal(calls.length, 0);
  assert.equal(h.loading.querySelector('[data-game-retry]').hidden, false);
  assert.equal(h.pending[2].removed, true);
  const second = h.window.PortfolioGames.open('puffin');
  await load(h, 3, '/assets/puffin.js');
  assert.equal(await second, true);
  assert.deepEqual(calls, [{ mode: 'puffin', trigger: h.footer }]);
});

test('cancelling while the stylesheet loads prevents the shell from starting', async () => {
  const h = harness(), opening = h.window.PortfolioGames.open('wake');
  h.loading.fire('cancel');
  await load(h, 0, '/assets/arcade.css');
  assert.equal(await opening, false);
  assert.equal(h.pending.length, 1);
  assert.equal(h.focus(), h.footer);
});

test('unknown or retired cartridge IDs cannot load a script directly', async () => {
  const h = harness();
  for (const id of ['blocks', 'breaker', 'goku', 'piccolo', 'ki', 'radar', 'platformer']) {
    await assert.rejects(h.window.PortfolioGames.open(id), /Unknown arcade cartridge/);
  }
  assert.equal(h.pending.length, 0);
});

test('the newer request wins a shared in-flight load and skips the superseded cartridge', async () => {
  const h = harness();
  const first = h.window.PortfolioGames.open('wake'), second = h.window.PortfolioGames.open('orbit');
  await load(h, 0, '/assets/arcade.css');
  const calls = observe(h);
  await load(h, 1, '/assets/hidden-games.js');
  await load(h, 2, '/assets/orbit.js');
  assert.equal(await first, false); assert.equal(await second, true);
  assert.deepEqual(calls, [{ mode: 'orbit', trigger: h.footer }]);
});

test('leaving Studio cancels pending games or closes the open arcade and resumes the page', async () => {
  const h = harness();
  const first = h.window.PortfolioGames.open('sonar');
  await load(h, 0, '/assets/arcade.css');
  const calls = observe(h);
  await load(h, 1, '/assets/hidden-games.js');
  h.window.fire('portfolio:view');
  await load(h, 2, '/assets/sonar.js');
  assert.equal(await first, false);
  assert.equal(calls.length, 0);
  assert.equal(h.root.dataset.training, undefined);
  assert.equal(await h.window.PortfolioGames.open('choose'), true);
  assert.equal(h.arcade.open, true);
  assert.equal(h.root.dataset.training, 'open');
  h.window.fire('portfolio:view');
  assert.equal(h.arcade.open, false);
  assert.equal(h.root.dataset.training, undefined);
  assert.equal(h.focus(), h.footer);
});
