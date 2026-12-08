# CLAUDE.md — Permanent Project Rules

## Source of Truth

**All UI, modals, badges, filters, and role views (Landlord, Manager, Caretaker) must be implemented strictly from `_figma_v3_ref/`.**

The reference files are:
- `_figma_v3_ref/V3WorldClassApp.tsx`
- `_figma_v3_ref/V3OverviewAndProperties.tsx`
- `_figma_v3_ref/V3RepairsAndQuotes.tsx`
- `_figma_v3_ref/V3BillingAndDrawerScreens.tsx`
- `_figma_v3_ref/V3TenantOverviewModal.tsx`
- `_figma_v3_ref/V3ExportsModal.tsx`
- `_figma_v3_ref/V3Chrome.tsx`
- `_figma_v3_ref/data.ts`
- `_figma_v3_ref/types.ts`

Never use any other source (old screen files, training data, assumptions) as the basis for V3 UI decisions.

## Porting Rules

1. **One screen per session.** Never port more than one screen in a single Claude session.
2. **Phase 1 Audit before any edits.** Before touching any screen file, produce a numbered checklist that marks every UI element, form field, badge, filter, role view, empty state, and secondary action as `PRESENT`, `PARTIAL`, or `MISSING`. Wait for explicit user approval before proceeding.
3. **Button & Action Wiring table (part of every Phase 1 Audit).** Every Phase 1 Audit MUST include a "Button & Action Wiring" table covering EVERY interactive element (buttons, cards, links, icons, pills, tabs) across all role views. For each element, compare the exact action in `_figma_v3_ref/` (target screen, route params, modal/sheet opened, PDF/CSV generated, WhatsApp/Email/Call payload, state mutation) against the React Native code, and verify the target modal/export/handler actually exists and works end-to-end. Status must be one of: `EXACT` | `BROKEN` | `MISSING` | `DIVERGENT`.
3. **No simplification.** Never omit, summarize, or simplify UI elements, form fields, empty states, or secondary actions. If it is in `_figma_v3_ref/`, it must appear in the ported screen.
4. **Preserve architecture.** Maintain the existing Firebase and React Native Expo architecture. Do not replace navigation, auth, or data-fetching patterns.

## Stack

- Expo / React Native (Expo Router for navigation, routes in `src/app/`)
- Firebase (Firestore + Auth)
- No third-party UI libraries unless already present in `package.json`

## Commands

```bash
bunx expo start          # dev server
bunx expo lint           # lint
npx tsc --noEmit         # typecheck
npx expo-doctor          # diagnose deps
```

Run lint and typecheck before declaring any task done.

## Commit Attribution

**Never include `Co-Authored-By: Claude` or any attribution to Claude (or any AI tool) in commit messages or repository files.** Commits are authored solely by the human developer.
