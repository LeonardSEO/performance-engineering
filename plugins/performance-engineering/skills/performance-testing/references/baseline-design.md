# Define a reproducible trial

Write a short protocol before optimizing. Record revision, command, runtime, device, build mode, fixture seed, authentication scope, data volume, cache state, network and CPU settings. Specify the start event and the first meaningful result. Include confirmed completion where work continues after feedback.

Use a clean fixture for each arm. Freeze clock-dependent inputs where supported without replacing a timer under measurement. Reset data between mutating trials. Verify equal completed work, output and authorization. Keep warm-up separate. Compare cold against cold and warm against warm. Alternate AB and BA or randomize recorded order to distribute drift.

Use at least three equivalent trials per variant for a headline lab comparison. Increase the count when variance can reverse the decision. For tail latency collect enough individual requests per distribution and report count. Three runs do not establish p99. Keep failed attempts, timeouts, canceled work and excluded samples with reasons.

When measuring a coding agent, hold the host, model, tools, task, original fixture and allowed actions constant. Isolate each workspace, record exact treatment, randomize order and score outputs independently of agent claims. Report cost in tokens, wall time and changed scope. Separate enablement, actual skill use and application results.
