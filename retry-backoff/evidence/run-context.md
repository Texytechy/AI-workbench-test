# TEX-585 execution evidence

- Base revision: 6fc8d779308abb9a10738516b5518a47467c8d69
- Runtime: Node.js v24.22.2, linux x64.
- Dependencies: none; Node.js built-ins only; no packages installed.
- Inputs: versioned synthetic schedules and expectations in backoff.test.js; no external or customer data.
- Working directory: TEX-585/AI-workbench-test/retry-backoff.
- Full test command: `bash -o pipefail -c 'node --test 2>&1 | tee ../../full-test-run-1.log'`.
- Workbench shell timeout_sec: 400.
- Actual exit code: 0; passed 13/13, failed 0, skipped 0, cancelled 0.
- Exactly one real-timer soak: measured 150016.29322300002 ms; summed delays 150000 ms. Full suite duration 150101.857735 ms.
- Raw output: full-test-run-1.log, captured without shortening.
- Failed test attempts: none; full suite executed once.
- Preliminary discovery command failed because rg is unavailable (exit 127); find was used instead. This was not a test run.
- No paid service used or package installation performed. Subscription/infrastructure cost is unknown; no cost estimate is presented as measurement.
- Implemented and executed locally; independent peer review and QA have not been performed. Timing evidence covers this environment and run only.
