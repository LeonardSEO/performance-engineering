# Decide what the control can promise

| Action | Acknowledge now | Commit or recovery condition |
|---|---|---|
| Favorite, reversible toggle | Apply desired state and indicate pending | Reconcile server value, preserve newer intent |
| Search or filter | Show typed text immediately | Cancel obsolete reads, publish only current results |
| Draft and autosave | Retain local draft and mark unsaved | Coalesce writes per record, confirm the relevant revision |
| Table cell | Keep edit and keyboard focus | Validate row/field, show a local conflict without reverting other rows |
| Upload | Show transferred units if measured | Separate upload, server processing and final acceptance |
| Export | Show queued/running and actual job state | Offer a download only after verified completion |
| Bulk action | Count confirmed, failed and pending items | Retry only eligible failures and retain partial successes |
| Payment or permission change | Show acknowledgment and pending state | Await authoritative success before presenting the new outcome |
| Delete with undo | Use reversible UI only if restoration is supported | Follow the product's actual expiration and conflict rules |

## Exercise the timeline

For an autosave test type A, then B while A is in flight. Resolve A late, fail B, close and reopen using the supported draft mechanism. Check that the indicator follows B and no late rejection overwrites B. A page unload is not a reliable final delivery mechanism. Coordinate with [mutation ordering](../../data-performance/references/mutation-protocol.md).

For offline edits use an existing permitted draft store or keep the current unsaved value visible. Never persist sensitive data into a new store by default. On reconnect verify current scope and revision, surface conflicts and deduplicate retries. Pause/resume requires a real server checkpoint. Canceling a wait alone cannot confirm cancellation of the job.
