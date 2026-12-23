// One byte is one row. Its high bit is the leftmost pixel.
const press = document.querySelector('.cover');
const presets = [...press.querySelectorAll('[data-bytes]')];
const display = press.querySelector('.pixel-display');
const grid = document.createElement('div');
grid.className = 'pixel-grid';
grid.setAttribute('role', 'grid');
grid.setAttribute('aria-label', 'Pixel drawing. Use arrow keys to move and Space to flip a pixel.');
const rows = new Uint8Array(8);
const pixels = [];
let current = 0;
let generation = 0;
const binary = press.querySelector('[data-binary]');
const byteKey = document.createElement('button');
byteKey.type = 'button';
byteKey.className = 'life-key';
byteKey.title = 'Conway’s Life';
byteKey.setAttribute('aria-controls', 'life-panel');
byteKey.setAttribute('aria-expanded', 'false');
binary.replaceWith(byteKey);
byteKey.append(binary);

function showByte(index) {
  const row = Math.floor(index / 8);
  press.querySelector('[data-row]').textContent = 'Row ' + (row + 1);
  binary.textContent = rows[row].toString(2).padStart(8, '0');
  byteKey.setAttribute('aria-label', binary.textContent + ' · Conway’s Life');
  press.querySelector('[data-hex]').textContent = '0x' + rows[row].toString(16).toUpperCase().padStart(2, '0');
}

function selectPixel(index) {
  pixels[current].tabIndex = -1;
  current = index;
  pixels[current].tabIndex = 0;
  showByte(current);
}

function paintPixel(index) {
  const byte = rows[Math.floor(index / 8)];
  const on = Boolean(byte & (0x80 >> (index % 8)));
  pixels[index].setAttribute('aria-pressed', String(on));
}

for (let y = 0; y < 8; y++) {
  const row = document.createElement('div');
  row.setAttribute('role', 'row');
  for (let x = 0; x < 8; x++) {
    const cell = document.createElement('div');
    cell.setAttribute('role', 'gridcell');
    const button = document.createElement('button');
    button.type = 'button';
    button.tabIndex = -1;
    button.setAttribute('aria-label', 'Row ' + (y + 1) + ', column ' + (x + 1));
    button.addEventListener('focus', () => selectPixel(y * 8 + x));
    button.addEventListener('click', event => {
      // Pointer gestures already draw on contact. Keep keyboard and AT activation.
      if (event.detail !== 0 || stroke) return;
      remember();
      rows[y] ^= 0x80 >> x;
      render(y * 8 + x);
    });
    cell.append(button);
    row.append(cell);
    pixels.push(button);
  }
  grid.append(row);
}

grid.addEventListener('keydown', event => {
  const column = current % 8;
  const start = current - column;
  const destinations = {
    ArrowRight: start + Math.min(column + 1, 7),
    ArrowLeft: start + Math.max(column - 1, 0),
    ArrowDown: Math.min(current + 8, 56 + column),
    ArrowUp: Math.max(current - 8, column),
    Home: event.ctrlKey ? 0 : start,
    End: event.ctrlKey ? 63 : start + 7,
  };
  if (!Object.hasOwn(destinations, event.key)) return;
  event.preventDefault();
  pixels[destinations[event.key]].focus();
});

const undo = press.querySelector('[data-undo]');
const clear = press.querySelector('[data-clear]');
const historyStack = [];
const drawings = presets.map(preset => preset.dataset.bytes.split(' ').map(hex => parseInt(hex, 16)));
let stroke;

function remember() {
  historyStack.push({ bytes: rows.slice(), index: current, generation });
  if (historyStack.length > 64) historyStack.shift();
}

// A ticket is exactly eight row bytes. The URL fragment stays client-side.
const studioShortcut = document.querySelector('[data-studio]');
const boarding = document.querySelector('[data-boarding]');
const arcadeLink = document.querySelector('.ticket-arcade');
const stamp = document.getElementById('ticket-print');
const ink = stamp.getContext('2d');
function printTicket() {
  boarding.hash = 'print-' + Array.from(rows, b => b.toString(16).padStart(2, '0')).join('');
  arcadeLink.hidden = false;
  arcadeLink.hash = boarding.hash.replace('#print-', '#arcade-');
  if (historyStack.length || studioShortcut.hash) studioShortcut.hash = boarding.hash;
  if (!ink) return;
  stamp.previousElementSibling.hidden = true;
  stamp.hidden = false;
  ink.clearRect(0, 0, 8, 8);
  ink.fillStyle = '#251539';
  rows.forEach((byte, y) => {
    for (let x = 0; x < 8; x++) if (byte & (128 >> x)) ink.fillRect(x, y, 1, 1);
  });
}

