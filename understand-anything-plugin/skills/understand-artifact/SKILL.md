---
name: understand-artifact
description: Export the project's knowledge graph as one self-contained HTML page (Spanish UI) that can be opened anywhere or published as a Claude artifact
argument-hint: "[project-path] [--out <file.html>]"
---

# /understand-artifact

Turn the knowledge graph from `/understand` into a single HTML file: an interactive graph of the project's files grouped by layer, search, the guided tour, and a detail panel per file (summary, what depends on it, what it depends on, code lessons and functions). The page has no server and no build step, so it can be opened from disk, sent to someone, or published as a Claude artifact and viewed from any computer.

The interface is in Spanish. Node summaries, layers and tour text are copied from the graph as they are; run `/understand --language <code>` first if you want them in another language, or translate them in the graph before exporting.

## Instructions

1. Check that a knowledge graph exists. If both `.understand-anything/knowledge-graph.json` and `.ua/knowledge-graph.json` are missing, tell the user to run `/understand` first and stop.

2. Find this skill's directory, `<SKILL_DIR>` (the base directory your platform reported when loading this skill). If it is unknown, use the first of these that contains `export-artifact.mjs`:
   - `${CLAUDE_PLUGIN_ROOT}/skills/understand-artifact/`
   - `~/.understand-anything-plugin/skills/understand-artifact/`

3. Run the exporter. Pass the project path from `$ARGUMENTS` if one was given, otherwise the current directory:
   ```bash
   node "<SKILL_DIR>/export-artifact.mjs" --project "<project-dir>"
   ```
   It reads `knowledge-graph.json` and, when present, `code-lessons.json` from the data directory, and writes `understand-artifact.html` there. `--out <path>` writes somewhere else.

4. Deliver the page:
   - If a tool that publishes artifacts is available (for example a `publish_files` or `publish_version` tool from a claude-artifacts server), publish the HTML file with the title `Mapa de <project name>` and give the user the link. Artifacts start private to the user; say so.
   - Otherwise give the user the file path and tell them to open it in a browser.

5. Warn the user before publishing or sharing: the page contains file paths, summaries and code explanations of their project. Anything they share is readable by whoever opens it.

## Notes

- The page loads D3 from cdnjs and fonts from Google Fonts. Everything else, including the graph data, is inside the HTML.
- It is a snapshot. After the next `/understand`, run `/understand-artifact` again and republish.
- Only file-level nodes are drawn; functions and classes are listed inside each file's panel, and edges between them are rolled up to their files.
