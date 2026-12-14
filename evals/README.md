# Evaluating the plugin

## Routing

Run `npm run eval:routing`. The [bilingual corpus](bilingual.json) expands 124 English/Dutch pairs to 248 unique prompts, including 104 expected silences. Required labels count towards recall. Permitted optional labels are neutral. Unexpected or forbidden labels count as false positives. A duplicate, missing label or excess domain fails the case. Undefined precision or recall is reported as null. [Earlier prompts](routing.json) are a separate regression set.

The tests replay full requests with source attachments, both plugin adapters, desktop attachment headers, mixed workspaces, negative examples and the README suggestions. The corpus is maintained with the implementation and does not estimate accuracy on unseen users.

## Paired model turns

[Review cases](cases.json) include fourteen source-only tasks. Review each answer against the withheld checks, including unsupported inferences, omissions and adherence to scope. Keyword presence cannot establish quality. [Implementation cases](implementations.json) ask for replacement JavaScript functions. The control implementation and expected checks stay out of both prompts.

Only run authenticated evaluations with permission to use the host sessions and their quota. Start with configuration checks that make no model calls.

```bash
npm run eval:agents -- --delivery replay --dry-run
npm run eval:implementations -- --delivery replay --dry-run
```

For the bounded replay experiment, choose a locally available model for each host. Replace the two shell variables with model selectors supported by your accounts.

```bash
npm run eval:agents -- --delivery replay --codex-model "$CODEX_MODEL" --claude-model "$CLAUDE_MODEL"
npm run eval:implementations -- --delivery replay --codex-model "$CODEX_MODEL" --claude-model "$CLAUDE_MODEL"
```

- **Replay.** Both arms receive the same base task and fixture. The treatment adds the actual prompt router’s advisory and selected skill bodies inline. Paths become an inline instruction so the model need not locate another checkout. Shell and web tools are disabled for Codex replay, and Claude receives an empty tool list. This isolates guidance from native installation and trust.
- **Native.** The default delivery uses the installed Codex candidate or Claude Code’s `--plugin-dir`. Install and review the exact candidate first. Existing host instructions can influence both arms. Verify live events separately. Use `--output` for separate experiments.
- **Design.** The runner uses a fresh temporary fixture per turn, alternates baseline and treatment order, allows three minutes per turn and defaults to one review pair and two implementation pairs per case and host. It records wall time, token usage, fixture, model, host, command inputs and hashes. A requested model selector is distinct from a resolved model name if the host does not report it.
- **Reuse.** Default runs are fresh. `--reuse` requires a named model and the same complete fingerprint including harness, host, version, skill configuration, plugin, request, fixture and repeat. Failed, changed, empty and malformed turns are never accepted as reusable. `--rerun` forces a fresh run. CLI failures or missing hosts exit nonzero. `--hosts codex` or `--hosts claude` explicitly limits a study. A partial study cannot represent both.

## Independent browser evaluation

Install the lab’s development tools as in [labs](../labs/README.md). Run `npm run labs:vendor` for isolated React and React DOM 18.3.1 production builds, then calibrate with `npm run bench:implementations -- --samples 5`. The original and known-good control must be distinguishable for each fixture.

Inspect **every** generated function before using `--reviewed`. A shape check does not establish safety. The scorer loads inspected functions in fresh offline, sandboxed Chromium contexts with intercepted requests, without evaluating them in Node. Never run unreviewed output in CI.

```bash
npm run bench:implementations -- --input validation/private/implementation-evals --reviewed --samples 5
```

Use `--hosts codex` to score just the completed Codex arm of a two-host study when Claude is unavailable. The report identifies excluded hosts. The independent [checks](../labs/implementation-checks.mjs) exercise scope, error propagation, output ordering, React updates, responsive image choice at two device pixel ratios, stale search results, disposal, task fairness, persistence, pagination and early optional failure. Correctness failures are reported even if a timing looks better. Include complete-work timing alongside early feedback. Counts, bytes and timings have different units. Zero-duration observations below browser timer resolution do not prove a speedup.

## Native goal challenge

`npm run eval:speedup -- --host codex` measures a complete baseline before asking the installed plugin and host to choose a target and provide two alternatives. The Dutch prompt contains no factor. Inspect `validation/private/speedup-codex/proposal.json` before `npm run eval:speedup -- --host codex --reviewed --pairs 6`. The second stage needs no model access. It checks complete results, sparse keys, duplicate rows, missing IDs, tenant isolation and unchanged inputs. It records both trial orders and uses the installed evidence calculator. The optional Claude version uses `--host claude` and its own directory.

Raw CLI logs, host events, configuration and source captures stay under ignored `validation/private/`. Publish only reviewed, sanitized evidence. Keep failed pilots and methodological changes distinct from the final comparison. See the [release report](../docs/validation-v1.0.0.md).
