---
name: sol-luna-orchestrator
description: Route coding work between a GPT-6 Sol parent and GPT-5.6 Luna subagents. Use when deciding whether a code change is small enough to implement locally or when planning and delegating a larger implementation. Keep architecture decisions and final verification with the parent.
---

# Sol + Luna orchestrator

Project adaptation inspired by [Codex Astra/Luna Orchestrator](https://github.com/donvito/codex-astra-luna-orchestrator). The original uses a stronger parent to plan, delegates bounded work to Luna, and integrates the result in the parent. This skill changes the model choices and delegation threshold for this project; it does not install the original profile or change Codex configuration.

## Roles

- Parent: `gpt-6-sol`. Own the user's objective, architecture, plan, task boundaries, integration, and final verification. A skill cannot switch the model of an already running parent session; use the configured session model and do not claim otherwise.
- Execution subagent: `gpt-5.6-luna`. Give it a bounded implementation or exploration task. Default to `medium` reasoning; raise effort for a specific task when evidence shows that is needed. Use `fork_turns: "none"` when specifying a different model, and pass the necessary context explicitly.
- Honor the user's explicit model choice. Do not have a subagent stage, commit, or push Git changes; the user handles Git in this project.

## What counts as a small change

The parent implements a change itself when **all** of these hold after a brief inspection:

1. The requested outcome and the affected code are clear. The existing pattern supplies the implementation; no architecture or domain decision remains.
2. The work is one local change with no independent workstreams. It may touch several closely related files; file count alone does not decide.
3. It does not change an externally consumed API, a published component or model contract, a database schema, a persistence rule, a security boundary, or a cross-component state contract.
4. The cause of any bug is already known, and one targeted check can verify the result without a separate investigation or review.

Examples of small changes: rename an internal prop and its uses across three files; move a constant to an existing constants file; align the order of props in two equivalent components. A one-file change that introduces a business rule or changes an API contract is not small.

When any condition fails, plan the work in the parent. Delegate a bounded implementation to Luna once the important decisions are made. If the task is only design or explanation, the parent can finish it without an execution agent. Do not spawn an agent solely because the task touches multiple files.

## Delegated workflow

1. Inspect enough of the request and repository to decide the intended result, constraints, dependencies, and smallest useful verification. Keep the plan concise. If a design choice needs strong reasoning, settle it in the parent before assigning execution.
2. Prefer one Luna subagent that can complete the bounded work and its targeted verification. Split into multiple agents only for genuinely independent scopes with separate file ownership. Do not add a separate explorer, tester, or reviewer by default.
3. Give the subagent the original user request or a precise pointer to it, the parent-approved plan, relevant file paths, owned scope, acceptance criteria, project skill paths it must follow, and the instruction to report evidence and blockers briefly. Tell it not to spawn further agents. Label parent decisions as such. Avoid pasting large files or the full conversation.
4. Let the subagent finish its assigned work. Use the same agent for a bounded correction when practical; if the approach stalls, the parent reconsiders the plan and completes the remaining work. The parent reviews the diff and verification evidence, resolves integration issues, and reports the result.

If the selected subagent model or tool is unavailable, the parent completes the authorized work with the available tools and reports the limitation. An extra agent is worthwhile only when its separate context or parallel work earns more than the handoff and review cost.
