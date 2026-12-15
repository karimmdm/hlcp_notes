#!/usr/bin/env python3
"""Export `>Q: ... A: ...` cards from Markdown notes to an Anki .apkg deck.

Usage:
    python3 scripts/export_anki.py
    python3 scripts/export_anki.py notes/mukhtasar_al_manar.md
"""

from __future__ import annotations

import argparse
import re
import sqlite3
import tempfile
import zipfile
from pathlib import Path

import genanki

QA_PATTERN = re.compile(r"^>\s*Q:\s*(.+?)\s+A:\s*(.+)$")
ID_COMMENT_PATTERN = re.compile(r"\s*<!--\s*id:([a-zA-Z0-9_-]+)\s*-->\s*$")

# Stable deterministic ID for the deck.
DEFAULT_DECK_ID = 1842903112


def parse_cards(md_path: Path) -> list[dict[str, str]]:
    """Extract all `>Q: ... A: ...` lines from a Markdown file as plain text."""
    cards: list[dict[str, str]] = []
    for raw_line in md_path.read_text(encoding="utf-8").splitlines():
        match = QA_PATTERN.match(raw_line.strip())
        if not match:
            continue

        front_raw, back_raw = match.group(1), match.group(2)
        id_match = ID_COMMENT_PATTERN.search(back_raw)
        explicit_id = id_match.group(1) if id_match else None
        if id_match:
            back_raw = ID_COMMENT_PATTERN.sub("", back_raw).strip()

        # Key the Anki GUID on an explicit id if present, otherwise on the question text.
        # Editing the answer updates the existing card in Anki without duplicating it.
        guid_seed = explicit_id or front_raw.strip()
        cards.append(
            {
                "front": front_raw.strip(),
                "back": back_raw.strip(),
                "guid": genanki.guid_for(md_path.name, guid_seed),
            }
        )
    return cards


def read_previous_notes(apkg_path: Path) -> dict[str, str]:
    """Return {guid: front_field} from an existing .apkg, if present."""
    if not apkg_path.exists():
        return {}

    with zipfile.ZipFile(apkg_path, "r") as zf:
        db_name = next((n for n in zf.namelist() if n.startswith("collection.anki2")), None)
        if not db_name:
            return {}
        with tempfile.TemporaryDirectory() as tmpdir:
            db_path = Path(zf.extract(db_name, tmpdir))
            conn = sqlite3.connect(db_path)
            try:
                rows = conn.execute("SELECT guid, flds FROM notes").fetchall()
            finally:
                conn.close()

    return {guid: flds.split("\x1f", 1)[0] for guid, flds in rows}


def write_apkg(
    cards: list[dict[str, str]],
    deck_name: str,
    apkg_path: Path,
    deck_id: int = DEFAULT_DECK_ID,
    model: genanki.Model = genanki.BASIC_MODEL,
) -> None:
    """Write a native .apkg deck with hidden deterministic GUIDs for deduplication."""
    deck = genanki.Deck(deck_id, deck_name)
    for card in cards:
        note = genanki.Note(
            model=model,
            fields=[card["front"], card["back"]],
            guid=card["guid"],
        )
        deck.add_note(note)

    genanki.Package(deck).write_to_file(str(apkg_path))


def export_deck(
    md_path: Path,
    deck_name: str,
    deck_id: int,
    cards: list[dict[str, str]],
    model: genanki.Model = genanki.BASIC_MODEL,
) -> None:
    """Write an .apkg deck next to md_path and report any removed card fronts."""
    apkg_path = md_path.with_suffix(".apkg")
    previous_notes = read_previous_notes(apkg_path)
    current_guids = {c["guid"] for c in cards}
    removed_fronts = [front for guid, front in previous_notes.items() if guid not in current_guids]

    write_apkg(cards, deck_name, apkg_path, deck_id=deck_id, model=model)

    print(f"Found {len(cards)} cards in {md_path}")
    print(f"Wrote {apkg_path}")
    if removed_fronts:
        print(f"Removed since previous .apkg ({len(removed_fronts)} — paste into Anki Browse to delete):")
        for front in removed_fronts:
            print(f"  - {front}")
        escaped_terms = [f'Front:"{front.replace(chr(34), chr(92) + chr(34))}"' for front in removed_fronts]
        query = f'deck:"{deck_name}" (' + " OR ".join(escaped_terms) + ")"
        print(f"Anki search: {query}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Export Markdown >Q:/A: cards to an Anki .apkg deck.")
    parser.add_argument(
        "markdown_file",
        nargs="?",
        default="notes/mukhtasar_al_manar.md",
        help="Path to the Markdown notes file (default: notes/mukhtasar_al_manar.md)",
    )
    parser.add_argument(
        "--deck",
        default="Mukhtasar al-Manar",
        help="Anki deck name for the .apkg export (default: Mukhtasar al-Manar)",
    )
    args = parser.parse_args()

    md_path = Path(args.markdown_file)
    if not md_path.exists():
        raise SystemExit(f"File not found: {md_path}")

    cards = parse_cards(md_path)
    if not cards:
        raise SystemExit(f"No `>Q: ... A: ...` cards found in {md_path}")

    export_deck(md_path, args.deck, DEFAULT_DECK_ID, cards)


if __name__ == "__main__":
    main()
