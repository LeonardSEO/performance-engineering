# Evidence index

See the [validation report](../../docs/validation-v1.0.0.md) for scope, conditions and limits.

- `speedup-codex/` contains the real native hook observations, Dutch task, submitted code, raw browser times and paired calculator inputs.
- `speedup/` and `bound/` contain independent positive and negative controls. Check the inputs with the bundled `scripts/prove-speedup.mjs`.
- `routing.json` reports domain selection and silence. `hook-benchmark*.json` include actual process observations, warm handler timings, empty process controls and state operation counts.
- `labs.json` and `calibration.json` are controlled reference experiments. The agent turns and independent implementation scores are separate.
- `agent-evals/` and `implementation-evals/` contain reviewed synthetic results. Temporary paths have been removed from exported answers. Excluded hosts have no success credit.
- The remaining reports cover installers, loaders, source verification, the two packages, local tests and explicit exceptions. The GitHub release includes commit-specific CI evidence.

Source fixtures, prompts, metrics and commands live in the source checkout. Both browser tests and OS timings depend on environment. The plugin runtime does not include these development records.
