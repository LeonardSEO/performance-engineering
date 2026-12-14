# Web evidence recipes

Use existing tools in an authorized environment. Inspect one journey before expanding scope. Browser traces and reports can contain private URLs, headers and payloads. Keep them local and report aggregates.

## Local navigation

With the installed [Lighthouse CLI](https://github.com/GoogleChrome/lighthouse) and a running test page, capture equivalent reports under different names. Check the URL, redirects, emulation, page validity and errors before comparing audit values.

```sh
lighthouse http://127.0.0.1:4173/ --only-categories=performance --output=json --output-path=./before-1.json
```

Repeat at least three times per variant, interleave order and compare units, ranges and audits. Trace the actual LCP element in DevTools. A command-line navigation alone does not measure a checkout interaction or field INP.

## Existing instrumentation

If the project already uses a compatible [web-vitals attribution build](https://github.com/GoogleChrome/web-vitals#attribution), use a local diagnostic entry once per page, with no new network sink. Inspect the installed types first.

```js
import { onINP, onLCP } from 'web-vitals/attribution';
onINP(({value, attribution: a}) => console.table({
  value, input: a.inputDelay, processing: a.processingDuration, presentation: a.presentationDelay
}));
onLCP(({value, attribution: a}) => console.table({
  value, ttfb: a.timeToFirstByte, discovery: a.resourceLoadDelay,
  transfer: a.resourceLoadDuration, render: a.elementRenderDelay
}));
```

Perform the target interaction and background the page to allow finalization. Missing callbacks or fields stay unknown. Avoid logging selectors, resources or the entire attribution object. For local frame diagnosis see [INP and LoAF](../../rendering-performance/references/trace-workflow.md).

## Field and server

Use an approved public URL only with hosted reports. The [PageSpeed Insights API](https://developers.google.com/speed/docs/insights/v5/get-started) accepts `GET /pagespeedonline/v5/runPagespeed` on `www.googleapis.com` with `url`, `strategy=mobile` and `category=performance`. Read Lighthouse audit data separately. For field data prefer the [CrUX API](https://developer.chrome.com/docs/crux/api) using the existing authenticated client, `POST /v1/records:queryRecord` on `chromeuxreport.googleapis.com` and a body like `{"url":"https://example.org/","formFactor":"PHONE"}`. Never paste a key or submit a private URL. Record the collection period and URL versus origin coverage. A missing page record is not an origin-level pass.

For the same request inspect [Server-Timing](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Server-Timing) in the Network panel. For example `Server-Timing: pool;dur=9, db;dur=43` describes milliseconds from the server's own instrumentation. Check whether spans overlap and which work the header excludes. Only expose approved aggregate names and durations. Reconcile with the server trace before assigning the remainder of TTFB to any layer.
