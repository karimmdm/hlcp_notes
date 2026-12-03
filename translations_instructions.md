# Arabic-to-English Interlinear Web Viewer Guide

This document explains how `translation_web_view/` is structured and how to replicate this word-by-word interlinear viewer for additional Arabic PDFs.

## 1. Folder Structure

```text
HLCP/
├── translations_instructions.md
├── <source>.pdf
└── translation_web_view/
    ├── index.html   # Page shell, sticky navigation bar, Google Fonts (Amiri + Inter)
    ├── styles.css   # RTL flexbox interlinear layout (.interlinear-line / .word-unit)
    ├── app.js       # Renders pages/blocks/words and wires section/page jump + English toggle
    ├── data.json    # Source-of-truth structured text & word-by-word glosses
    └── data.js      # Wrapper (`window.BOOK_DATA = ...;`) for opening index.html via file://
```

No third-party JavaScript or CSS libraries are used; everything is plain HTML, CSS, and vanilla JavaScript.

---

## 2. `data.json` Schema

Each text is represented by a single JSON object:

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
    - `note` *(string, optional)*: Highlighted with a dotted underline and small badge underneath the gloss.

---

## 3. Transcription & Glossing Conventions

1. **Read from rendered page images, not raw PDF text extraction:** Classical Arabic PDFs often embed presentation-form glyphs (`خمتصر` instead of `مختصر`, `احلمد` instead of `الحمد`). Always verify transcription visually against the PDF pages.
2. **Whitespace tokenization:** Split Arabic words on spaces, keeping attached proclitics/prefixes (`وـ`, `بـ`, `لـ`, `فـ`, `كـ`, `الـ`) with their word (e.g., `والسنة` → `"and the Sunnah"`).
3. **Word-by-word reference glosses (not full translation):** Keep `en` short so it aligns cleanly under each Arabic word. Use parentheses for implied English words like `(of)` or `(is)`, and include transliterated technical terms where helpful (e.g., `Strict Law (Azimah)`).
4. **Editorial/margin marks:** Keep the original printed Arabic word in `ar` and record strikethroughs, corrections, or marginalia in `note`.

---

## 4. Keeping `data.js` in Sync with `data.json`

Browsers block `fetch('data.json')` when `index.html` is opened directly from disk (`file://`), so `app.js` reads `window.BOOK_DATA` from `data.js` in `file://` mode and fetches `data.json` when served over `http://`.

If you edit `data.json`, regenerate `data.js` by wrapping the JSON with `window.BOOK_DATA = ` and a trailing `;` (or edit `data.js` directly if you only view via `file://`).

---

## 5. Viewing the Page

- **No server (recommended on Windows without Python):** Double-click `translation_web_view/index.html` to open it in your browser.
- **With a local Python server (if Python is installed):**
  ```powershell
  cd translation_web_view
  python3.exe -m http.server 8000
  ```
  Then visit `http://localhost:8000`.

---

## 6. Replicating for a New PDF

1. Copy the `translation_web_view/` folder (excluding `data.json` and `data.js`) to a new folder for the new text (e.g., `wasiyyah_web_view/`).
2. Update `<title>` and `.brand-ar` in `index.html` to match the new book.
3. Transcribe and gloss the new PDF page-by-page into `data.json` following the schema above.
4. Generate `data.js` from `data.json` (`window.BOOK_DATA = <contents of data.json>;`).
5. Open `index.html` in a browser to verify RTL flow, section/page dropdowns, and word alignment.
