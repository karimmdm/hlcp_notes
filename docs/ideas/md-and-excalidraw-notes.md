# Markdown & Excalidraw Notes (`hlcp_notes`)

## Problem Statement
How might we host `.md` study notes and English `.excalidraw` mind maps in `hlcp_notes`—with `.excalidraw` files embeddable inside `.md` notes or viewable standalone—while keeping the repo simple and fast to load on GitHub Pages?

## Recommended Direction
**Manifest-Driven Notes + CI Excalidraw-to-SVG.**  
Extend `books.json` with an optional `"type": "book" | "note" | "diagram"` (default `"book"`). Store Markdown in `notes/<slug>.md` and raw Excalidraw files in `diagrams/<name>.excalidraw`. Inside `.md`, embed diagrams with standard Markdown syntax (`![Mind map](diagrams/usul-overview.excalidraw)`).

On the landing page, render **Mutun** first, followed by a separate **Notes & Diagrams** section below it.

At deploy time, a small Node script in `.github/workflows/deploy.yml` uses Excalidraw's JS library to export each `diagrams/*.excalidraw` to a crisp vector `.svg`. In the browser, `app.js` renders `.md` using `marked` (with `dir="auto"` on blocks so Arabic quotes inside English notes align naturally), resolves `.excalidraw` references to their rendered `.svg`, and supports click-to-zoom for large mind maps.

## Key Assumptions to Validate
- [ ] Excalidraw's `exportToSvg` (or headless export in Node CI) renders all excalidraw.com elements cleanly without needing a full browser canvas at runtime.
- [ ] Standard `![alt](diagrams/foo.excalidraw)` syntax works cleanly in VS Code preview (or after a simple path rewrite in `app.js`).
- [ ] Click-to-zoom on an SVG is enough for inspecting dense mind maps without needing full Excalidraw pan/zoom UI controls.

## MVP Scope
**In:**
- `notes/<slug>.md` and `diagrams/<name>.excalidraw` folders.
- `books.json` support for `"type": "note"` and `"type": "diagram"` entries, displayed in a separate **Notes & Diagrams** section below **Mutun** on the landing shelf.
- Client-side `.md` rendering via `marked` with `dir="auto"` for mixed Arabic/English text and clean typography matching the existing parchment theme.
- CI step in `.github/workflows/deploy.yml` converting `diagrams/*.excalidraw` → `.svg` (and `app.js` rewriting `.excalidraw` image srcs to `.svg` + click-to-zoom lightbox).
- Standalone `?diagram=<slug>` view for mind maps listed directly on the shelf.

**Out:**
- Live in-browser Excalidraw editing.
- Full-text search, tags, or nested folder trees.

## Not Doing (and Why)
- **Mounting full Excalidraw React canvases in `.md`** — ~2 MB JS bundle + sluggish scrolling on mobile when a note has multiple diagrams.
- **Custom Markdown extensions (`[[wikilinks]]`, Obsidian callouts)** — keeps `.md` portable and standard for VS Code and GitHub.
- **Separate repo for notes** — keeping mutun, `.md` notes, and `.excalidraw` mind maps in `hlcp_notes` gives one shareable library link.

## Resolved Decisions
- **Shelf layout:** Separate **Notes & Diagrams** section below **Mutun** for now.
