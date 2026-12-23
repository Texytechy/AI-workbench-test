# TEX-597 execution evidence

Base revision: 25b039914e0ba505631558b39cc5341aeb781e2b.
Synthetic requirements and fixed injected values only; no separate dataset or
external baseline applies to this functional implementation task. Expected
values are encoded separately as assertions in throttle.test.js.

Environment: Node v24.22.2, Linux x64. No third-party dependencies or install;
Node built-in modules only. No dependency manifest or lockfile is needed.

Working directory: TEX-597/repo/call-throttle (relative to work folder).
Command: `node --test > ../test-results.tap 2>&1; result=$?; cat ../test-results.tap; exit "$result"`
Shell timeout: 400 seconds. Exit: 0. Raw output: ../test-results.tap.
10 tests passed; 0 failed, skipped, cancelled or todo.
Soak measured duration: 150057 ms; full runner duration: 150204.351294 ms.
16 probes, 6 accepted; accepted elapsed times (ms):
0, 30009, 60023, 90035, 120048, 150056.
Adjacent accepted gaps (ms): 30009, 30014, 30012, 30013, 30008.

Implemented and locally executed/measured only. Independent Engineering review,
QA approval, merge, deployment and commercial value are not established.
No spending or external service calls; model charges and historical costs unknown.
README records clock and scheduling limitations. Test output is a single local
observation, not evidence of reliability across platforms or clock adjustments.
