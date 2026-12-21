# Swipe - Vibe Coding handoff

## Current checkpoint (2026-12-17) - r29collection1

- Repository: TheCuriousProcrastinator/Swipe; default main; development branch swipe/cosmos. Parent HEAD: 9418eb01d6b6e5a886b1dbca7368d567355b4256.
- Karakeep 0.36.0 compatibility. Live: swipe-local:0.36.0-intelligence-r29collection1.
- r26: curated collection icons, adaptive theme colors, monochrome mode and legacy emoji fallback; additive migration 0108.
- r27: manual-only Tagged/Untagged behavior, live Untagged count and gallery, hidden empty Unused tags, removed legacy AI tag controls; preserved historical tags and Swipe intelligence/semantic search.
- r28: compact Tags layout; browser-side legacy TrueType cmap header repair on a preview-only copy after normal FontFace failure. Original bytes and glyph mappings preserved. Repair is intentionally limited to malformed redundant cmap headers. Initial deployment stopped at operation lock; validated candidate resumed successfully as reported by user.
- r29: direct collection pill removal and Undo; name link preserved; editable manual collections only.
- Local r28 validation log: 1,358 application tests passed, all typechecks, builds, migration and authenticated SSR checks passed. User reported r29 installer/test pass; exact validated source bytes, retained builder image IDs, production health and public HTTPS rechecked before this commit. No new test run during commit.
- Manual collection removal/Undo reported passed. Full browser E2E execution and comprehensive theme/mobile, legacy-font and tag regression testing not independently verified; deferred as appropriate.
- Rollback: /Volumes/Alex SSD/swipe/.rollback/20261217-180207-r29collection1 (prior r28 image).
- Retained image IDs:
  - swipe-local:0.36.0-intelligence-r28polish1: sha256:fed6bf116a91081882e5a03c576bfff62eb56288b8cd2a3ea209012180fb4703
  - swipe-local:0.36.0-intelligence-r29collection1: sha256:e839318410f2aaaee65f32e6916d2f0e479fca52068b0c40157fc7afb47a13b0
  - swipe-local:web-r28polish1: sha256:eada12c79e3d3f12b8a01f5ca9b870ca751070a8c0da9f277f5d077882891a68
  - swipe-local:web-r29collection1: sha256:c53ed94d92df72ef628b6c23908573a14fc1518456f882c29d0200fe943ae8cc
  - swipe-local:workers-r28polish1: sha256:ac0614fa62c81c54273a269023b728b6eb592556a9f8fd1464497aa4e7c6d89f
  - swipe-local:workers-r29collection1: sha256:8a60f5bf67c2fe8d1c7dc9115cb5184fb4c6bc1c27e537ce4e57bf5951e6bc48
- Next: continue development from this checkpoint; retain existing backup/operation-lock and deployment gates. GitHub Actions remain manual-dispatch only.

## Current checkpoint (2026-12-16) - r25tags1r1

- Branch: swipe/cosmos. Previous HEAD: 50520745f553632645750af589bdf0846c337ea4.
- Karakeep 0.36.0 compatibility. Live: swipe-local:0.36.0-intelligence-r25tags1r1.
- Tag management directly on Tags page: Rename, Merge, Delete, duplicate-name handling and keyboard focus.
- Existing search, sorting, bulk editing and drag-to-merge retained.
- No database schema changes or additional browser dependencies.
- Local automated validation and deployment passed, as reported by user. Required build, package tests, typechecks, authenticated gallery, migration, database and host validation gates completed.
- Browser E2E definitions updated but not executed. Manual tag interaction testing remains deferred.
- Docker restart resolved stalled container execution during validation.
- Verified rollback: /Volumes/Alex SSD/swipe/.rollback/20261216-164312-r25tags1r1.
- Retained image IDs:
  - swipe-local:0.36.0-intelligence-r25tags1r1: sha256:5660b523eb6ccd7b41c842152d9213a8f16f4125781cb070d774e82465b191a6
  - swipe-local:web-r25tags1r1: sha256:1eae8040dce090b33020e11e74a688177ecfb63d178aac933b43b0c7eff20c18
  - swipe-local:workers-r25tags1r1: sha256:300ad1e153d54555dd3b399194b292f25fb46b512355d3c8179d483e435e041a
  - swipe-local:0.36.0-intelligence-r24quote4fix2: sha256:9914975ae133b4b348cc55fe87d84472a4045722f5ff969cd029128cfc55a274
  - swipe-local:web-r24quote4fix2: sha256:e58b59b65e947aa2971de46d3de2aa1f11503bf4e3f81456513c8982017ad17c
  - swipe-local:workers-r24quote4fix2: sha256:cbaa768a572ef99994ff20afb1f761ee60fe7303b1732cdac68d51fbfecb1233
- Public HTTPS and production health reverified before commit.
- Next: manual tag editor validation when convenient.
- GitHub Actions remain manual-dispatch only.


## Current checkpoint (2026-12-16) - r24quote4fix2

- Repository: TheCuriousProcrastinator/Swipe; default main, active swipe/cosmos. HEAD is the commit containing this checkpoint. Previous committed base: 2a773b644293abdddfcf04300fa4c4b204847e43. Ninja checkout remains authoritative. origin is read-only upstream; swipe is the fork push target. Karakeep 0.36.0 compatibility; no new release or tag.
- Production: swipe-local:0.36.0-intelligence-r24quote4fix2. Verified working rollback: swipe-local:0.36.0-intelligence-r24quote3. Retention registry reconciled; no images removed.
- Retained images:
  - swipe-local:0.36.0-intelligence-r24quote4fix2: sha256:9914975ae133b4b348cc55fe87d84472a4045722f5ff969cd029128cfc55a274
  - swipe-local:web-r24quote4fix2: sha256:e58b59b65e947aa2971de46d3de2aa1f11503bf4e3f81456513c8982017ad17c
  - swipe-local:workers-r24quote4fix2: sha256:cbaa768a572ef99994ff20afb1f761ee60fe7303b1732cdac68d51fbfecb1233
  - swipe-local:0.36.0-intelligence-r24quote3: sha256:2e5a8dd98cc5c9c05dd072b74336b6660f49781b896b3222869ae1be4c2dcfd3
  - swipe-local:web-r24quote3: sha256:ba670a3450a4806cf01aecd8cf88e5e3adecaf36407951d31293543e4886b9ea
  - swipe-local:workers-r24quote3: sha256:0ae2b4de46faa7687162cbbc2f582d2fd481502792c6d797b48daa75c2fbfbd5
