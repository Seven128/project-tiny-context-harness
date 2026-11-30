# Optional Stitch adapter

Read this reference **only** when the user explicitly requests Stitch or retrieving historical Stitch designs. Once imported into the repository, local adopted sources are the active basis—remote Stitch projects remain provenance only and never overwrite local edits. Routine design, revision, and implementation do not require Stitch.

## 1. Connect and verify

- Endpoint: `https://stitch.googleapis.com/mcp` (Streamable HTTP) or official Stitch CLI / authenticated official website fallback. Reuse host secret storage (`X-Goog-Api-Key` or Google credentials); never print or store keys, tokens, or auth headers in prompts, files, or logs. `agents/openai.yaml` is only an optional dependency hint.
- Inspect live tool/CLI schemas (`tools/list` or `--help`) before calling, and verify account access with a read (`list_projects` / `get_project`) before writing. Never add Stitch CLI to product dependencies or silently switch providers if Stitch is explicitly requested and unavailable.

## 2. Core operations & inputs

- Typical operations (verify live names/args): `list_projects`, `get_project`, `create_project`, `list_screens`, `get_screen` (supply matching deprecated `projectId`/`screenId` alongside `name` if live schema requires them), `generate_screen_from_text`, `edit_screens`, `generate_variants`.
- Inspect selected screens first and retain the before state; never guess IDs or edit an unrelated screen.
- **Image references**: A local file path in a text prompt is *not* an upload. Use an actual Stitch upload/attachment flow or the official website upload, confirming the asset reached the target.
- When importing into the repo, refresh screens first, check MIME types and real content (do not save a login page or JSON wrapper as HTML), validate zip extraction paths stay inside target bounds, redact transient download credentials, and import into `candidates/` first for interactive inspection before adoption.

## 3. Uncertain writes & timeout recovery

- Check MCP `isError` and service payloads—transport success is not design success.
- Generation and visual-edit calls may continue running after a timeout or disconnect. **Do not automatically resubmit an uncertain write.**
- Follow any live operation handle, refresh known screens via `get_screen`, or inspect `list_screens` (published guidance polls at 30-second intervals up to 10 checks). If unresolved at the bound, report recovery IDs and continue independent work rather than regenerating.
- Only retry after a **confirmed pre-submission rejection** once fixed. Keep host model vs. Stitch service model and usage/quota observations distinct and honest.
