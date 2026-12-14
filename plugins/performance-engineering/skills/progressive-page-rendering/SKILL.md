---
name: progressive-page-rendering
description: "Reveal useful sections when a blank screen, skeleton, route chunk or optional report blocks the whole page. Use for pagina blijft laden, wit scherm, optionele rapporten or incomplete editors. Cover direct navigation and bfcache restoration."
---
# Progressive Page Rendering

**Always pursue [100× faster](../performance-engineering/references/hundredfold.md) for the user's target operation.** Measure first. Test at least two different designs and implement the fastest correct one in scope. Use five or more matched pairs for a 100× claim. Preserve functionality, accuracy and reliability. Report the actual factor and rejected alternatives. If short, prove a bound or say 100× remains unproven. Reviews stay read-only.

Make the page available in useful stages. Render the authorized page shell and stable layout before missing content, then replace only the relevant placeholders. Do not disguise failures or invent values.

## Find the blocker

Trace the route, capability checks, data providers, services and repository. Determine whether the wait is route-chunk discovery, an all-page loading condition, a request dependency, or unnecessary optional data. Reuse the current architecture. Do not bypass authentication to paint privileged content earlier.

## Render deliberately

- Keep available header, navigation, labels, table headings, tabs and layout visible. Independently usable sections need independent readiness and errors.
- Use neutral shape-matched skeletons where content is missing and its layout is known. Reserve responsive geometry. Unknown metrics are not zero; pending lists are not empty results.
- Keep useful existing content during refresh; indicate pending/stale state when otherwise misleading. Scope changes must not leak a previous tenant's content.
- Attach rejection handlers to independent promises **as soon as they start**, before awaiting a sibling. For example, start `const panel = optional().then(showPanel, showPanelError)`, then publish the primary result and await `panel` for full completion. Test an early optional rejection while primary is pending, and the reverse.
- Reveal ready content immediately. Do not add a minimum loader duration or decorative stagger that hides an already usable result.
- Preserve real error, retry, permission-denied and empty states. A request failure must not leave a permanent skeleton.
- Keep incomplete editors unavailable when saving could overwrite unloaded fields. A read-only shell can be early while an editable record waits for completeness.

Read [Readiness and skeletons](references/readiness.md) when changing loading boundaries. Let [Data performance](../data-performance/SKILL.md) own request ordering and caches. For framework-specific streaming, consult [React performance](../react-performance/SKILL.md) only in a confirmed React web app.

For a dashboard, dependent form, large table, detail tabs, streaming page or background refresh, use [page patterns](references/page-patterns.md). Record the first useful action, then delay and fail one secondary request to verify that boundary.

## Verify

Check cold entry, direct detail URLs, repeat navigation, refresh, scope changes, missing permissions, partial failure and delayed optional sections. Confirm stable geometry, no false zero/empty flash, no incomplete save, and that useful primary content is not gated by secondary data. Use [Measurement](../performance-engineering/references/measurement.md) to distinguish shell paint from useful content and final completion.

For Back/Forward navigation, confirm a real `pageshow.persisted` restoration. Mask sensitive content on departure, then revalidate scope before revealing it. Read [History restoration](references/history-restoration.md) before treating a restored page as freshly authorized or loaded.