- Verified rollback checkpoint: /Volumes/Alex SSD/swipe/.rollback/20261216-102732-r24quote4fix2.
- Accumulated changes: structured X/Twitter content cards without engagement counters or paid API dependencies; local media capture with fallback; improved social display titles; editorial quote cards, explicit note/quote selection, separate attribution, conservative legacy quotation recognition and display-only punctuation handling.
- Additive migrations 0106_swipe_tweet_data and 0107_swipe_quote_style. Existing text and stored tweet data preserved.
- r24quote4fix1 caused a gallery SSR crash because the editor invoked legacyQuotation on non-text bookmarks. Fixed through input validation and a bookmark-type guard. Added parser regression tests.
- Automated validation on Ninja: 1,337 TypeScript tests, 40 Python tests, seven typechecks, web/worker/ARM64 semantic builds, CSS punctuation verification, semantic and ffprobe smoke tests, native adapter self-test, exact builder-source verification, database integrity and migration idempotence. All passed.
- Compiled authenticated gallery SSR passed with attributed and anonymous quotes, explicit ordinary-note override, website, X post, video and image fixtures. The initial fixture startup failed because historical migration SQL files have root-only permissions. Rerunning with production privilege handling passed. The standalone validation installer is swipe-r24quote4fix2-validate.py, SHA256 2f53f4a492d1d0e3a939bf9d8bd07335dd2940766c39f589690a1e1645748f41. The full runtime fixture is in that installer, not a repository test command.
- Production deployment and HTTPS passed. User screenshot confirms working mixed gallery, consistent English/Russian quote styling and separate Seth Godin attribution.
- Outstanding: broader manual social capture, media playback, quote editing and inherited UI regressions remain deferred. Preserve authenticated gallery SSR as a mandatory future deployment gate. No speculative changes or image cleanup.
- GitHub Actions remain manual-dispatch only. No workflow dispatch requested.


## Current checkpoint (2026-12-16) - r21quota1
- Repository TheCuriousProcrastinator/Swipe; active swipe/cosmos, default main. HEAD is the commit containing this checkpoint. Prior base a3c39023c1d1cc50f068ef3fcc2128bd27e6af62 (r20 development-pause documentation). Authoritative checkout on Ninja: $HOME/Documents/Vibe Coding/Swipe. origin is upstream/read-only; swipe is the fork push target. No release/tag; Karakeep 0.36.0 compatibility.
- Live swipe-local:0.36.0-intelligence-r21quota1 (sha256:8ddff2c3c1a0f49693275fafb2d6a9350f8fd7aa658bdf28e53ce9ce2c9f787e). Rollback swipe-local:0.36.0-intelligence-r20source1 (sha256:e509ddc932245336c6de0c84510b76cbdf3ed2513d96715a95fdfecbe77e9569). Verified retained builder IDs: swipe-local:web-r21quota1 (sha256:ba8d5c80785329ceefc3f64b27344a38ab6e80128b3d20e51220a715511cb2c9); swipe-local:workers-r21quota1 (sha256:cc5fabf4919f8631bfe3dfb8bc2ed304dbd22c766c510a4ba770f5222147e45b); swipe-local:web-r20source1 (sha256:339fbb7e9e58171df64c2b16ccf62e5dcafda7e124f79b8eb7f88f4fb93b2d39); swipe-local:workers-r20source1 (sha256:545212a99abd09887a67ec5e5b3ffcb9422cdd643adb61e7494a8001f0ec911f). Cold rollback checkpoint: /Volumes/Alex SSD/swipe/.rollback/20261215-202137-r21quota1. Public HTTPS, live container health and retention verified before commit.
- r21 is a targeted exception to the development pause: AI Usage Limits in Settings > Intelligence. Defaults 5% weekly and 10% session remaining; adjustable sliders 0-50 in 5-point increments, explicit Save/Discard, server accepts integer reserves in 0-50. Both manual and automatic image intelligence and native Source Discovery share the current owner-scoped reserve check. Dispatch only above both reserves; missing/invalid settings or unknown allowance fail closed. No change to provider, models, automatic-analysis opt-in, backup or SSD guards, cooldowns, request accounting or no-retry policies. Settings changes do not require a restart; existing cooldown can delay dispatch.
- Additive migration 0105_swipe_ai_allowance stores owner limits and the last observed shared-account allowance (not live usage). Existing rows are untouched; no new network listener or credentials. Host CLI quota-observe reads current settings and stores bounded observation without credentials, image data or private notes. Image preview explains automatic-disabled status and recent allowance deferrals; source preview reports recent allowance deferrals; stale observations are not presented as current blockers. Settings report last check time, not Swipe-only usage.
- Main r21 sources: packages/db/schema.ts, drizzle/0105_swipe_ai_allowance.sql and journal; packages/shared-server/src/swipeAllowance.ts; packages/shared/swipe/allowanceWaitReason.ts; packages/trpc/routers/swipeIntelligence.ts; apps/web/components/settings/AISettings.tsx and intelligence/source previews; apps/workers/scripts/swipeIntelligence.ts and swipe-hermes/runner.py, with associated tests.
- Local automated validation: user reported PASS for r21 installer on Ninja. Installer gates require six package Vitest suites, seven typechecks, web/worker/ARM64 semantic image builds, semantic and ffprobe smoke, exact builder-source checks, host runner/scheduler/source-research unittest suite and native adapter self-test before deployment. Disposable migration requires integrity/FK checks, preserved user/bookmark counts and 5/10 defaults; live table and CLI compatibility checked. Exact planned bytes, retained builders, migration presence, verified rollback and public health reconfirmed at commit. Detailed test output/counts not supplied for r21; no manual pass inferred. Prior r20 automated baseline was 1,302 tests.
- Development remains paused after this targeted settings change. Outstanding manual validation: save/refresh slider settings, boundary/cooldown behavior through UI, queue explanations and end-to-end Source Discovery, plus earlier deferred regressions. No additional feature development or cleanup authorized. Future ideas remain in the historical pause note, unprioritized. Normal local build/test gate applies when development resumes; GitHub Actions manual-dispatch only.

