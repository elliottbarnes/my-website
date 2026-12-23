// Three small, self-contained prints for the homepage. No third-party images.
const daylight = `
  <rect width="560" height="210" fill="var(--sky)"/>
  <circle cx="358" cy="115" r="82" fill="var(--sun)"/>
  <path fill="var(--sky)" d="M250 86h220v2H250zm0 13h220v3H250zm0 13h220v4H250zm0 13h220v6H250z"/>
  <path d="M0 118q65-31 104-18t42-4l36 7 39-18 25 3 50 23 64 23 54-26 55-15 21 7 44-19 26-2v83H0" fill="var(--far)"/>
  <path fill="var(--water)" d="M0 134h560v76H0z"/>
  <path fill="none" stroke="var(--sun)" stroke-width="3" d="M285 136h139m-123 6h95m12 0h7m-92 6h83m-109 0h17m-12 7h71m6 0h16m-75 7h89m-108 7h80m10 0h8m-77 9h50m-72 8h40m8 0h29m-53 10h40"/>
  <path fill="var(--deep)" d="M0 114l34-6 37 8 53-23 32 5 36 26 9 14 18 5 18 15 43 10-30 4-55 1-44 12-106 14L0 210zm560 14-28-1-35 17-32 6-14 8 109 7z"/>
  <path fill="var(--shadow)" d="M0 150l85-20-28 19 90-33-30 25 44-6-64 20-87 19-10-1zm0 60 40-25 42 4 26-13 14 4 62-16 29 19 28 2 48 25zm560-41-39-5-44 15 20 6-69 11-39 14h171z"/>
  <g transform="translate(99 16)">
    <path fill="var(--shadow)" d="m15 19 15-9 15 9v3H15zm3 3h24v14H18zm-3 12h30v5H15zM0 76h48v7H0z"/>
    <path fill="#fff2ca" d="M21 39h18l7 47H14z"/><path fill="#ff6247" d="M18 54h24l3 17H16z"/>
    <path fill="#fdd379" d="M22 22h6v10h-6zm10 0h6v10h-6z"/>
    <path fill="var(--shadow)" d="M29 3h2v9h-2zM27 76h6v10h-6zM28 44h4v6h-4z"/>
    <path fill="#fff2ca" d="M-13 73h24v16h-24z"/><path fill="#e44934" d="m-18 73 7-9H6l10 9z"/>
  </g>
  <path stroke="var(--shadow)" stroke-linecap="round" stroke-width="2" fill="none" d="M209 52q9-1 14 6 2-6 11-8m-2-12q7-1 10 4 3-6 10-7m-57 0q5 0 8 4 1-4 7-6"/>
  <path stroke="var(--spray)" stroke-width="2" d="M224 175h40m4 0h9m-54 6h16m192-18h47m-34 6h12m-181 17h12m100-42h10"/>
`;

const packet = `
  <rect width="560" height="210" fill="var(--blueprint)"/>
  <pattern id="ruling" width="22" height="22" patternUnits="userSpaceOnUse">
    <circle cx="1" cy="1" r="1" fill="var(--dots)"/>
  </pattern>
  <rect width="560" height="210" fill="url(#ruling)"/>
  <g fill="none" stroke="var(--wires)" stroke-width="2" stroke-linejoin="round">
    <path d="M0 40h109l66 65h210l67-66h108M0 74h110l38 31h267l33-31h112M0 105h560M0 135h109l32-30h280l29 30h110M0 169h108l68-64h209l67 64h108"/>
    <path stroke-dasharray="2 5" d="M282 0v210"/>
  </g>
  <g fill="var(--pin)"><circle cx="67" cy="40" r="5"/><circle cx="91" cy="74" r="5"/><circle cx="47" cy="135" r="5"/><circle cx="474" cy="105" r="5"/><circle cx="500" cy="169" r="5"/></g>
  <g stroke="#0a2935" stroke-width="2.4" stroke-linejoin="round">
    <path fill="#0c343e" d="m164 141 116-51 117 51v11l-117 51-116-51z"/>
    <path fill="#ff795c" d="m164 141 116-51 117 51-117 51z"/>
    <path fill="#0c343e" d="m164 108 116-51 117 51v11l-117 51-116-51z"/>
    <path fill="#65c9bc" d="m164 108 116-51 117 51-117 51z"/>
    <path fill="#0c343e" d="m164 75 116-51 117 51v11l-117 51-116-51z"/>
    <path fill="#fff2d1" d="m164 75 116-51 117 51-117 51z"/>
  </g>
  <g fill="none" stroke-width="5" stroke-linecap="round">
    <path stroke="#0c343e" d="m260 52 62 27m-78-20 32 14m-47-7 18 8m15 7 39 17"/>
    <path stroke="#da4733" d="m289 78 23 10m-30-46 18 8"/>
  </g>
  <path fill="var(--pin)" d="m152 15 4 12 12 4-12 4-4 12-4-12-12-4 12-4zm245 125 3 9 10 4-10 3-3 10-3-10-10-3 10-4z"/>
`;

