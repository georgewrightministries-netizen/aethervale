# Aethervale

A party-based fantasy RPG that runs as a **single self-contained HTML file** —
no build step, no dependencies. Open the file in a browser and play.
Save key: `aethervale-v0.001` (save format is stable across versions unless a
release note says otherwise).

**Current release: v0.251** (mounted Dec 9, 2026; device-passed Dec 12, 2026).

## Layout

- `releases/` — the shipped game file for each version, exactly as released.
  The file *is* the game: any release can be run or re-mounted from here alone.
- `working-next/` — the living build copy. Small changes accumulate here
  between versions; its game file is named `Aethervale-v0.246.html` for
  historical reasons but carries the current release's content (identical to
  the latest release except the version label in the header).
  `regression.cjs` is the Node test suite (502 checks at v0.251) and must stay
  green. The `patch-*.py` scripts are the recorded transformations that
  produced past builds.
- `docs/` — the standing laws, version history, and AI reorientation notes
  that govern work on the game.
- `SHA256SUMS.txt` — checksums of the release and working files, so any copy
  can be verified against this record.

## Versioning

A new version is cut only when George calls for it. Each called version adds
its shipped file under `releases/`, a tag `vX.XXX`, and an entry in
`docs/Aethervale-version-history.md`.
