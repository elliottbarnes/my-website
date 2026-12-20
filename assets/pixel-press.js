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
    button.addEventListener('click', () => {
      const index = y * 8 + x;
      rows[y] ^= 0x80 >> x;
      paintPixel(index);
      selectPixel(index);
      for (const preset of presets) preset.setAttribute('aria-pressed', 'false');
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

function loadDrawing(preset) {
  rows.set(preset.dataset.bytes.split(' ').map(hex => parseInt(hex, 16)));
  pixels.forEach((_, index) => paintPixel(index));
  for (const option of presets) option.setAttribute('aria-pressed', String(option === preset));
  selectPixel(0);
}

for (const preset of presets) preset.addEventListener('click', () => loadDrawing(preset));
loadDrawing(presets[0]);
display.replaceChildren(grid);
press.querySelector('[data-hint]').textContent = 'Flip a pixel. Each row is one byte.';
press.querySelector('.press-controls').hidden = false;
