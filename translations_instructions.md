# Arabic-to-English Interlinear Web Viewer Guide

This document explains how `hlcp_notes` is structured and how to add additional Arabic mutun.

## 1. Repository & Folder Structure

```text
hlcp_notes/
├── .github/workflows/deploy.yml  # GitHub Pages static deployment workflow
├── translations_instructions.md  # This guide
├── index.html                    # Shared shell (library shelf & book viewer)
├── styles.css                    # RTL layout, responsive breakpoints, hover tooltips & inline mode
├── app.js                        # Library shelf, ?book=<slug> routing, bookmarks, hover/tap tooltips
├── books.json                    # Flat manifest listing all available mutun
└── books/
    └── mukhtasar_manar.json      # Structured text & word-by-word glosses per matn
```

No third-party JavaScript or CSS libraries are used; everything is plain HTML, CSS, and vanilla JavaScript.

---

## 2. UI, Styling & Interaction Conventions

### Header & Responsive Layout
- **Right-aligned Arabic title:** `.topbar-inner` uses `flex-direction: row-reverse` on desktop so `.brand` (Arabic title + English subtitle) sits on the **right** (`align-items: flex-end; text-align: right`) and `.controls` (`← Library`, Section dropdown, Page dropdown, gloss toggle button) sit on the **left**.
- **Responsive breakpoints (`≤ 768px`, `≤ 640px`, `≤ 480px`):**
  - On tablet/mobile (`≤ 768px`), `.topbar-inner` stacks vertically with `.brand` on top (right-aligned) and `.controls` full-width below; `scroll-padding-top` increases so jumped-to pages are not covered by the sticky header.
  - `#section-jump` is width-constrained (`max-width: 15rem` on desktop, `width: 100%` with `text-overflow: ellipsis` on mobile) so long section titles do not overflow narrow viewports.
  - On small phones (`≤ 480px`), `.controls` uses a 2-column grid with `min-height: 36px` touch targets.

### Hover-Only Meanings (Default) & Inline Toggle
- **Hover / tap mode (default):** Arabic words flow naturally right-to-left with compact spacing (`gap: 0.35rem 0.25rem`). Each word's `.word-gloss` (containing `.word-en` and optional `.word-note-badge`) is hidden by default and appears as a floating dark tooltip above the word on `:hover` (desktop) or tap (`.is-active` class toggled on click for touchscreens, dismissed when tapping elsewhere) without causing layout shift.
- **Inline interlinear mode (`body.show-all-gloss`):** Clicking the `#toggle-gloss` button (`Show All English` ↔ `Hover Only`) toggles `body.show-all-gloss`, expanding `.word-gloss` inline underneath every Arabic word.

### Routing & Bookmarks
- **Library shelf (`/`):** Renders a flat list of all entries from `books.json` with a `Resume p. X` badge when `localStorage` has a saved page for that book.
- **Book view (`?book=<slug>` or `?book=<slug>#page-<n>`):** Loads `books/<slug>.json`, updates the header title/subtitle, restores either the `#page-<n>` hash or the saved `localStorage` page, and tracks visible pages as you scroll.

---

## 3. `books.json` & Book JSON Schema

### `books.json`
```json
[
  {
    "slug": "mukhtasar_manar",
    "title": "مختصر متن المنار للحلبي",
    "subtitle": "Word-by-Word Interlinear Reference",
    "pages": 43
  }
]
```

### `books/<slug>.json`
```json
{
  "title": "مختصر متن المنار للحلبي",
  "subtitle": "Word-by-Word Interlinear Reference",
  "totalPages": 43,
  "pages": [
    {
      "page": 1,
      "sectionTitle": "Optional section title for the Section dropdown",
      "blocks": [
        {
          "type": "heading",
          "align": "center",
          "words": [
            { "ar": "مختصر", "en": "Abridgement (of)" },
            { "ar": "متن", "en": "the text (of)" },
            { "ar": "المنار", "en": "al-Manar" }
          ]
        },
        {
          "type": "paragraph",
          "words": [
            {
              "ar": "وضعه",
              "en": "its assignment",
              "note": "Optional editorial note (e.g. PDF red-ink mark)"
            }
          ]
        }
      ]
    }
  ]
}
```

### Field Reference
- `page` *(number)*: Matches the PDF page number (1-indexed).
- `sectionTitle` *(string, optional)*: When present, adds an entry to the top **Section** jump dropdown and displays in the page card header.
- `blocks` *(array)*:
  - `type`: `"heading"` (styled in accent color with a dashed bottom border) or `"paragraph"`.
  - `align`: Optional `"center"` (e.g., for title pages or centered basmalahs).
  - `words`: Array of word objects:
    - `ar` *(string)*: Arabic token.
    - `en` *(string)*: Concise word-by-word English gloss.
    - `note` *(string, optional)*: Highlighted with a dotted underline and shown inside the `.word-gloss` tooltip/badge.

---

## 4. Transcription & Glossing Conventions

1. **Read from rendered page images, not raw PDF text extraction:** Classical Arabic PDFs often embed presentation-form glyphs (`خمتصر` instead of `مختصر`, `احلمد` instead of `الحمد`). Always verify transcription visually against the PDF pages.
2. **Whitespace tokenization:** Split Arabic words on spaces, keeping attached proclitics/prefixes (`وـ`, `بـ`, `لـ`, `فـ`, `كـ`, `الـ`) with their word (e.g., `والسنة` → `"and the Sunnah"`).
3. **Word-by-word reference glosses (not full translation):** Keep `en` short so it reads cleanly in the hover tooltip and aligns under each Arabic word in `Show All English` mode. Use parentheses for implied English words like `(of)` or `(is)`, and include transliterated technical terms where helpful (e.g., `Strict Law (Azimah)`).
4. **Editorial/margin marks:** Keep the original printed Arabic word in `ar` and record strikethroughs, corrections, or marginalia in `note`.

---

## 5. Adding a New Matn

1. Transcribe and gloss the PDF into `books/<slug>.json` following the schema above.
2. Add an entry (`slug`, `title`, `subtitle`, `pages`) to `books.json`.
3. Commit and push to `main`—GitHub Pages deploys automatically via `.github/workflows/deploy.yml`.

---

## 6. Adding Markdown Notes & Excalidraw Diagrams

The library also supports `.md` study notes (in `notes/`) and English `.excalidraw` diagrams (in `diagrams/`), displayed in a **Notes & Diagrams** section below **Mutun** on the landing shelf.

### Adding a `.md` Note
1. Save your Markdown file to `notes/<slug>.md`.
2. Add an entry to `books.json` with `"type": "note"`:
   ```json
   {
     "slug": "usul_overview",
     "type": "note",
     "title": "Usul al-Fiqh Study Notes",
     "subtitle": "Personal summary & mind maps"
   }
   ```
3. To embed an Excalidraw diagram inside a `.md` note, use standard Markdown image syntax:
   ```markdown
   ![Usul Overview](diagrams/usul_overview.excalidraw)
   ```
   - On deploy, `.github/workflows/deploy.yml` pre-renders `diagrams/*.excalidraw` to `.svg` via `excalidraw-to-svg` for fast loading (and `app.js` falls back to client-side rendering via `@excalidraw/excalidraw` if `.svg` isn't present locally).
   - Clicking any rendered diagram opens a full-screen zoomable lightbox.

### Adding a Standalone `.excalidraw` Diagram
1. Save your diagram to `diagrams/<slug>.excalidraw`.
2. Add an entry to `books.json` with `"type": "diagram"`.
