import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const distRoot = join(projectRoot, "dist");
const MiB = 1024 * 1024;
const maxFileBytes = 30 * MiB;
const maxTotalBytes = 250 * MiB;
const recommendedInitialBytes = 15 * MiB;
const recommendedFileBytes = 512 * 1024;
const maxFiles = 8000;

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

function format(bytes) {
  return (bytes / MiB).toFixed(2) + " MiB";
}

if (!statSync(distRoot, { throwIfNoEntry: false })?.isDirectory()) {
  throw new Error("dist/ is missing. Run npm run build first.");
}

const files = walk(distRoot);
if (files.length > maxFiles) throw new Error("Playables file-count limit exceeded: " + files.length + " files (maximum " + maxFiles + ").");
const invalidNames = files.filter(file => !/^[A-Za-z0-9_.-]+$/.test(file.slice(file.lastIndexOf(sep) + 1)));
if (invalidNames.length) throw new Error("Playables file names contain unsupported characters: " + invalidNames.map(file => file.slice(distRoot.length + 1)).join(", "));
const sizes = new Map(files.map(file => [file, statSync(file).size]));
const oversized = [...sizes].filter(([, size]) => size >= maxFileBytes);
if (oversized.length) {
  throw new Error("Playables individual file limit exceeded: " +
    oversized.map(([file, size]) => file.slice(distRoot.length + 1) + " (" + format(size) + ")").join(", "));
}

const totalBytes = [...sizes.values()].reduce((sum, size) => sum + size, 0);
if (totalBytes >= maxTotalBytes) {
  throw new Error("Playables total bundle limit exceeded: " + format(totalBytes));
}

const htmlPath = join(distRoot, "index.html");
const html = readFileSync(htmlPath, "utf8");
const entryPaths = [...html.matchAll(/(?:src|href)=["']([^"']+\.(?:js|css))["']/g)]
  .map(match => resolve(distRoot, match[1].replace(/^\.\//, "").replace(/^\//, "")))
  .filter(path => sizes.has(path));
if (!entryPaths.length) throw new Error("Could not identify initial JavaScript/CSS assets in dist/index.html.");
const references = [...html.matchAll(/(?:src|href)=["']([^"']+)["']/g)].map(match => match[1]);
const invalidReferences = references.filter(reference =>
  reference.startsWith("/") ||
  ((reference.startsWith("http://") || reference.startsWith("https://")) && reference !== "https://www.youtube.com/game_api/v1")
);
if (invalidReferences.length) throw new Error("Playables bundle contains non-relative or unsupported external references: " + invalidReferences.join(", "));

const initial = new Set();
const queue = [...entryPaths];
while (queue.length) {
  const file = queue.pop();
  if (initial.has(file)) continue;
  initial.add(file);
  if (!file.endsWith(".js")) continue;
  const source = readFileSync(file, "utf8");
  const imports = [...source.matchAll(/(?:from\s*|import\s*\()\s*["']([^"']+\.js)["']/g)];
  for (const match of imports) {
    const dependency = resolve(dirname(file), match[1]);
    if (sizes.has(dependency) && !initial.has(dependency)) queue.push(dependency);
  }
}
const initialBytes = statSync(htmlPath).size + [...initial].reduce((sum, file) => sum + (sizes.get(file) ?? 0), 0);
if (initialBytes >= maxFileBytes) throw new Error("Initial Playables bundle must be under 30 MiB: " + format(initialBytes));

console.log("Playables bundle size report");
console.log("Initial JS/CSS estimate: " + format(initialBytes) + (initialBytes >= recommendedInitialBytes ? " (above 15 MiB recommendation)" : ""));
console.log("Total dist/: " + format(totalBytes));
const largestFile = Math.max(...sizes.values());
console.log("Largest individual file: " + format(largestFile));
if (largestFile >= recommendedFileBytes) console.warn("Recommendation: keep individual files below 512 KiB.");
console.log("Files checked: " + sizes.size);
console.log("Mandatory limits: initial bundle < 30 MiB; each file < 30 MiB; total < 250 MiB; files <= 8,000. Recommendations: initial bundle < 15 MiB; individual files < 512 KiB.");
