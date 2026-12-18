#!/usr/bin/env node
// Exports an Understand Anything knowledge graph as one self-contained HTML page
// (graph, search, layers, guided tour, per-file lessons). The page needs no server,
// so it can be opened locally, attached, or published as a Claude artifact.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const { values } = parseArgs({
  options: {
    project: { type: "string" },
    out: { type: "string" },
    graph: { type: "string" },
    lessons: { type: "string" },
    help: { type: "boolean", short: "h" },
  },
});
if (values.help) {
  console.log(`Usage: export-artifact.mjs [--project <dir>] [--out <file.html>]
  [--graph <knowledge-graph.json>] [--lessons <code-lessons.json>]
Defaults: graph and lessons from <project>/.understand-anything or <project>/.ua,
output to <data-dir>/understand-artifact.html.`);
  process.exit(0);
}

const here = dirname(fileURLToPath(import.meta.url));
const projectDir = resolve(values.project ?? process.cwd());
const dataDir = existsSync(join(projectDir, ".understand-anything"))
  ? join(projectDir, ".understand-anything")
  : join(projectDir, ".ua");
const graphPath = values.graph ? resolve(values.graph) : join(dataDir, "knowledge-graph.json");
const lessonsPath = values.lessons ? resolve(values.lessons) : join(dataDir, "code-lessons.json");
const outPath = values.out ? resolve(values.out) : join(dataDir, "understand-artifact.html");

if (!existsSync(graphPath)) {
  console.error(`No knowledge graph at ${graphPath}. Run /understand first.`);
  process.exit(1);
}
const g = JSON.parse(readFileSync(graphPath, "utf8"));
const lessons = existsSync(lessonsPath) ? JSON.parse(readFileSync(lessonsPath, "utf8")).files ?? {} : {};

const FILE_TYPES = new Set(["file", "config", "document", "service", "table", "schema", "endpoint", "pipeline", "resource"]);
const parent = new Map();
for (const e of g.edges ?? []) if (e.type === "contains") parent.set(e.target, e.source);
const fileOf = (id) => parent.get(id) ?? id;

const layerOf = new Map();
(g.layers ?? []).forEach((l, i) => (l.nodeIds ?? []).forEach((id) => layerOf.set(id, i)));

const files = (g.nodes ?? []).filter((n) => FILE_TYPES.has(n.type) && !parent.has(n.id));
const idx = new Map(files.map((n, i) => [n.id, i]));

const children = new Map();
for (const n of g.nodes ?? []) {
  const p = parent.get(n.id);
  if (!p) continue;
  if (!children.has(p)) children.set(p, []);
  children.get(p).push({ n: n.name, s: n.summary ?? "", k: n.type, l: n.lineRange ?? null });
}

const linkCount = new Map();
for (const e of g.edges ?? []) {
  if (e.type === "contains") continue;
  const a = idx.get(fileOf(e.source));
  const b = idx.get(fileOf(e.target));
  if (a === undefined || b === undefined || a === b) continue;
  const key = `${a}|${b}|${e.type}`;
  linkCount.set(key, (linkCount.get(key) ?? 0) + 1);
}

const nodes = files.map((n) => {
  const les = lessons[n.filePath] ?? {};
  return {
    id: n.id, n: n.name, p: n.filePath ?? "", t: n.type, s: n.summary ?? "",
    g: n.tags ?? [], c: n.complexity ?? "", L: layerOf.get(n.id) ?? -1,
    f: children.get(n.id) ?? [], o: les.overview ?? "",
    x: (les.sections ?? []).map((s) => ({ t: s.title, e: s.explanation, r: s.lineRange ?? null })),
  };
});

const data = {
  proj: {
    name: g.project?.name ?? "proyecto",
    d: g.project?.description ?? "",
    at: (g.project?.analyzedAt ?? "").slice(0, 10),
    langs: g.project?.languages ?? [],
  },
  layers: (g.layers ?? []).map((l) => ({ n: l.name, d: l.description ?? "" })),
  tour: (g.tour ?? []).map((t) => ({
    t: t.title, d: t.description ?? "", q: t.languageLesson ?? "",
    ids: [...new Set((t.nodeIds ?? []).map(fileOf).filter((id) => idx.has(id)).map((id) => idx.get(id)))],
  })),
  nodes,
  links: [...linkCount].map(([k, w]) => { const [a, b, t] = k.split("|"); return [+a, +b, t, w]; }),
  stats: { nodes: (g.nodes ?? []).length, edges: (g.edges ?? []).length },
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// Escape "<" so no text in the graph can close the <script type="application/json"> block.
const json = JSON.stringify(data).replace(/</g, "\\u003c");
const html = readFileSync(join(here, "viewer.html"), "utf8")
  .replaceAll("__PROJECT__", esc(data.proj.name))
  .replace("__DATA__", () => json);
writeFileSync(outPath, html);
console.log(`Wrote ${outPath} (${nodes.length} files, ${data.links.length} links, ${data.tour.length} tour steps, ${Math.round(html.length / 1024)} KB)`);
