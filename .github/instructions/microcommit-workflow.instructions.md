---
description: "Use when making, reviewing, or committing any code change in this workspace. Enforces validated microcommits organized by core function, aligned Conventional Commit messages, and focused staging."
name: "Microcommit Workflow"
---
# Microcommit Workflow

- Commit every code change made in this workspace unless the user explicitly asks to keep it uncommitted.
- Organize commits around one core function or one cohesive behavior. Do not bundle an entire feature, unrelated fixes, formatting, or generated files into one commit.
- Before committing, validate the touched behavior with the narrowest relevant test, typecheck, lint, or build command available.
- Stage only files and hunks belonging to the current core function. Preserve unrelated user changes and leave unrelated work unstaged.
- Use an aligned Conventional Commit message in the form `type(scope): imperative summary`, such as `fix(auth): validate expired sessions` or `feat(search): add result filtering`.
- Keep the subject concise, specific, and consistent with the affected area. Use `fix` for corrections, `feat` for new behavior, `refactor` for behavior-preserving restructuring, `test` for test-only changes, `docs` for documentation, and `chore` for maintenance.
- If a change spans multiple core functions, split the implementation and commits so each commit remains independently understandable and reviewable.
- Do not amend, squash, reset, or rewrite existing commits unless the user explicitly requests it.
