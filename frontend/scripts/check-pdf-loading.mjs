import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";

// Follow only static imports: dynamic imports must remain deferred until preview.
const dist = resolve("dist");
const manifest = JSON.parse(await readFile(resolve(dist, ".vite/manifest.json"), "utf8"));
const entries = Object.keys(manifest).filter((key) => manifest[key].isEntry);
if (!entries.length) throw new Error("Build sem entrada no manifest.");
const initial = new Set();
function visit(key) {
  if (initial.has(key)) return;
  initial.add(key);
  for (const dependency of manifest[key].imports ?? []) visit(dependency);
}
entries.forEach(visit);
const pdf = Object.entries(manifest).find(([key]) => key.endsWith("/PdfAttachmentViewer.jsx"));
if (!pdf) throw new Error("Visualizador PDF ausente do manifest.");
if (initial.has(pdf[0]) || !pdf[1].isDynamicEntry) {
  throw new Error("Visualizador PDF incluído no carregamento inicial.");
}
const assets = await readdir(resolve(dist, "assets"));
const worker = assets.find((name) => /^pdf\.worker\.min-.*\.mjs$/.test(name));
if (!worker) throw new Error("Worker PDF ausente do build.");
for (const key of initial) {
  const source = await readFile(resolve(dist, manifest[key].file), "utf8");
  if (source.includes(worker)) {
    throw new Error("Pré-carregamento inicial do PDF detectado.");
  }
}
const html = await readFile(resolve(dist, "index.html"), "utf8");
if (html.includes(worker) || html.includes(pdf[1].file)) {
  throw new Error("Visualizador ou worker PDF referenciado na página inicial.");
}
for (const [label, file, budget] of [
  ["Visualizador PDF", pdf[1].file, 200 * 1024],
  ["Worker PDF", `assets/${worker}`, 450 * 1024],
]) {
  const content = await readFile(resolve(dist, file));
  const compressed = gzipSync(content).length;
  console.log(
    `${label}: ${(content.length / 1024).toFixed(1)} KiB; gzip ${(compressed / 1024).toFixed(1)} KiB (sob demanda).`,
  );
  if (compressed > budget)
    throw new Error(`${label} excedeu o limite gzip de ${budget / 1024} KiB.`);
}
console.log("PDF fora do carregamento inicial; limites de tamanho atendidos.");