## Historical checkpoints (superseded where inconsistent)

## Development pause - 2026-12-15

- Development intentionally paused by Alex.
- Stable checkpoint: r20source1, commit 1db32a62.
- All 1,302 automated tests passed on Ninja.
- Production and retention verified; r19source1 is the rollback.
- Manual validation remains deferred, not passed.
- No further implementation is authorized until development resumes.
- Future ideas, not prioritized or approved for implementation:
  - Rediscovery of saved inspiration.
  - Visual similarity search.
  - Idea Lab.
  - Moodboard Canvas.
  - Extended AI intelligence for websites, PDFs and text.
  - Browser extension redesign.
- On resumption, verify repository and production state before changing anything.
- No automatic GitHub Actions, rebuild or deployment for this documentation-only checkpoint.

## Current checkpoint (2026-12-15) - r20source1
- Repository TheCuriousProcrastinator/Swipe; default main, active swipe/cosmos. HEAD is the commit containing this checkpoint. Authoritative checkout on Ninja: $HOME/Documents/Vibe Coding/Swipe. origin is upstream/read-only; swipe is the fork push target. No release/tag; Karakeep 0.36.0 compatibility. Prior committed base ee154ec9b0d496c19200c8a38f131cc73daa57b9.
- Live swipe-local:0.36.0-intelligence-r20source1 (sha256:e509ddc932245336c6de0c84510b76cbdf3ed2513d96715a95fdfecbe77e9569). Rollback swipe-local:0.36.0-intelligence-r19source1 (sha256:88dbb23ae8cf56f7abf006e57f8d447001a919d35228c77afe462eaf9d5bb5f7). Retained builders: swipe-local:web-r20source1 (sha256:339fbb7e9e58171df64c2b16ccf62e5dcafda7e124f79b8eb7f88f4fb93b2d39); swipe-local:workers-r20source1 (sha256:545212a99abd09887a67ec5e5b3ffcb9422cdd643adb61e7494a8001f0ec911f); swipe-local:web-r19source1 (sha256:1c2f5421f80c9e2509708bc234dc1b73554a777b28e25f13ccda5b7d707dc5bd); swipe-local:workers-r19source1 (sha256:60d38a21d7e2b6d035ad550173ddf6b188fcc2b163b86bca25d4d98402a92f06). Verified rollback DB at /Volumes/Alex SSD/swipe/.rollback/20261215-192546-r20source1. The public HTTPS endpoint returned 200 after a transient post-deploy timeout. Retention state ~/.swipe-image-retention/state.json reconciled; r18social4 images deliberately left intact. Do not prune unrelated images, data, or global cache. Scheduler enabled at deployment.
- Accumulated r14-r19: website preview/cover and icon handling, link card layout, stored-image clipboard and bulk ZIP download, font capture/preview/search, Apify social archives and explicit queue/capture behavior, and manual Google Vision source evidence. Migrations 0103 and 0104 were deployed before r20; r20 adds no migration. Preserve these features and existing image intelligence, capture, search and backup behavior.
- r20 replaces new Vision source-discovery requests with explicit owner-reviewed public text research (recognized text or description suggested, max 1000 characters). Existing Vision evidence remains historical and unverified. Native Codex Responses web search through existing Hermes openai-codex authentication, gpt-6.1-sol; no paid fallback, no image/private notes submitted. Existing per-month 900-request ledger, one request per asset, single-owner/current-asset checks, no automatic retry of uncertain work. Citation-derived candidate links and research summary are stored separately; no automatic attribution or image-match claim. Queued work expires after 24h or month rollover; running after 5m. Scheduler checks explicit research before ordinary automatic image analysis; same runner/backup locks, SSD guard, reserved backup window and account-wide weekly >91% / session >15% allowance checks. Existing image AI remains unchanged.
- Main r20 sources: apps/web/app/api/swipe-source, apps/web/components/dashboard/preview/SourceDiscoverySection.tsx, packages/shared/swipe/sourceResearch.ts, packages/shared-server/src/sourceResearchStore.ts, apps/workers/scripts/swipeIntelligence.ts and apps/workers/scripts/swipe-hermes/{runner,scheduler,native_search_worker,source_research}.py. No new listener or credentials. Existing schema reused.
- Local automated validation: final fixed2 installer on Ninja passed 1,265 Vitest tests (web 245, shared 236, tRPC 588, API 11, shared-server 10, workers 175), 37 Python tests, all seven package typechecks, web/worker/ARM64 swipe_semantic builds, semantic runtime and ffprobe smoke, native adapter self-test, exact builder-source comparisons, cold backup SQLite quick_check, deployed container health and CLI compatibility. Earlier scheduler test fixture failures corrected before final pass. Independent native search probe returned two cited Ketone-IQ candidate pages; not original-source verification. Final retention reconciliation and public HTTPS passed; exact changed application files and host payload verified again before commit without rebuilding.
- Outstanding manual validation: end-to-end Source Discovery through the deployed UI, result persistence and links, earlier deferred website/font/social/capture and broader UI regressions. User authorized commit without waiting for these checks. No manual pass claimed. Next: test real source research when subscription allowance permits, inspect actual user-reported friction only, and handle any targeted image cleanup separately. No automatic Actions; workflows unchanged from the manual-dispatch-only checkpoint. Normal build/test validation remains local.

## Historical checkpoints (superseded where inconsistent)

