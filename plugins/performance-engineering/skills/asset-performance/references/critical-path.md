# Follow the LCP and script paths

Inspect [LCP subparts](https://web.dev/articles/optimize-lcp) for the actual element at the target viewport. Compare repeatable traces and field attribution separately.

| Largest contribution | Next check | Candidate |
|---|---|---|
| Time to first byte | Compare redirects, connection setup, edge and origin | Remove avoidable starts or diagnose the server |
| Resource load delay | Inspect initial HTML, initiator, lazy loading, priority and contention | Make the critical image discoverable in HTML or use a matching justified preload |
| Resource load duration | Check selected source, transfer, network and competition | Right-size, compress or adjust priority while preserving quality |
| Element render delay | Inspect CSS, hydration, visibility gates, decode and main-thread tasks | Remove the actual render blocker |

Text LCP can have no corresponding image resource. Record fonts and rendering separately. After a fix confirm whether the LCP element changed. On mobile compare DPR and decoded buffers alongside savings. Verify responsive breakpoints with screenshots. Preserve consent, CSP and the serving contract.

## JavaScript and third parties

Use the project's production build in an allowed environment. Look at route entries and their import chains. Compare compressed network bytes with parse, compilation, evaluation and long tasks in the trace. Track third-party cost by origin and initiator in a controlled comparison preserving consent and required behavior.

With matching local source maps, use [source-map-explorer](https://github.com/danvk/source-map-explorer) via `source-map-explorer dist/app.js --html report.html`. With an installed compatible Vite tool use [vite-bundle-visualizer](https://github.com/KusStar/vite-bundle-visualizer) against the correct config. For an existing [Next.js analyzer](https://nextjs.org/docs/app/guides/package-bundling), use the bundler's supported analyzer. `ANALYZE=true npm run build` assumes a Webpack configuration wired to `@next/bundle-analyzer`. Do not mix client and server bundles. Keep maps and reports private.

Check repeated package versions against the lockfile, conditional exports, polyfills and actual chunk overlap. A dependency appearing in separate routes may never be downloaded twice in one session. Trace CSS coverage across interactive states and breakpoints before trimming. Confirm the first paint, font fallback, navigation, error route and both warm and new deployments.
