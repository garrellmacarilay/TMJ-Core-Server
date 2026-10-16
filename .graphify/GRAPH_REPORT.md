# Graph Report - .  (2026-10-16)

## Corpus Check
- Corpus is ~24,182 words - fits in a single context window. You may not need a graph.

## Summary
- 121 nodes · 242 edges · 0 communities detected
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output
- Edge kinds: contains: 62 · MODIFIES: 43 · ON_BRANCH: 33 · PARENT_OF: 32 · references: 26 · imports_from: 22 · imports: 19 · reads_from: 2 · triggers: 2 · method: 1


## Input Scope
- Requested: auto
- Resolved: committed (source: default-auto)
- Included files: 30 · Candidates: 43
- Excluded: 134 untracked · 9276 ignored · 0 sensitive · 0 missing committed
- Recommendation: Use --scope all or graphify.yaml inputs.corpus for a knowledge-base folder.

## Graph Freshness
- Built from Git commit: `d797ad6`
- Compare this hash to `git rev-parse HEAD` before trusting freshness-sensitive graph output.
## God Nodes (most connected - your core abstractions)

## Surprising Connections (you probably didn't know these)
- None detected - all connections are within the same source files.

## Communities

## Knowledge Gaps
- **18 isolated node(s):** `ProvidersProps`, `CardProps`, `ThemeContextType`, `ThemeContext`, `DashboardProps` (+13 more)
  These have ≤1 connection - possible missing edges or undocumented components.