## Current checkpoint (2026-12-14)
- Repository: TheCuriousProcrastinator/Swipe; default branch main; active branch swipe/cosmos. r13a-r13f toolbar and navigation refinement on top of 5ee4fa40a08723431b097c44c24473f3b5917290. HEAD is the commit containing this handoff; verify branch and remote before resuming. No new release/tag; Karakeep v0.36.0 compatibility.
- Authoritative local checkout on Ninja: $HOME/Documents/Vibe Coding/Swipe. origin is the read-only upstream; swipe is the fork/push target. Production Compose directory /Volumes/Alex SSD/swipe; SSD UUID F89D5319-BB31-4778-86FC-52E0F25946D1. Existing .env and compose files are authoritative; never expose secrets or start with absent SSD.
- Live image swipe-local:0.36.0-intelligence-r13toolbar6 (image ID sha256:9589283a1e1923a4b8bf81a3b59339b58a96b158b562c1be7be048e0546e9201). Immediate rollback image swipe-local:0.36.0-intelligence-r13toolbar5 (image ID sha256:2757ec4592461b2ac91ff3aa64e9a478601fee6337edbd2f8c105996dd10a288). Retain validated builders swipe-local:web-r13toolbar6 (sha256:eaedd4248e6bee3c512ab26c307027231dc448e711e46ac6a8409fc94d39f9f4) and swipe-local:workers-r13toolbar6 (sha256:79b959f6cb6b1258f60790144cfa30bed3f097fa3878aca8610474174cea4a97). Web container swipe-web-1, loopback 3300, public https://swipe.z11017245.uk. Separate Chrome and Meilisearch unchanged. Previous rollback details below are historical. Do not remove current rollback or builders.

## Latest increment - r13a-r13f toolbar refinement (r13toolbar6)
- Global Add in header next to profile; search field keeps Words/Meaning/Both selector; theme moved to profile. Add remains available on non-grid views, with safe default target and existing writable collection/tag/favourite/archive context; Cmd+E capture retained. Existing inline capture preference preserved.
- Shared page headers and context-specific empty states; compact Tags actions and consistent title/action placement. Collection and tag identities retained; extended metadata scrolls separately. Search result count and filters inline on wide screens; nonredundant applied chips on a separate scrolling row; advanced search remains editable. Shared sort menu with relevance only when supported, preserving semantic mode restrictions and independent gallery/search order.
- Compact sticky contextual headers on desktop; release when viewport is short or row wraps. Solid background and scroll separator; r13f preserves the original 1rem top inset, masks the gap above the header and adjusts scroll padding for focused content. No animations or new database migrations. Global header and collection browsing preserved. Host runner image pin matches live image.
- User reported visual pass for r13f. The installer gates deployment on builds, host tests, four package regression suites/typechecks, source equality, offline semantic smoke, cold SQLite backup, healthy live web/HTTPS and inventory. Full installer log was not supplied. At commit, exact final patch reconstructed read-only from the previous committed source and matched to local files and retained builders; runner/scheduler tests, web/shared/tRPC/worker Vitest and typechecks, offline normalized-vector/ranking smoke, live image health, public HTTPS and scheduler registration rechecked on Ninja. Existing successful deployment reused; no new build or deploy needed at commit. No automatic Actions triggers permitted. No test counts inferred from missing logs.
- Inherited Android, Chrome, CI, CLI, Docker, extension, iOS, MCP and SDK workflows changed to manual dispatch only on swipe/cosmos; Pullfrog already manual. Job bodies unchanged. YAML event checks passed locally; no workflows dispatched. Inherited publishing jobs have not been adapted or validated for manual releases; use the local release workflow instead. The default main branch is untouched.
- Broader mobile, keyboard/focus, capture-target, all search combinations and tag merging manual regression checks remain unrecorded, not claimed passed. No release/tag. Next: address actual reported friction only. Preserve existing scheduler and backup guards; image cleanup is separate work and not part of this commit.

## Latest increment - r12.4 web branding (r12icon1)
- Replaced the inherited Karakeep favicon with the monochrome Swipe stacked-card mark, matching multi-size ICO, web app PNGs and 180px Apple icon. Versioned icon URLs (`v=swipe1`) reduce stale browser cache. Manifest uses Swipe name and description; removed obsolete upstream screenshots. Host runner image pin updated. No new schema migration or search changes.
- User reported successful execution of swipe-r12-favicon-fixed.sh on Ninja. That script gates deployment on host Python tests, web/shared/tRPC/worker regression suites and typechecks, builders, final AIO, offline semantic smoke test, exact source comparison, cold backup, health and served assets, and scheduler restoration. Full latest test log was not supplied; user-reported pass recorded without inventing test counts. At commit, exact source correspondence with builders, live public assets, Apple icon dimensions, manifest and healthy production independently rechecked on Ninja. Manual browser cache/home-screen appearance and prior deferred manual tests remain unrecorded.
- Previous commit cf8368ee035a208788bee83d5a9639f32edc2c38 verified on GitHub; zero push workflow runs observed. Previous cleanup removed 15 obsolete Swipe tags, with 26.4 GB Docker image storage afterwards; Mac free space unchanged at that audit. No additional image cleanup in this increment.
- No release/tag. Further work only on actual user-reported friction; performance and mobile work remain deferred.

