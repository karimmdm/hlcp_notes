#!/usr/bin/env python3
"""Export `>Q: ... A: ...` cards from a Markdown file to an Anki .apkg deck.

Usage:
    python3 scripts/export_anki.py
    python3 scripts/export_anki.py notes/kifayat_al_mubtadi.md
    python3 scripts/export_anki.py notes/kifayat_al_mubtadi.md --deck "Kifayat al-Mubtadi"
"""

from __future__ import annotations

import argparse
import hashlib
import re
import sqlite3
import tempfile
import zipfile
from pathlib import Path

import genanki

QA_PATTERN = re.compile(r"^>\s*Q:\s*(.+?)\s+A:\s*(.+)$")

# Stable deterministic IDs and deck names for known Q&A note files.
DEFAULT_DECK_ID = 1842903112
DEFAULT_NOTES_PATH = Path("notes/mukhtasar_al_manar.md")
KNOWN_DECKS: dict[str, tuple[str, int]] = {
    "mukhtasar_al_manar.md": ("Mukhtasar al-Manar", DEFAULT_DECK_ID),
    "kifayat_al_mubtadi.md": ("Kifayat al-Mubtadi", 1842903114),
}


def resolve_deck_defaults(md_path: Path) -> tuple[str, int]:
    """Return a stable (deck_name, deck_id) for md_path without colliding across files."""
    if md_path.name in KNOWN_DECKS:
        return KNOWN_DECKS[md_path.name]

    deck_name = md_path.stem.replace("_", " ").title()
    digest = hashlib.sha256(md_path.name.encode("utf-8")).digest()
    # Map into positive 31-bit signed int range [1_000_000_000, 2_147_483_647].
    deck_id = 1_000_000_000 + (int.from_bytes(digest[:4], "big") % 1_147_483_647)
    return deck_name, deck_id


def parse_cards(md_path: Path) -> list[dict[str, str]]:
    """Extract all `>Q: ... A: ...` lines from a Markdown file as plain text."""
    cards: list[dict[str, str]] = []
    for raw_line in md_path.read_text(encoding="utf-8").splitlines():
        match = QA_PATTERN.match(raw_line.strip())
        if not match:
            continue

        front_raw, back_raw = match.group(1).strip(), match.group(2).strip()
        # Key the Anki GUID on the question text so editing the answer updates the existing card.
        cards.append(
            {
                "front": front_raw,
                "back": back_raw,
                "guid": genanki.guid_for(md_path.name, front_raw),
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
    parser = argparse.ArgumentParser(
        description="Export Markdown `>Q: ... A: ...` lines to an Anki .apkg deck."
    )
    parser.add_argument(
        "markdown_file",
        nargs="?",
        default=str(DEFAULT_NOTES_PATH),
        help=f"Path to the Markdown Q&A file (default: {DEFAULT_NOTES_PATH})",
    )
    parser.add_argument(
        "--deck",
        default=None,
        help="Anki deck name (default: resolved from file name)",
    )
    parser.add_argument(
        "--deck-id",
        type=int,
        default=None,
        help="Numeric Anki deck ID (default: stable per-file ID)",
    )
    args = parser.parse_args()

    md_path = Path(args.markdown_file)
    if not md_path.exists():
        raise SystemExit(f"File not found: {md_path}")

    cards = parse_cards(md_path)
    if not cards:
        raise SystemExit(f"No `>Q: ... A: ...` cards found in {md_path}")

    default_deck_name, default_deck_id = resolve_deck_defaults(md_path)
    deck_name = args.deck or default_deck_name
    deck_id = args.deck_id if args.deck_id is not None else default_deck_id

    export_deck(md_path, deck_name, deck_id, cards)


if __name__ == "__main__":
    main()
