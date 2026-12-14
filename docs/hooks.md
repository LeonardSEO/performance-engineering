# Hook execution, privacy and compatibility

The Codex and Claude Code manifests select `hooks/codex.json` and `hooks/claude.json`. Their commands resolve `${PLUGIN_ROOT}` and `${CLAUDE_PLUGIN_ROOT}` respectively. Both invoke the same Node.js engine and emit only event-specific `hookSpecificOutput.additionalContext` JSON. A suggestion carries the 100× goal, a skill path and focused advice. These hooks do not block operations or automatically run audits, install packages, change project files, perform network I/O or execute project code.

## Selection

| Event | Decision |
|---|---|
| `SessionStart` | Read bounded root package metadata, name the router and set the objective for performance work. Restart or compaction clears earlier domain suggestions. |
| `UserPromptSubmit` | Inspect English or Dutch task prose. Resolve strong symptoms, duration and technical signals first. Disambiguate terms such as profile, startup, CLS, INP and cache. Keep explicit exclusions and platform scope. |
| `PostToolUse` | Inspect supported structured file fields, notebook source, patch headers and changed lines. A new performance-bearing edit can introduce a specialist. Cosmetic edits and unchanged patch context do not automatically trigger an audit. |

Codex registers `apply_patch`, `Edit` and `Write`. Claude Code registers `Write`, `Edit`, `MultiEdit` and `NotebookEdit`. The matchers omit Bash on both hosts because the tested generic command output does not establish a changed-file inventory. An integration explicitly supplying `filePath` or `changed_files` in a Bash result can still call the engine. Arbitrary command strings, stdout and unknown MCP schemas are never interpreted as an edit list.

Task prose has priority over attached source. A desktop attachment header can precede `My request`. In a broad web diagnosis, markup can help identify a media or readiness issue. The nearest package determines platform scope in mixed repositories. A `.tsx` extension alone cannot establish React Native. Direct skill invocation remains available for unusual language, unsupported events and cases where the host sends no structured changes. Pattern matching can miss a request or select an incidental second domain.

## Limits and state

- Input is limited to 1 MiB at the command boundary. The prompt limit is 256 Ki characters. Startup context is capped at 1,000 characters, targeted advice at 3,000 and two domains. Each hook timeout is two seconds. Set `PERFORMANCE_ENGINEERING_HOOKS=off` before launching a host to silence advisory output.
- File inspection is limited to 24 explicit paths and bounded excerpts. The engine considers at most 16 package levels, reads regular files within the canonical project and skips generated and dependency directories. It does not recursively scan the repository.
- State lives under `PLUGIN_DATA`, `CLAUDE_PLUGIN_DATA` or the OS temporary directory, outside the project. Records in `hook-state-v1` use hashed host, project and session identity. Only the format version and known domain names are retained. Earlier version 1 records remain readable. The obsolete `active` flag has no effect.
- A quiet prompt does not touch state. Fresh startup can advise without creating a directory. Duplicate suggestions read prior domains without rewriting the file. An exclusive short-lived lock and atomic replacement protect updates. Lock contention can drop an advisory event. Records expire after 24 hours, with session-start pruning retaining up to 127 older records to leave room for the current one. Cleanup is opportunistic.
- Neither prompts, source text nor transcripts are written to deduplication state. There is no plugin telemetry. Hosts and installers have their own policies. Malformed input, missing identity, unsupported events and local I/O errors fail open.

## Lifecycle and overhead

The [hook benchmark](../scripts/benchmark-hooks.mjs) measures startup, relevant, repeated, unrelated, patch and edit paths separately. It also checks the actual matchers, records avoided Bash starts, compares an empty Node process and measures warm in-process work. The target is a process p95 under 100 ms per measured scenario on the test machine. Host scheduling, disk contention, system load and runtime versions affect this result. See the [measured conditions](validation-v1.0.0.md).

Review the installed commands in Codex using `/hooks`. A changed definition may need renewed trust. No installer or check writes trust decisions. Untrusted hooks leave direct skills available. See [Codex hooks](https://learn.chatgpt.com/docs/hooks), [OpenAI packaging](https://developers.openai.com/plugins/build/plugins) and [Claude Code hooks](https://code.claude.com/docs/en/hooks).

## Tested Codex format limitation

The [Codex 0.163.0 loader](https://github.com/openai/codex/blob/rust-v0.163.0/codex-rs/core-plugins/src/loader.rs#L966) skips hooks in the portable root-manifest format. The native package therefore uses only `.codex-plugin/plugin.json` and `.claude-plugin/plugin.json`. The portable submission export adds `plugin.json` from `packaging/portable-plugin.json`. Extracted adapter checks do not imply portable hook delivery by this loader.
