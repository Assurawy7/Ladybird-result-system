# Slice 7 — Design Studio and report/receipt designer

Status: implementation advanced; awaiting current-head CI and browser acceptance. This slice remains stacked on Slice 6 and is not a production release.

## Implemented

- Five named, fixed theme presets and validated six-digit colour tokens.
- Allow-listed radius and typography settings; arbitrary CSS, HTML, scripts, remote fonts and URLs are rejected.
- Local preview, save, reset, role-specific dashboard layout controls and report-card section toggles.
- Receipt design controls for accent, density, motto and contact visibility.
- Server-side Design Studio API with ADMIN/SUPER_ADMIN authorization independent of UI checks.
- Append-only relational design-version history, a single published-version pointer, and restore-as-a-new-version workflow.
- Migration `0011_design_studio_versions.sql`; migration is additive and remains unapplied to production.
- Design version contract tests, disposable PostgreSQL immutability/restore tests, and Vercel route registration test.
- Existing report templates and report calculations are not replaced.

## Remaining acceptance work

1. Run the latest full CI for both Slice 7 and Slice 8 heads; fix every failure.
2. Verify the design API, publishing, history and restore flow in a real browser with Admin and Super Admin accounts.
3. Verify role-specific dashboard widget visibility against the actual Admin, Proprietor and Accountant renderers.
4. Complete A4/PDF receipt acceptance for compact/standard layouts and optional content.
5. Complete mobile, keyboard accessibility, persisted theme reload and visual regression checks.
6. Complete report-card layout acceptance across all existing templates and short/long subject lists.

## Security and data safety

- Design writes are validated server-side and require ADMIN or SUPER_ADMIN.
- Version records are immutable at the database level; restore creates a new version and atomically moves the publication pointer.
- Existing schools without design tokens retain current defaults.
- Migration 0011 is not applied to any production database. Do not apply it until the consolidated migration plan, verified backup and explicit production approval are in place.

## Release boundary

Do not merge or deploy until the full Slice 5–8 release gates and latest-head CI pass.