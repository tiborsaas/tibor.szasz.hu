# Cross-Codebase Comparison: `original` vs `grh-compact`

## Scale & Compression

| Metric | `original` | `grh-compact` | Compression (`original` / `grh-compact`) |
|---|---:|---:|---:|
| `modules` | 175,187 | 794 | 220.64× |
| `loc` | 17,374,215 | 112,827 | 153.99× |
| `non_blank_loc` | 15,531,759 | 95,030 | 163.44× |
| `code_loc` | 15,531,759 | 76,149 | 203.97× |
| `theorem_lemma` | 818,755 | 7,088 | 115.51× |
| `def_types` | 242,069 | 3,845 | 62.96× |
| `internal_imports` | 753,261 | 1,398 | 538.81× |
| `max_topo_depth` | 202 | 54 | 3.74× |
| `macro_components` | 16 | 39 | 0.41× |
| `meso_components` | 429 | 351 | 1.22× |

## Global Ontology Shift

| Ratio | `original` | `grh-compact` |
|---|---:|---:|
| `theorem_lemma_ratio` | 77.2% | 64.8% |
| `def_structure_ratio` | 22.1% | 28.9% |
| `instance_ratio` | 0.7% | 6.3% |
| `term_mode_ratio` | 32.9% | 60.9% |

## Global Reasoning Style (per 1k Code LOC, or Ratio)

| Dimension | `original` | `grh-compact` | `grh-compact` / `original` |
|---|---:|---:|---:|
| `constructive_term_ratio` | 0.329 | 0.609 | 1.85× |
| `algebraic_rewrite` | 172.172 | 215.774 | 1.25× |
| `analytic_bounds` | 22.691 | 18.438 | 0.81× |
| `case_branching` | 57.537 | 124.112 | 2.16× |
| `deductive_cadence` | 295.109 | 122.050 | 0.41× |
| `indirect_classical` | 3.853 | 3.099 | 0.80× |
| `structural_recursive` | 20.365 | 55.221 | 2.71× |
| `metaprogramming_accent` | 0.002 | 0.000 | 0.00× |