## Latest increment - r12.10 search and bulk action refinement (r12bulk2)
- Search: explicit tagged/untagged and collected/uncollected, multi-select named tags/collections, notes, favorites, archive, dates (UTC), source, URL and link status; removable applied chips and reset. Words/Meaning/Both labels; filter-only searches avoid embeddings, and date sorting remains limited to supported modes. Preserve advanced Boolean and negative syntax. Empty structured results shortcut retains API validation after correcting the initial regression.
- Compact, elevated filter popovers with shared appearance, improved segment contrast, fixed status rows and scrolling lists, conditional date-range fields, duplicate sort control removed where redundant. Corrected inherited dark ghost hover overriding active content-type fill. User confirmed the hover fix passed.
- Bulk actions: only show website-specific actions when links selected, accurate mixed-selection counts. Removed explicit full-page offline-copy request from bulk toolbar and website view menu. Refresh, ordinary archive, existing saved page views, PDF/video actions and existing data retained. No database migration or additional cloud AI. Host runner image pin updated.
- Final commit gate on Ninja: exact source comparison with final web/worker builders, healthy live r12bulk2 image and HTTPS, host runner/scheduler suites, web/shared/tRPC/worker regression suites and four typechecks, bundled offline semantic smoke under 512 MiB. All passed before commit. Existing successful deployment reused; no new build at commit. Full earlier deployment log not provided; do not invent its test count. Initial failed search regression and lock contention were addressed before final validated checkpoint. Broader manual search/relevance, mixed selection, mobile and offline-copy menu appearance checks not recorded as passed.
- No release/tag. Executable checkpoint committed and pushed as `ebbeeca3f56a9ced8d0692d34f49e55ffa149afb`; remote branch independently verified, with zero push workflow runs. Continue only on actual user-reported friction. Preserve rollback, current builders, scheduler and backup guards.

## Completed storage cleanup (2026-12-13, after r12.10 commit)
- Targeted cleanup on Ninja completed successfully at approximately 20:14 EST. Verified rollback checkpoint `/Volumes/Alex SSD/swipe/.rollback/20261213-201053` before deletion. Removed 21 obsolete Swipe image tags, retaining the live image, immediate rollback and both validated builders listed in Current checkpoint. Rollback image ID observed with prefix `570b1cc81ee2`.
- Physical Mac free storage increased from 51.0 GiB to 57.17 GiB (6.17 GiB recovered). Docker-wide image storage decreased from 37.05 GB to 26.15 GB; image count decreased from 42 to 21, with 15 active images retained. Docker-wide reclaimable images now 3.505 GB. Build cache remains 24.12 GB, of which 15.48 GB was reclaimable at the audit; leave it intact unless separately authorized. These are point-in-time figures, not guaranteed future savings.
- No containers, volumes, backups or global build cache removed. Scheduler settings unchanged. Older historical image references below do not imply those tags are still present. No further cleanup or performance work needed absent measured problems. Manual validation remains deferred as documented above.

## Implemented
- Existing image-first masonry, compact navigation/collapsible sidebar, global header capture, collection gallery/covers/hierarchy, manual and smart collections, batch images/PDF capture (up to 20), shared tags/collection, partial-failure and uncertain-create safeguards, bulk organization, immersive image viewer, keyboard navigation, formatted Markdown notes, compact palettes and collapsible Intelligence remain intact.
- Search filters preserve tags, collections, types, favorites/archive, notes and query syntax. AI descriptions, keywords, creative insights and recognized text are searchable separately from personal tags; explicit keyword edits and promotion remain available. Local OKLab palette extraction (0099) and image intelligence (0100) use asset identity guards. Dedicated color search not implemented by decision.
- r10f.2: launchd single-job scheduler local.ninja.swipe-intelligence (gui/501), 60-second ticks; idle does not query quota; backup-reserved window 03:40-07:00; host pause does not interrupt active work. Shared locks with backup and runner; uncertain dispatch never retried automatically. Quota/unknown cooldown 900 seconds, other failures 300 seconds. Host state ~/.swipe-intelligence, runner lock ~/.swipe-intelligence.lock, backup lock ~/.ninja-backup/state/run.lock and recovery journal ~/.ninja-backup/state/restart-journal.json. Keep locks and backup window safeguards intact.
- r10f.3a/b: migration 0101 adds per-owner automatic image analysis opt-in, default false. Intelligence entry always visible; settings show queue state, local provider/privacy, collapsed advanced legacy settings. Counts scope to current active images. Worker verifies exact current asset/owner before cloud dispatch, and rechecks opt-in before dispatch. Single active owner guard. Paused account may still explicitly request individual analysis.
- r10f.3c: migration 0102 adds manual request flag, default false. Explicit analyze/retry, confirmation for uncertain work; manual requests prioritized even when auto is off, successful metadata cannot be overwritten through requestAnalysis. No automatic uncertain retry. No new database migration in r10h.1.
- Image AI remains GPT-6.2 Sol via existing Hermes openai-codex authentication on the Mac host, revision prefix 750c82d8c6ea, fixed image-only prompt; no paid fallback, copied credentials, additional listener or personal tags/notes in prompts. Dispatch requires verified shared account weekly remaining >91% AND session >15%; unknown quota fails closed. These are account-wide rounded guards, not a precise Swipe usage meter. Legacy auto-tagging disabled. Host runtime image identity pin must follow deployment.
- r10h.1: local image semantic/hybrid discovery. Keyword search remains available. Hybrid default in web when local semantic is enabled; image-only semantic candidates use existing derived descriptions, creative insights and keywords; recognized text remains keyword-searchable. Local MiniLM-L6-v2 quantized ARM64 ONNX, 384-dimensional normalized vectors, in-memory caching and bounded on-demand subprocess; no persistent service, new DB schema or Hermes usage. Initial limit 1000 matching analyzed images; keyword fallback for hybrid when unavailable. Inspect actual implementation before changing it. Model revision 5641a7880f40ebf4035d05e60c5f9b7a9c272c84 and model SHA256 4278337fd0ff3c68bfb6291042cad8ab363e1d9fbc43dcb499fe91c871902474. Dedicated Docker target swipe_semantic, SWIPE_LOCAL_SEMANTIC=true; Python 3.12 Bookworm pinned to sha256:44cf1793efa7c7a476bb0f2cff81443f4a072c90c1cb127e2924933daa3e8c64. AIO base observed Bookworm glibc 2.36; avoid copying newer glibc-dependent Python into it. Explicit encoder/model permissions for UID 1000. ARM64 target only, not a general cross-platform release.

