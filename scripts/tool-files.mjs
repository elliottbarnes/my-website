// Public, reviewed application builds. No server, report, model container or
// test fixture can enter a release through recursive directory discovery.
const within = (id, files) => files.map(file => id + "/" + file);
export const TOOL_FILES = Object.freeze([
  ...within("emotion-detection-cnn", [
    "index.html", "lesson.html", "app.js", "core.js", "history.json", "style.css", "icon.svg",
    "lab.js", "lab.css", "camera.js", "worker.js", "inference.js", "portrait.js", "weights.bin", "curve.json",
    "studio.js", "studio.bin", "engine.wasm", "credits.txt", "puffin.svg",
  ]),
  ...within("context-press", [
    "index.html", "app.js", "site.css", "mark.svg", "lab.js", "press.js", "samples.js",
    ...["ferry","market"].flatMap(sample => [160,300,500].map(budget => `api/bench/${sample}-${budget}.json`)),
  ]),
  ...within("daymark", [
    "index.html", "app.js", "solar.js", "daymark.css", "icon.svg",
    "api/daylight/2026-12.json",
    ...Array.from({length:11}, (_,i) => "api/daylight/2027-" + String(i + 1).padStart(2, "0") + ".json"),
  ]),
]);
export const toolIndex = name => TOOL_FILES.includes(name + "index.html") ? name + "index.html" : name;

export function checkToolFile(file, bytes) {
  const limit = file === "emotion-detection-cnn/studio.bin" ? 1_650_000
    : file === "emotion-detection-cnn/engine.wasm" ? 100_000 : 700_000;
  if (!bytes.length || bytes.length > limit) throw new Error("Unexpected size for " + file);
  if (file === "emotion-detection-cnn/engine.wasm" && !WebAssembly.validate(bytes)) {
    throw new Error("Invalid inference module");
  }
}
