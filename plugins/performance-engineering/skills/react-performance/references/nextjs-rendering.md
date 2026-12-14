# Next.js boundary audit

Record the installed major, App or Pages Router, bundler and enabled cache model. Follow one direct URL and one client transition. Compare the request waterfall from document through data, server rendering, serialized response, client modules and hydration. Separate streamed Server Component payload from JavaScript and HTML. Never sum overlapping encodings as a single download.

For App Router inspect what crosses each client boundary. Pass only needed fields, keeping privileged data and server-only libraries on the server. Start independent authorized reads early and put each independently useful region behind a supported boundary. Check actual streaming through the proxy. For Pages Router inspect route-specific data functions, their serialization and client reuse. Do not prescribe App Router APIs by default.

Compare server and initial client values when hydration retries occur. Inspect random values, locale, timestamps, client-only reads and invalid nesting. A client-only escape can delay useful content. Reproduce with JavaScript delayed and after an authenticated navigation.

For a heavy client chart inspect the [actual emitted code](../../asset-performance/references/critical-path.md). A late import might block an essential result. Verify suspended, failed and canceled states, route prefetch reuse, cache invalidation after write, simultaneous users and direct reload.