## Sources and operation
- UI: apps/web/components/dashboard/{bookmarks,lists,preview,search,tags}, apps/web/lib/hooks/bookmark-search.ts, apps/web/app/dashboard/search/page.tsx, apps/web/components/settings/AISettings.tsx.
- Contracts: packages/shared/swipe/{palette,intelligence,searchContent}.ts, packages/db/schema.ts and migrations 0099-0102, packages/shared/config.ts and packages/shared/types/config.ts, packages/trpc/routers/{bookmarks,swipeIntelligence}.ts. Semantic implementation/tests packages/trpc/lib/swipeSemantic{,.test}.ts; encoder docker/swipe-semantic/embed.py and docker/Dockerfile.
- Workers: apps/workers/workers/swipe/{intelligenceStore,libraryInventory}.ts, apps/workers/scripts/swipeIntelligence.ts, assetPreprocessing/imagePalette.ts, assetPreprocessing/paletteFromImage.ts, searchWorker.ts, inference/inferenceWorker.ts. Host CLI apps/workers/scripts/swipe-hermes/{runner,scheduler,vision_worker}.py and runner_test.py/scheduler_test.py. Verify source before using commands. Do not repeat already completed library backfill. Scheduler enabled but account auto opt-in false; manual queued requests still subject to guards. Avoid direct host DB writes.

## Local validation and live evidence
- r10f.1 previously committed: 210 automated tests, all typechecks and builders, deployed and completed image backfill. r10f.3c: 240 tests, all typechecks/builds, migration 0102 on actual DB copy and idempotence; prior 0101 validated similarly. Existing analyses, tags and opt-in preserved. Both migrations additive. Live manual cloud dispatch remains untested because weekly allowance observed at 91% (session 99%).
- r10h.1 final verified repair, Dec 13 18:46 EST: 244/244 tests (7 runner, 24 scheduler, 160 web, 25 shared, 15 tRPC, 13 worker). All four TypeScript checks, web/worker builders and full swipe_semantic AIO build passed; exact source comparison passed. Type/schema and glibc incompatibilities fixed, and permission correction proven in disposable image before final build. Actual bundled encoder tested offline under 512 MiB as UID 1000, normalized vectors and synthetic ranking passed; disposable Node-to-Python test 151 ms. Production cold SQLite backup, deployment health/HTTPS, Hermes and CLI, scheduler restoration passed. No automatic GitHub Actions invoked during development. Production config/manifest/platform digests recorded in the validation log; live ID above. Latest builders observed IDs web sha256:92a268096939cf99001927b8339e48174c171a461413860afb2af79c7128356e and workers sha256:ea28bf2bfcbf4239a03b8854254eaf34a3926db2f653b3b9ecb50027100125a8.
- Local read-only benchmark: 27 analyzed images, MiniLM startup 58 ms, warm median query 0.9 ms (model-only), peak RSS 101.8 MiB; synthetic top-1 4/6, top-3 6/6. Actual library relevance mixed; no claim that deployed end-to-end search relevance or latency passed manual validation.
- Performance audit Dec 13 18:53 EST: 33 bookmarks (all active), 27 analyzed images/palettes, 1 owner, no running/failed/eligible analysis at deployment; scheduler enabled and idle at audit, web healthy, no restarts/OOM. Snapshot of container memory: web 320.6 MiB, Meili 276.9 MiB, Chrome 155.9 MiB; Docker VM available ~8 GiB. SQLite metadata read 0.06-0.14 ms; local health HTTP 5-7 ms, public 101-115 ms; Meili engine 0-11 ms on small library. No server-side bottleneck demonstrated. Internal free 59.89 GiB; Docker-wide reclaimable images 7.191 GB and build cache 4.775 GB, overlapping layers possible; not Swipe-only. No browser rendering, thumbnail or large-library profiling performed.
- r12.1a capture polish was proposed but the later audit showed neither source changes nor deployment; excluded from this commit. User skipped mobile improvements and both conceptual/visual similar-image features. Dedicated color search, detailed usage dashboard, non-image AI, auto rediscovery are deferred/skipped. Pause reason reporting and broader manual checks remain outstanding. Manual testing of search quality, UI, capture/bulk, mobile, live AI dispatch and backup restore deferred/unrecorded, not passed. No claim of new manual testing.

## Next steps and storage
- User authorized commit/push and targeted obsolete Swipe image cleanup after verification. Keep current image, immediate rollback, latest tested builders, all container-referenced images and any incomplete deployment assets. Do not delete data, volumes, backups, or unrelated images; do not globally prune build cache without separate approval. Older rollback backups may no longer have their original image after cleanup. The latest cleanup is verified by the local output recorded above; re-inventory before any future removal.
- Pause additional performance work until real library growth or measured problems. Resume with user-prioritized friction, rather than speculative features. Verify actual deployment and uncommitted state before making changes.

## Development rules
- Fetch origin and swipe, verify branch/HEAD/status; local checkout authoritative for uncommitted work. Stop for unrelated changes; no automatic reset/stash/merge. GitHub read-only until exact local build/test gate and authorization. Commit exact tested sources from Ninja, not reconstructed API edits; use Git bundle to Alex if Ninja cannot authenticate. Push only swipe/cosmos; verify remote HEAD and clean checkout. Documentation-only handoff updates do not reopen build gate.
- Normal validation local, using existing test/build commands. Use --target swipe_semantic for current ARM64 live build, keep backup/SSD guards, prove offline runtime and exact changed-file correspondence, verify production health; leave app running. No automatic CI on push, PR or tags. Repository Actions previously disabled; prior commit had zero push runs. Current setting not independently reverified. Never enable or trigger Actions; manual workflow_dispatch only by explicit request. Use [skip ci] as extra protection. Do not publish releases/tags without explicit authorization.

## 2026-12-18 - r30quicktags7fix1

- Branch: swipe/cosmos
- Base: ce6a2c4bde371ff1ee1a7a57ae46f8ea9b0b038d
- Active deployment: r30quicktags7fix1
- Added manual quick tagging, autocomplete, recent tags,
  bulk tagging, keyboard navigation and Undo.
- Refined toolbar alignment, popover animation,
  optimistic updates and natural sizing.
- Local automated validation and deployment passed,
  as confirmed by Alex.
- Final manual visual verification not recorded.
- Next: monitor tagging UX and address confirmed issues.
- No automatic GitHub Actions requested.

