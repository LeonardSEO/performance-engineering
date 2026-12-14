# Speculation and release transitions

Prefetch a likely read-only same-origin next navigation only after verifying the endpoint and bytes. A small illustrative [Speculation Rules](https://developer.mozilla.org/en-US/docs/Web/API/Speculation_Rules_API) list for a public guide follows.

```html
<script type="speculationrules">
{"prefetch":[{"source":"list","urls":["/guide/next"]}]}
</script>
```

Preserve the project's CSP and validate support with `HTMLScriptElement.supports?.('speculationrules')` when enabling dynamically. Keep an ordinary link. Review consent, cacheability, bandwidth limits, side effects, opt-out hints, actual navigation conversion and wasted bytes. Prerendering can execute code. Do not speculate checkout, logout, stateful GET or privileged links.

For an existing service worker, trace the controlling version, Cache Storage entries, HTTP response policy and network separately. Test an old open tab across deploy, a fresh navigation, offline retry and rollback. Ensure old HTML can retrieve its hashed chunks and new HTML can retrieve new ones. Scope private data and account changes explicitly. Avoid immediate takeover or purging old caches while current clients depend on them. Preserve drafts before any explicit recovery reload.
