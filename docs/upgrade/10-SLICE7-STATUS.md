# Slice 7 — Design Studio and report/receipt designer

Status: foundation in progress. This slice is additive and isolated on `feature/slice-7-design-studio`, based on the Slice 6 integration branch. It does not change `main`, merge earlier slices, run migrations, or deploy production.

## Implemented foundation

- Added a Design Studio tab to Settings.
- Added five named, fixed theme presets (Classic Navy & Gold, Emerald & Gold, Royal Purple, Corporate Slate, Modern Teal).
- Added editable primary/accent/page/surface/text colours with strict six-digit hexadecimal validation.
- Added allow-listed corner radius and typography choices. No arbitrary CSS, HTML, script, remote font, or URL input is accepted.
- Added local preview, save, and default-preview reset actions.
- Saved tokens are stored additively under the existing `state.school.designTokens` profile property.
- Saved design tokens are applied when the app renders.
- UI access and save actions are restricted to SUPER_ADMIN and ADMIN.
- Added responsive controls and regression tests for validation, CSS application, persistence and role denial.
- Added an allow-listed teacher dashboard layout designer for the staff workspace, form-class cards and teaching workload. Visibility changes are presentation-only and do not grant access to data or actions.

## Not yet complete

1. Server-enforced design permissions and immutable published design versions.
2. Validate role-specific dashboard widget visibility against the real Admin, Proprietor and Accountant dashboard renderers; current Designer controls and allow-lists exist for all four roles, but end-to-end browser verification is still required.
3. Report-card section/layout designer: added allow-listed toggles for performance summary, subject results, grading key, skills/behaviour grids and comments. Missing flags remain visible for backward compatibility.
4. Receipt designer controls are implemented; complete real-browser A4 receipt print/PDF acceptance across compact/standard layouts and hidden optional content.
5. Version history, publish/restore workflow backed by append-only relational records.
6. Browser visual regression, mobile acceptance, accessibility and print tests, including keyboard operation and persisted theme reload.
7. Full regression CI verification on the latest branch head, including the dashboard designer changes.

## Security and compatibility

- The existing report templates and report-card generation remain unchanged.
- The design module only writes a validated allow-list of tokens; it never accepts executable markup or custom CSS.
- Existing schools without `designTokens` use the current Ladybird defaults.
- No database migration has been created or applied for this foundation.
- Because the existing school-state save path is the persistence layer, UI role checks alone are not a substitute for the server-side authorization review required before release. The final version-history/publish workflow must use server-enforced permissions.

## Release boundary

This is not release-ready. Keep the branch isolated and do not merge, deploy, or apply production migrations until Slice 5–8 work and the consolidated release checks are complete.