function render(index, turn = 0) {
  printTicket();
  generation = turn;
  counter.textContent = 'Generation ' + generation;
  pixels.forEach((_, i) => paintPixel(i));
  presets.forEach((preset, i) => {
    preset.setAttribute('aria-pressed', String(rows.every((byte, y) => byte === drawings[i][y])));
  });
  selectPixel(index);
  undo.disabled = !historyStack.length;
  clear.disabled = !rows.some(Boolean);
}

function replaceDrawing(bytes, turn = 0) {
  if (stroke || rows.every((byte, y) => byte === bytes[y])) return;
  remember();
  rows.set(bytes);
  render(0, turn);
}

function undoDrawing() {
  if (stroke || !historyStack.length) return;
  const previous = historyStack.pop();
  rows.set(previous.bytes);
  render(previous.index, previous.generation);
}

function draw(x, y) {
  const mask = 0x80 >> x;
  if (stroke.ink) rows[y] |= mask;
  else rows[y] &= ~mask;
  paintPixel(y * 8 + x);
}

grid.addEventListener('pointerdown', event => {
  const index = pixels.indexOf(event.target);
  if (stroke || event.button !== 0 || !event.isPrimary || index < 0) return;
  grid.setPointerCapture(event.pointerId);
  remember();
  const x = index % 8;
  const y = Math.floor(index / 8);
  stroke = { id: event.pointerId, x, y, ink: !(rows[y] & (0x80 >> x)) };
  draw(x, y);
  render(index);
});

grid.addEventListener('pointermove', event => {
  if (event.pointerId !== stroke?.id) return;
  const rect = grid.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left) * 8 / rect.width);
  const y = Math.floor((event.clientY - rect.top) * 8 / rect.height);
  if (x < 0 || y < 0 || x > 7 || y > 7) return;
  // Fill gaps between pointer samples, always using the first pixel's ink.
  const dx = x - stroke.x;
  const dy = y - stroke.y;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  if (!steps) return;
  for (let i = 1; i <= steps; i++) {
    draw(stroke.x + Math.round(dx * i / steps), stroke.y + Math.round(dy * i / steps));
  }
  stroke.x = x;
  stroke.y = y;
  selectPixel(y * 8 + x);
});

function finishStroke(event) {
  if (event.pointerId !== stroke?.id) return;
  stroke = undefined;
  if (event.type === 'pointercancel') undoDrawing();
  else render(current);
  if (grid.contains(document.activeElement)) pixels[current].focus({ preventScroll: true });
}

for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  grid.addEventListener(type, finishStroke);
}
undo.addEventListener('click', undoDrawing);
clear.addEventListener('click', () => replaceDrawing(new Uint8Array(8)));
presets.forEach((preset, i) => preset.addEventListener('click', () => replaceDrawing(drawings[i])));
// The binary byte reveals a hand-stepped, wrapping Game of Life.
const life = document.createElement('div');
life.id = 'life-panel';
life.hidden = true;
life.setAttribute('role', 'group');
life.setAttribute('aria-label', 'Conway’s Life');
const counter = document.createElement('span');
counter.setAttribute('role', 'status');
const rules = document.createElement('p');
rules.textContent = 'In Conway’s Life, three neighbours light a cell. Two or three keep it lit. Edges wrap.';
const glider = document.createElement('button');
const step = document.createElement('button');
glider.type = step.type = 'button';
glider.textContent = 'Glider';
step.textContent = 'Step';
life.append(counter, glider, step, rules);
press.querySelector('.press-screen').append(life);
byteKey.addEventListener('click', () => {
  life.hidden = !life.hidden;
  byteKey.setAttribute('aria-expanded', String(!life.hidden));
});
glider.addEventListener('click', () => replaceDrawing([0, 32, 16, 112, 0, 0, 0, 0]));
step.addEventListener('click', () => {
  if (stroke) return;
  const next = new Uint8Array(8);
  const alive = (x, y) => (rows[(y + 8) % 8] >> (7 - (x + 8) % 8)) & 1;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      let count = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx || dy) count += alive(x + dx, y + dy);
        }
      }
      if (count === 3 || (count === 2 && alive(x, y))) next[y] |= 0x80 >> x;
    }
  }
  if (next.every((byte, y) => byte === rows[y])) {
    counter.textContent = rows.some(Boolean) ? 'Still life' : 'Try a glider';
  } else replaceDrawing(next, generation + 1);
});

rows.set(drawings[0]);
render(0);
display.replaceChildren(grid);
press.querySelector('[data-hint]').textContent = 'Drag to draw or erase. One row is one byte.';
press.querySelector('.press-controls').hidden = false;
press.querySelector('.press-tools').hidden = false;