## 2026-12-20 - r32videocover1fix3

- Branch: swipe/cosmos.
- Active deployment: r32videocover1fix3.
- Native MP4/MOV uploads, video metadata, portrait masonry,
  playback, video filtering and batch upload progress.
- Direct Caddy HTTPS endpoint: https://swipe-direct.z11017245.uk.
- Production upload limit: 250 MiB.
- Custom video thumbnails: current frame, uploaded image,
  reset to automatic.
- Fixed incorrect selected-frame extraction using browser
  Canvas capture, preserving aspect ratio.
- Local deployment validation and selected-frame manual
  acceptance confirmed by Alex.
- Other manual regression results not recorded.
- Deferred: interactive thumbnail cropping, linked-video
  masonry improvements and global upload progress.
- No automatic GitHub Actions requested.

## Authoritative deployment reference - 2026-12-20

### Repository and environments

- GitHub: TheCuriousProcrastinator/Swipe.
- Development branch: swipe/cosmos.
- Application checkpoint: 615799578342e8454ef50948074a9d8242413acb.
- Development and production host: Ninja.local (ARM64 Mac).
- Local checkout: ~/Documents/Vibe Coding/Swipe.
- origin is the upstream remote; swipe is the publishing remote.
- Production directory: /Volumes/Alex SSD/swipe.
- Production database: data/db.db within that directory.
- Production container: swipe-web-1.
- Current deployment: r32videocover1fix3.
- Retained rollback: r32videocover1fix2.

### Deployment installer

The established deployment method is a versioned Python installer
executed on Ninja through the image-retention wrapper.

Wrapper:
~/.local/bin/swipe-deploy-retention.py

Known-good installer template:
/tmp/swipe-r32videocover1fix3-deploy.py

The installer was also downloaded to Alex's Mac.
Do not assume /tmp survives a reboot.
A durable reference copy is preserved under
~/.local/share/swipe-deployment/installers/.

Standard deployment from Alex's Mac:

    FILE="$HOME/Downloads/<candidate>-deploy.py"
    [ -f "$FILE" ] || FILE="$HOME/Downloads/Code/<candidate>-deploy.py"
    scp "$FILE" Ninja.local:/tmp/ &&
    ssh -t Ninja.local 'python3 -B "$HOME/.local/bin/swipe-deploy-retention.py" --deploy /tmp/<candidate>-deploy.py' &&
    open https://swipe-direct.z11017245.uk

Inspect the exact previous installer and current source before
constructing a new installer. Do not invent deployment procedures.

### Installer requirements

- Fetch origin and swipe; verify branch and expected HEAD.
- Verify exact baseline source hashes and changed-file manifest.
- Reject unrelated changes and staged changes.
- Preserve intentional development changes.
- Verify SSD UUID F89D5319-BB31-4778-86FC-52E0F25946D1.
- Verify SSD mount point, production DB and backup recovery state.
- Deployment window: 07:00-23:31 Ninja local time.
- Verify live image and dependency containers.
- Build web_builder, workers_builder and swipe_semantic targets
  using docker/Dockerfile.
- Verify builder source hashes match local candidate files.
- Run existing Vitest suites and package typechecks.
- Run semantic embedding and ffprobe runtime smoke tests.
- Test migration idempotence against a temporary database copy.
- Acquire deployment and backup locks before production changes.
- Pause the Hermes scheduler during deployment.
- Run Python regression tests and native search worker self-test.
- Create a cold rollback copy and verify SQLite integrity.
- Update production image pin and Hermes runner image pin.
- Start the validated image and verify container health,
  database integrity, dependencies and both HTTPS endpoints.
- Restore previous image/configuration on deployment failure.
- Resume scheduler only when safe.
- Never commit or push before successful local validation.

The existing rollback procedure restores the previous image and
configuration. Do not assume it automatically restores the DB
after a failed migration; inspect migration compatibility.

### Image retention

Inspect status with:

    python3 -B ~/.local/bin/swipe-deploy-retention.py --status

Image naming:

    swipe-local:0.36.0-intelligence-<candidate>
    swipe-local:web-<candidate>
    swipe-local:workers-<candidate>

The wrapper reads literal OLD, NEW, WEB and WORKERS constants
from the installer. Preserve this interface.

New candidate tags must not already exist when the retention
wrapper starts deployment.

The wrapper verifies current and previous image identities,
validates rollback artifacts and removes only displaced,
unreferenced image tags after successful deployment.

Retention state:
~/.swipe-image-retention/state.json

Deployment/backup locks:
~/.swipe-intelligence.lock
~/.ninja-backup/state/run.lock

Hermes runner:
apps/workers/scripts/swipe-hermes/runner.py

Production rollback directory:
/Volumes/Alex SSD/swipe/.rollback/

Never automatically prune Docker images or build caches.
Failed candidate images may remain. Check storage before builds.

### Networking and upload configuration

Existing Cloudflare Tunnel endpoint:
https://swipe.z11017245.uk

Direct Caddy endpoint:
https://swipe-direct.z11017245.uk

Use the direct endpoint for large video uploads to bypass
Cloudflare proxy request-size restrictions.

Direct endpoint infrastructure:
- Cloudflare DNS-only A record for swipe-direct.
- Existing Caddy container: caddy-jellyfin.
- Caddyfile: ~/caddy-jellyfin/Caddyfile.
- Router forwards public TCP 443 to Ninja's mapped port 8443.
- Caddy reverse proxy target: host.docker.internal:3300.
- Swipe host port: 127.0.0.1:3300.
- ACME TLS-ALPN challenge; HTTP challenge disabled.
- Existing Jellyfin and Immich Caddy routes remain unchanged.
- Direct endpoint uses a valid Let's Encrypt certificate.
- Direct endpoint bypasses Cloudflare proxy security features.
- Independent cellular-network testing was not recorded.

Production upload limit:
- MAX_ASSET_SIZE_MB=250 in production .env.
- docker-compose.yml explicitly forwards MAX_ASSET_SIZE_MB
  into the web container environment.
