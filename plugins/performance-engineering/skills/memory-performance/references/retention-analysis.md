# Follow the owner

Record resource, creating operation, intended owner, disposal event, observed retaining path and the smallest correction. Count active resources alongside bytes.

| Retainer | Check | Correction to test |
|---|---|---|
| Window → listener → obsolete view | Count callbacks after ten attach/detach cycles | Remove the same handler with matching capture settings on teardown |
| Timer → closure → model | Observe callbacks after route replacement | Cancel pending timers and invalidate stale work |
| Cache → response | Compare unique keys with configured bounds and expiration | Limit bytes or entries, handle invalidation and release rejected promises |
| Shared subscription → old subscriber | Count active consumers before and after remount | Unsubscribe each consumer and close the upstream only after the last leaves |
| Pending queue → payloads | Compare arrival and service rate | Bound producers and choose explicit backpressure or rejection |

Test double disposal, canceled loads, failed initialization and recovery. Confirm live consumers still receive results and later cycles plateau. Document intentional retained memory and the upper bound.
