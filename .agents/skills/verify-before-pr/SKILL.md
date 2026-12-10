---
name: verify-before-pr
description: Run all relevant checks for the changed service and report exact outputs before declaring work complete.
---
1. Identify which services changed (git diff --name-only).
2. Run each service's check commands from AGENTS.md.
3. Run git diff --check.
4. Paste the real command output summary in the PR description.
5. If anything fails, fix it; never claim success without a passing run.
