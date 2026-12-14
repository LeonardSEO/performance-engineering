# Recover without multiplying load

Locate the existing retry owner. Browser, gateway and SDK retries can multiply a single request. Define an overall deadline including queue time, attempts and delays. Stop when canceled or superseded.

For a retry-safe transient failure, use the project's bounded exponential backoff with jitter. A full-jitter example samples uniformly between zero and `min(cap, base × 2^attempt)`. For 429 or applicable service unavailability honor a valid [Retry-After](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After) delta or date as a minimum, accounting for skew. If the delay exceeds the remaining budget surface a pending/retry state instead of trying sooner. Validation errors and uncertain writes need their own [reconciliation policy](mutation-protocol.md).

Throttle the producer when the queue grows. Coalesce obsolete search intents, pause speculative work, cap outstanding bytes and reserve capacity for current work. Do not silently drop writes. Check parallel clients sharing a limit, interruption during backoff, permanent failure, retry counts and achieved throughput.