- Changing .env alone is insufficient.
- Preserve both settings during subsequent deployments.
- Large upload success confirmed manually.
- Peak memory consumption for maximum-size uploads unverified.

### Thumbnail debugging lessons

The original custom thumbnail implementation used video.currentTime
and server-side FFmpeg seeking. It returned success but the stored
thumbnail still showed the wrong frame.

Database inspection confirmed one assetScreenshot attachment.
Inspection of the actual stored PNG confirmed the incorrect frame.
Gallery rendering was not the demonstrated cause.

r32videocover1fix3 captures the displayed video frame using
browser Canvas and reuses the authenticated image replacement
operation. Selected-frame manual acceptance passed.

Do not revert to timestamp-only extraction for Use current frame
without demonstrating equivalent browser-visible frame accuracy.

### Publishing

Commit the exact locally validated source and update this handoff.
Push from Ninja to swipe HEAD:refs/heads/swipe/cosmos.
Fetch swipe and verify local and remote HEAD match.
Do not recreate locally tested files through GitHub APIs.
Do not automatically trigger GitHub Actions.
Documentation-only handoff changes do not require rebuilding.

## 2026-12-20 - r34tagscroll1

- Branch: swipe/cosmos.
- Active deployment: r34tagscroll1.
- Bulk tag toolbar uses outlined tag icon.
- Removed recent and collection-specific tag suggestions.
- Alphabetical tag catalog with scrolling and unlimited search results.
- Local Docker builds, 1,419 automated tests, type checks,
  migration integrity and deployment verification passed.
- Rollback: r33tagicon1.
- Manual tag-picker verification not recorded.
- Temporary video drag-and-drop issue resolved without code changes;
  root cause unconfirmed.
- Next: monitor tagging and native video upload behavior.
- No automatic GitHub Actions requested.

## 2026-12-20 - r36cleanicon1fix1

- Branch: swipe/cosmos.
- Active deployment: r36cleanicon1fix1.
- Added Clean as the fifth supported gallery layout.
- Clean is now the first menu option, using Lucide Square.
- Preserved Masonry geometry, corners and saved preferences.
- Retained Image icon for existing image-fit controls.
- Local validation: 1420 tests passed, all three Docker builds,
  TypeScript checks, migrations and deployment checks passed.
- Original Clean layout manually verified by Alex.
- Final icon and menu-order manual verification deferred.
- Rollback image: r35cleanview1.
- No automatic GitHub Actions requested.
- Next: address confirmed issues; alphabetical sorting deferred.

## 2026-12-20 - r37aireliability1fix1

- Branch: swipe/cosmos.
- Base: 6fbc776fec43220dcda6a85cb567973daa7ae7fd.
- Host-side AI compatibility update.
- Replaced fixed Hermes revision restriction with runtime compatibility checks.
- Installed Hermes revision: 364f6582025d4c9c85690e1030924699f175b02d.
- All 1,422 automated tests, three Docker builds, type checks,
  offline compatibility probes and migration validation passed locally.
- Existing r36 production application container retained.
- Live scheduler successfully resumed image analysis at 11:02:14 EST.
- Manual UI verification confirmed description, keywords,
  creative insight and recognized text.
- Outstanding: standalone SSH preflight FileNotFoundError.
- Original-source research live verification deferred.
- Next: investigate standalone preflight and improve AI health reporting.
- No automatic GitHub Actions requested.

## 2026-12-20 - Editorial inspector completion

- Branch: swipe/cosmos
- Base: f2c78928e9af44e410eee5e7ed2c18c96ba7708b
- Active deployment: r41editorialPolish1
- Version: 0.36.0
- Rollback image: r40imageStability1
- Completed editorial inspector redesign, compact metadata,
  scrollable notes, progressive disclosure, connected palette,
  accurate intelligence statuses and final typography polish.
- Image preview uses CSS-native fitting and independent
  viewport measurement to address layout vibration.
- All three local Docker builds passed.
- All 1425 automated tests and typechecks passed.
- Migration idempotence and collection/tag preservation passed.
- Production deployment and rollback verified.
- Alex approved image stability and final inspector appearance.
- Dedicated browser-level vibration regression test remains
  outstanding. Broader cross-browser testing deferred.
- Note length limit intentionally unchanged.
- Search-result preview keyboard navigation remains unresolved.
- Next: fix search navigation, then responsive inspector resizing
  and AI scheduler health reporting.
- No automatic GitHub Actions requested.


## 2026-12-20 - r42duplicate6

- Branch: swipe/cosmos
- Application version: 0.36.0
- Active deployment: r42duplicate6
- Rollback image: r42duplicate5
- Added global exact asset deduplication, historical
  fingerprinting and perceptual image comparison.
- Added upload result reporting, cancellation,
  byte-level progress and filename presentation fixes.
- Expanded file drop zone across main gallery content.
- Database snapshot comparison confirmed duplicate
  uploads preserve existing collection memberships,
  without creating additional Pieces or saved assets.
- All three Docker builds passed.
- 1401 application tests and 42 Hermes tests passed.
- Typechecks, migration idempotency, database integrity,
  semantic smoke tests and deployment verification passed.
- Manual full-content drop-zone testing pending.
- Historical unassociated video assets remain deferred.
- Next: verify drag-and-drop UX and monitor regressions.
- No automatic GitHub Actions requested.

## 2026-12-21 - r43social4fix1

- Branch: swipe/cosmos
- Active deployment: r43social4fix1
- Unified Instagram and YouTube social URL recognition.
- Restricted unnecessary social page archival and reader views.
- Corrected Instagram creator-based title resolution.
- Updated regression expectations for the new naming convention.
- Required local automated validation gated successful deployment.
- Live deployment health and exact source hashes verified.
- Manual Instagram title test PASS: Reel by @_kimekomi.
- Thumbnail and description preserved.
- Historical HTML and screenshot cleanup deferred.
- Comprehensive social capture, storage, URL variants and custom-title manual validation remain outstanding.
- No automatic GitHub Actions requested.
