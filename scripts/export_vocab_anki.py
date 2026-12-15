#!/usr/bin/env python3
"""Export two-line blockquote vocab cards (`> word` / `> meaning`) to an Anki .apkg deck.

Usage:
    python3 scripts/export_vocab_anki.py
    python3 scripts/export_vocab_anki.py notes/vocab.md
    python3 scripts/export_vocab_anki.py --reversed
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

import genanki

sys.path.insert(0, str(Path(__file__).resolve().parent))
from export_anki import ID_COMMENT_PATTERN, export_deck

# Distinct deterministic ID for the vocab deck.
VOCAB_DECK_ID = 1842903113
QUOTE_LINE_PATTERN = re.compile(r"^>\s*(.*)$")


def _flush_block(block: list[str], md_name: str, cards: list[dict[str, str]]) -> None:
    """Convert a multi-line blockquote block into a single vocab card."""
    if len(block) < 2:
        return
    front_raw = block[0].strip()
    if not front_raw or front_raw.startswith("Q:"):
        return

    back_raw = "<br>".join(line.strip() for line in block[1:] if line.strip())
    if not back_raw:
        return

    id_match = ID_COMMENT_PATTERN.search(back_raw)
    explicit_id = id_match.group(1) if id_match else None
    if id_match:
        back_raw = ID_COMMENT_PATTERN.sub("", back_raw).strip()

    guid_seed = explicit_id or front_raw
    cards.append(
        {
            "front": front_raw,
            "back": back_raw,
            "guid": genanki.guid_for(md_name, guid_seed),
        }
    )


def parse_vocab_cards(md_path: Path) -> list[dict[str, str]]:
    """Extract consecutive blockquote blocks (`> term` followed by `> meaning`) as cards."""
    cards: list[dict[str, str]] = []
    current_block: list[str] = []

    for raw_line in md_path.read_text(encoding="utf-8").splitlines():
        match = QUOTE_LINE_PATTERN.match(raw_line.strip())
        if match:
            current_block.append(match.group(1))
        else:
            _flush_block(current_block, md_path.name, cards)
            current_block = []

    _flush_block(current_block, md_path.name, cards)
    return cards


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Export Markdown `> word` / `> meaning` vocab blocks to an Anki .apkg deck."
    )
    parser.add_argument(
        "markdown_file",
        nargs="?",
        default="notes/vocab.md",
        help="Path to the Markdown vocab file (default: notes/vocab.md)",
    )
    parser.add_argument(
        "--deck",
        default="Arabic Vocab",
        help="Anki deck name for the .apkg export (default: Arabic Vocab)",
    )
    parser.add_argument(
        "--reversed",
        action="store_true",
        help="Generate both Front->Back and Back->Front cards (Basic and Reversed Card model).",
    )
    args = parser.parse_args()

    md_path = Path(args.markdown_file)
    if not md_path.exists():
        raise SystemExit(f"File not found: {md_path}")

    cards = parse_vocab_cards(md_path)
    if not cards:
        raise SystemExit(f"No `> word` / `> meaning` blocks found in {md_path}")

    model = genanki.BASIC_AND_REVERSED_CARD_MODEL if args.reversed else genanki.BASIC_MODEL
    export_deck(md_path, args.deck, VOCAB_DECK_ID, cards, model=model)


if __name__ == "__main__":
    main()