export function printFor(id) {
  const image = { "emotion-detection-cnn": expression, daymark: daylight, "context-press": packet }[id];
  if (!image) throw new Error("Missing tool illustration");
  return `<svg viewBox="0 0 560 ${id === "emotion-detection-cnn" ? 260 : 210}" aria-hidden="true" focusable="false" class="tool-print">${image}</svg>`;
}

// A night drive down to the harbour, traced in the lab's two score colours.
const expression = `
  <defs>
    <linearGradient id="dusk" x2="0" y2="1"><stop stop-color="#241544"/><stop offset=".55" stop-color="#a53987"/><stop offset="1" stop-color="#ff946a"/></linearGradient>
    <linearGradient id="orbit" x2="0" y2="1"><stop stop-color="#ffea86"/><stop offset=".55" stop-color="#ff825b"/><stop offset="1" stop-color="#fe3978"/></linearGradient>
    <g id="signal"><circle r="5.5" fill="#19314e" stroke="#77fee3" stroke-width="2"/><circle r="1.5" fill="#fcf8d0"/></g>
    <g id="mast"><path d="M1 66L5 1l5 65" stroke="#171632" stroke-width="2"/><path d="M0 22h11M1 38h8" stroke="#ff9692"/><circle cx="5" cy="0" r="2.5" fill="#ff658c"/></g>
  </defs>
  <rect width="560" height="260" fill="url(#dusk)"/>
  <circle cx="375" cy="125" r="93" fill="url(#orbit)"/>
  <path fill="#992b78" d="M275 98h200v2H275zM275 112h200v3H275zM275 127h200v5H275zm0 17h200v7H275zm0 19h200v9H275z"/>
  <path fill="#4a215a" d="m0 85 54 8 66 40 58 12 91 16 38 10 41 3 71-23 56-42 37 2 48-29v178H0"/>
  <path fill="#151630" d="M0 100l170 56 76 10 38 13 74 3 28-6 32-15 52-33 25-4 47-20 18 2v154H0"/>
  <path fill="#151630" d="M460 143v-35h-3v-9h9v-7h9v7h11v-7h10v7h9v9h-3v25z"/>
  <path fill="#ffb589" d="M467 110h4v7h-4zm10-1h4v7h-4zm13 0h5v7h-5z"/>
  <use href="#mast" x="514" y="52"/><use href="#mast" x="530" y="47"/>
  <path fill="#222757" d="m0 178 427 5 133-31v108H0"/>
  <path fill="none" stroke="#f57199" stroke-width="3" d="M326 186h65m-87 6h72m-54 7h80m-63 6h45m-88 5h68m-17 8h79m-99 5h51m-81 6h63m-40 6h65m-31 8h60m-103 7h61"/>
  <path fill="#11142d" d="m0 140 114 14 124 45 54 5-41 10-125 9-39 37H0zm560 47-72 26-43 8 51 8-104 31h168z"/>
  <path fill="none" stroke="#77fee3" stroke-width="1.3" opacity=".72" d="M48 64 123 44 198 95 268 124 198 159 123 196 48 177 123 95 48 64 123 147 198 95 123 95 198 159 123 147 48 177M48 120 123 44 198 159 123 95 48 120 123 196 198 95 123 147 48 120"/>
  <g fill="#fff3bc"><circle cx="222" cy="41" r="2"/><circle cx="72" cy="38" r="1.5"/><circle cx="415" cy="24" r="1.4"/><path d="m267 47 2 9 9 2-9 2-2 9-2-9-9-2 9-2z"/></g>
  ${[[48,64],[48,120],[48,177],[123,44],[123,95],[123,147],[123,196],[198,95],[198,159],[268,124]].map(([x,y]) => `<use href="#signal" x="${x}" y="${y}"/>`).join("")}
`;
