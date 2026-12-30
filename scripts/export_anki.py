#!/usr/bin/env python3
"""Export `>Q: ... A: ...` cards from a Markdown file to an Anki .apkg deck.

Usage:
    python3 scripts/export_anki.py notes/mukhtasar_al_manar.md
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

# Preserve the original hardcoded Anki deck ID for already-imported Mukhtasar al-Manar;
# all other files derive a deterministic deck ID via SHA-256 of the filename.
LEGACY_DECK_IDS: dict[str, int] = {
    "mukhtasar_al_manar.md": 1842903112,
}
DECK_NAMES: dict[str, str] = {
    "mukhtasar_al_manar.md": "Mukhtasar al-Manar",
    "kifayat_al_mubtadi.md": "Kifayat al-Mubtadi",
}


def resolve_deck_defaults(md_path: Path) -> tuple[str, int]:
    """Return (deck_name, deck_id) using legacy IDs where needed and SHA-256 otherwise."""
    deck_name = DECK_NAMES.get(md_path.name, md_path.stem.replace("_", " ").title())
    if md_path.name in LEGACY_DECK_IDS:
        return deck_name, LEGACY_DECK_IDS[md_path.name]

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
    deck_id: int,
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
        help="Path to the Markdown Q&A file",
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
