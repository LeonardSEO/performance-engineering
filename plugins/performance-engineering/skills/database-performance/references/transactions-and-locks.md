# Queue, lock or execution

Correlate the slow request to pool acquisition, active transaction age, wait type, blocker and execution. Inspect existing aggregate wait views or supplied traces. Distinguish a hot row from a long reader, exhausted connections or an external call inside a transaction.

Example. A checkout holds a connection while waiting on an email service. Moving dispatch outside the transaction is safe only when the committed state, reliable delivery and retry identity are preserved. Reuse an existing outbox or job contract when appropriate. Keep validation and dependent writes atomic.

For conflicting writes inspect access order and predicates. Retry only explicitly retryable conflicts with bounded attempts, fresh state and idempotent semantics. Do not reduce isolation, terminate sessions or skip locked records to improve a timing without the required product semantics and authorization. Reproduce concurrent success, conflict, rollback and lost-response cases.
