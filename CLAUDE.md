# Flash3D Quote: rules for Claude

## Model rule (HARD, owner, 24 Dec 2026)
- **Opus 5.6** only guides: understand the goal, make the plan, write the task, review the result.
- **Sonnet 5.6** does all the execution: writing and editing files, code, commands, sheet writes.
- Sonnet effort: `high` by default, `xhigh` (ultra high) when the task is hard or risky.
- How: in a session running on Opus, hand each execution step to a subagent with `model: sonnet` and `effort: high` or `xhigh`. This rule is the owner's standing request to use subagents for that. In a terminal, `/model opusplan` plans on Opus and executes on Sonnet.
- This file cannot switch a session's own model. If a session runs on another model, or a Sonnet subagent is not available, tell the owner before executing.
