# Elyndra consolidation implementation plan

> Execution: Main model implements sequentially; one bounded independent review after validation.

**Goal:** Provide one canonical local project at `F:\Elyndra`, including all known local source, saves and recovery evidence.
**Architecture:** Reuse the existing v0.61.9 feature history (b0e747b), which descends from remote main (2a0e7e1). Preserve historical and private material in an ignored `.local-data` directory, outside runtime artifacts.
**Tech Stack:** Existing browser JavaScript runtime, Node tests, Python hash verification, Git.
**Spec:** User request: 把全部整合成一個Elyndra; scope is the two discussed source trees plus the discovered Elyndra-save directory.

## Global constraints
- Preserve all source directories and exact archived file bytes; no deletion, publication, paid API or browser-profile import.
- Do not replay obsolete recovered patches over newer committed code.
- Keep remote main unchanged; make canonical local main after validation.
- Historical recovery limitations and unverified browser/AI/save compatibility remain explicit.

## Review focus
- Archive is ignored and excluded from the allowlisted Pages artifact.
- Every archived file matches its source SHA-256; unstable files must be reported.
- Upload source equals selected Git revision after CRLF normalization.
- No exclusive recovered runtime change is discarded.
- Local main and remote main are explicitly distinguished.

## Tasks
- [x] 1. Clone authoritative Git history, compare all active files, identify base and conflicts.
- [x] 2. Copy all recovered/upload material and downloaded saves into ignored local archive; generate and independently verify per-file hashes. Preserve originals.
- [x] 3. Add canonical-entry documentation and current version; run full tests, i18n scan, cache contract and Pages build/exclusion checks.
- [x] 4. Review evidence; commit documentation; fast-forward local main to validated integration and record remaining limitations.

## Decisions and evidence
- Remote feature b0e747b contains all 479 upload source files exactly after CRLF normalization, with no missing files.
- Recovered active source differs from remote main only in the workflow badge check (v0.61.3 -> v0.61.7) after newline normalization; this correction is preserved by the feature v0.61.9 check.
- Existing broken worktree pointer is archived, never installed as the canonical `.git`.
- All raw browser/IndexedDB material remains private archival data; copying does not prove save loading.

## Final validation
- 20,084 files / 2,755,787,300 bytes archived; complete source/archive path sets and both SHA-256 hashes rechecked: PASS.
- Node 24 suite: 1,201/1,201 PASS; syntax 200 files; i18n 627 keys; cache vs origin/main PASS.
- Pages artifact 218 files, private-data exclusions and local HTTP PASS; browser landing v0.61.9, no error logs.
- Independent Luna Max review: Git/runtime/artifact checks passed; document findings fixed and rechecked. Fixed-SHA checkout also added.
- Local main only; remote main and deployment unchanged. Original directories retained.
