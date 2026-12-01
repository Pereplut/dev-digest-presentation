# DevDigest — presentation

A 30–40 minute talk on DevDigest, with a short live demo and about 20 minutes of Q&A.

| File | What it is |
|---|---|
| `DevDigest.pptx` | The deck: 22 slides plus 3 backup slides (B1–B3), with speaker notes on every slide |
| `DevDigest.pdf` | The same deck as a PDF, for a machine without PowerPoint |
| `video/DevDigest-demo.mp4` | Backup recording of the live demo (about 100 s, no audio) |
| `talk-script.md` | The spoken script for each slide, the demo run-sheet and Q&A prep |
| `slide-analysis.md` | What each slide is for, its source, timing, and known limitations |
| `stats.json` | The dev-DB numbers used on slide 4 |
| `screenshots/` | The raw UI captures |
| `build/` | The deck generator (`build.js`, pptxgenjs), image crops and the demo recording script |

Rebuild the deck with `cd build && npm i && SKILL_DIR=<pptx skill dir> node build.js`. Speaker notes are re-read from `talk-script.md`.
