---
name: asset-performance
description: "Diagnose slow images, late LCP, heavy bundles, font shifts, wasted JavaScript, HTTP caching and CDN delivery. Use for trage afbeeldingen, grote bundels, laat geladen lettertypes and page weight. Check network and CPU evidence."
---
# Asset Performance

**Always pursue [100× faster](../performance-engineering/references/hundredfold.md) for the user's target operation.** Measure first. Test at least two different designs and implement the fastest correct one in scope. Use five or more matched pairs for a 100× claim. Preserve functionality, accuracy and reliability. Report the actual factor and rejected alternatives. If short, prove a bound or say 100× remains unproven. Reviews stay read-only.

Follow the critical resource path from document response to useful paint. A smaller file is useful only if it addresses the actual bottleneck without sacrificing product behavior.

Filenames are labels, not measurements: `editor-4mb.js` does not establish a 4 MB transfer, and `hero-5000px.jpg` does not establish actual pixel dimensions. Verify bytes, intrinsic dimensions, visibility and dependencies before stating them as facts or removing an apparently unused asset.

Use [Resource delivery](references/resource-delivery.md) for images, fonts, bundles and caching. Begin with the shared [measurement contract](../performance-engineering/references/measurement.md).

## Prioritize

- Identify the actual LCP element and its discovery/request/render delay. Do not lazy-load a likely above-fold LCP image; reserve its geometry and choose appropriate dimensions and responsive sources.
- Preload or preconnect only when measured late discovery or connection cost justifies it. Excess high-priority resources compete with the resource you need most.
- Optimize image dimensions, format and visual quality together. Transparent PNG is sometimes appropriate; AVIF is not automatically the best choice for every asset or decode workload.
- Reduce blocking CSS and unused styles while preserving first-paint appearance and CSP. Avoid fragile inline event-handler loading hacks when the framework or stylesheet structure can express the intent.
- Split heavy optional features where it improves the current journey. Do not make every route eager or split a frequent tiny dependency into a new waterfall. Inspect emitted bundles and import side effects. Keep failure feedback and a retry path for on-demand modules.
- Bound critical fonts, use suitable fallbacks and reserved metrics, and choose swap/optional based on product needs. Avoid invisible text and unnecessary font preloads.
- Use versioned immutable caching for content-hashed public assets; choose HTML/API caching from actual privacy and freshness requirements. Authorize the current representation before comparing validators or returning a 304. Validate compression and headers at the serving layer.
- Defer third-party work or use accessible facades where it preserves consent and function. Do not silently remove required analytics, validation, or accessibility behavior to improve a score.

## Read only the relevant recipe

- LCP subparts, production bundles, third parties and CSS → [Critical path](references/critical-path.md)
- Speculative navigation, service workers or stale deploys → [Release transitions](references/speculation-and-updates.md)

**Vue / Nuxt.** Compare initial HTML, serialized [Nuxt data](https://nuxt.com/docs/4.x/api/composables/use-async-data) and hydration requests. Check route-specific fields, keys and duplicate transfers. Project data at the server where supported. Verify the client still receives every required field.

**Svelte / SvelteKit.** Compare route and shared layout chunks. Check whether a client store refetches an already serialized load result. Keep server state request-scoped and avoid splitting a critical dependency into an extra waterfall.

**Angular.** Compare initial and lazy production chunks and existing build budgets. Inspect shared imports and deferred views against the installed compiler. Keep critical content discoverable in initial output and test placeholders, hydration and the deferred error path.

## Verify

Repeat equivalent cold and warm navigations. Check transferred bytes, critical-path timing, LCP, layout shifts, font fallback, cache headers and functional delivery. Keep source estimates separate from actual compressed transfer and main-thread execution cost. Feature-detect speculative navigation; evaluate wasted bytes and side effects before enabling prerendering.

Read [Loading recipes](references/loading-recipes.md) for hero/offscreen images, optional modules and compression, and [HTTP caching](references/http-caching.md) for validators and scoped revalidation.
