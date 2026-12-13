# Swipe Intelligence scope

AI understands the library. The user organizes it.

- Personal tags and notes are user-owned. AI never creates, renames, removes or merges tags. Existing tags are preserved.
- GPT-6.2 Sol via the existing Hermes Codex subscription. Sequential processing, one successful analysis per content revision unless explicitly reanalyzed; persist model/prompt version and status. No paid fallback. Conservative account-wide allowance checks before dispatch, default weekly target 10%; fail closed if quota is unavailable. Quota is rounded and shared, not exact per-app accounting. Unknown dispatch outcomes require explicit retry, no blind duplicates.
- AI-generated keywords (up to 15, deduplicated per element), factual description, creative insight and legible recognized text are separate from personal tags. Searchable without additional AI requests. Edit/delete keywords; explicitly promote a keyword to a tag. No color-name tag generation. Do not invent creative intent for ordinary photos.
- Local versioned palette: 1-5 representative sRGB HEX colors with proportions; empty palette for transparent images. Extract locally, no AI request. Display clickable swatches (copy HEX). Support one or multiple preset/custom HEX colors, ANY/ALL matching and adjustable perceptual tolerance, combining with text, tags and collections. Similar palette action from an element, ranked by perceptual similarity and proportions. Search across the eligible library, not only the currently loaded gallery page. Keep pagination, ownership, archive and collection semantics. Backfill existing images without cloud requests. Recompute on asset replacement/algorithm change.
- Settings: opt-in automatic analysis, content-type selection, queue progress, pause/resume, manual analysis, explicit reanalysis, bulk analysis and safe retries. Start with images; websites, PDFs and text later. Semantic search is separate and must not silently use a paid provider.

## Increment plan

1. r10c.1: additive persistent palette data, local image preprocessing and tested perceptual matching primitives. No Hermes dispatch or UI changes yet.
2. r10c.2: native persistent AI metadata and durable job state, host-only Hermes bridge, opt-in, idempotency and allowance guards.
3. r10d: AI keywords, edit/delete/promote, descriptions, insights and existing search index integration.
4. r10e: swatches, local backfill, full-library palette filters and similar-palette discovery.
5. r10f: intelligence settings and bulk processing.
6. r10g: website, PDF and text intelligence.
7. r10h: semantic discovery after resource and quality validation.

No GitHub writes until exact local build and tests pass. Existing r10a behavior must remain intact. The initial increment only processes new or reprocessed images through the existing worker. No bulk backfill, cloud analysis or visible palette search is enabled by this increment. The palette distance primitive uses a greedy transport approximation, to be calibrated against real library images before search UI ships.
