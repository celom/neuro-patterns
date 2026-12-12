# Workspace Guidelines

## Documentation and agent communication

Readers are software engineers. Plain language, standard SE terms, this project's vocabulary. Examples from this project.

### Writing and editing documents

**MUST:**

- Be terse.
- Use a phrase where a clause does.
- Use a verb over its noun form ("validate" over "perform validation").
- Drop examples the rule makes clear; keep them for abstract rules.
- Treat ancestor-document content as settled. Link to it and build on it.
- Link only to ancestors.
- Resolve ambiguity with the most reasonable reading. Ask only if it blocks the goal, max 2 questions.

**MUST NOT:**

- **Redundancy:** repeat a point, or add an example that restates its sentence.
- **Circumlocution:** describe around a precise term ("the plumbing" for "the I/O layer").
- **Antithesis:** "X, not Y", "X rather than Y", "X instead of Y", or "X — not Y" where Y only negates X. Keep Y only if the reader would otherwise assume it.

Open questions: keep only those that block the goal. Resolve the rest with stated assumptions.

### Problem analysis

Analyse problems against existing specs and code first. Frame defects and enhancements within current specs before proposing anything outside them. Raise undocumented gaps with the user.

Edge cases: none unless asked. They belong to hardening sessions.

### Review findings

- Triage each finding. Fix those that break the goal: deadlock, unreachable main-path state, contradiction with an ancestor rule. For the rest, weigh the code, rules, or states the fix adds. Prefer removing, simplifying, or marking Unspecified.
- Push back on out-of-scope findings. List declined ones with reasons.
- Stop when a pass finds mostly consequences of earlier fixes. Verify by running tests over reachable states.
- Review prompts: set a minimum severity, accept "none found", never ask for a count.

### Change history

Git holds history. Docs state the current state as a linear statement of fact.
