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

function showByte(index) {
  const row = Math.floor(index / 8);
  press.querySelector('[data-row]').textContent = 'Row ' + (row + 1);
  press.querySelector('[data-binary]').textContent = rows[row].toString(2).padStart(8, '0');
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
  historyStack.push({ bytes: rows.slice(), index: current });
  if (historyStack.length > 64) historyStack.shift();
}

function render(index) {
  pixels.forEach((_, i) => paintPixel(i));
  presets.forEach((preset, i) => {
    preset.setAttribute('aria-pressed', String(rows.every((byte, y) => byte === drawings[i][y])));
  });
  selectPixel(index);
  undo.disabled = !historyStack.length;
  clear.disabled = !rows.some(Boolean);
}

function replaceDrawing(bytes) {
  if (stroke || rows.every((byte, y) => byte === bytes[y])) return;
  remember();
  rows.set(bytes);
  render(0);
}

function undoDrawing() {
  if (stroke || !historyStack.length) return;
  const { bytes, index } = historyStack.pop();
  rows.set(bytes);
  render(index);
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
rows.set(drawings[0]);
render(0);
display.replaceChildren(grid);
press.querySelector('[data-hint]').textContent = 'Drag to draw or erase. One row is one byte.';
press.querySelector('.press-controls').hidden = false;
press.querySelector('.press-tools').hidden = false;
