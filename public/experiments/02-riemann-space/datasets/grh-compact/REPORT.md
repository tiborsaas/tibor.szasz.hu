# GRH Compact Edition — Metadata Analysis Report

- **Dataset ID**: `grh-compact` (Lean v4.35.0)
- **Description**: Compact rewriting of the RH/GRH proof (~76k code lines)
- **Core RH/GRH spine anchor**: `New.Main`

## Global Totals (Submission Modules)

- **Modules**: 794
- **Lines of code**: 112,827 raw (95,030 non-blank, 76,149 code-only after comment stripping)
- **Theorems / Lemmas**: 7,088
- **Defs / Types / Instances**: 3,845
- **Internal file-to-file imports**: 1,398 (0 unresolved, 0 cycles)
- **Max topological proof depth**: 54
- **Macro pillars**: 39 | **Meso domains**: 351

## Proof Cones

- `main`: **794** modules
- `core_spine`: **793** modules
- `new_main`: **793** modules
- `new_long_forms`: **785** modules
- `new_short_and_enough`: **710** modules
- `new_data_exist`: **209** modules
- `lib_base`: **1** modules
- **Side-branch-only modules** (in `Main` closure but NOT imported by `New.Main`): **1**
  - `Root`: 1

## Macro Pillars Overview

| Macro Component | Files | Code LOC | Thm/Def Ratio | Term % | Median Depth | RH Core % | Top Reasoning Traits |
|---|---:|---:|---:|---:|---:|---:|---|
| `Lib.General` | 82 | 5,107 | 0.65 / 0.28 | 60.7% | 5.0 | 100.0% | case_branching (z=+0.4), constructive_term_ratio (z=+0.3) |
| `Lib.Weil` | 67 | 5,924 | 0.71 / 0.26 | 52.6% | 17.0 | 100.0% | algebraic_rewrite (z=+0.4), metaprogramming_accent (z=+0.0) |
| `Lib.Adelic` | 56 | 4,336 | 0.68 / 0.22 | 65.3% | 9.0 | 100.0% | constructive_term_ratio (z=+0.6), algebraic_rewrite (z=+0.3) |
| `Lib.ClassField` | 55 | 4,383 | 0.67 / 0.26 | 68.6% | 13.0 | 100.0% | constructive_term_ratio (z=+0.8), case_branching (z=+0.7) |
| `Lib.Shimura` | 52 | 5,972 | 0.64 / 0.29 | 64.5% | 16.5 | 100.0% | constructive_term_ratio (z=+0.6), deductive_cadence (z=+0.5) |
| `Lib.DiscreteSeries` | 50 | 3,982 | 0.68 / 0.28 | 50.0% | 12.0 | 100.0% | algebraic_rewrite (z=+0.9), case_branching (z=+0.0) |
| `Lib.Cohomology` | 45 | 4,687 | 0.56 / 0.39 | 73.3% | 12.0 | 100.0% | case_branching (z=+1.4), structural_recursive (z=+1.4) |
| `Lib.PadicHodge` | 37 | 3,792 | 0.63 / 0.23 | 73.8% | 18.0 | 100.0% | constructive_term_ratio (z=+1.2), structural_recursive (z=+0.4) |
| `Lib.GaloisRep` | 32 | 3,234 | 0.74 / 0.24 | 53.1% | 23.0 | 100.0% | case_branching (z=+1.0), deductive_cadence (z=+0.8) |
| `New.Selmer` | 32 | 3,054 | 0.62 / 0.37 | 59.7% | 40.0 | 100.0% | case_branching (z=+1.7), deductive_cadence (z=+0.3) |
| `New.Exchange` | 31 | 3,012 | 0.58 / 0.38 | 56.0% | 38.0 | 100.0% | case_branching (z=+0.3), algebraic_rewrite (z=+0.3) |
| `New.Filling` | 31 | 4,780 | 0.63 / 0.34 | 56.0% | 22.0 | 100.0% | algebraic_rewrite (z=+0.6), analytic_bounds (z=+0.3) |
| `Lib.PadicComparison` | 24 | 2,366 | 0.47 / 0.42 | 74.6% | 16.0 | 100.0% | structural_recursive (z=+2.4), constructive_term_ratio (z=+1.2) |
| `Lib.LocalGL` | 23 | 2,265 | 0.73 / 0.23 | 57.2% | 16.0 | 100.0% | structural_recursive (z=+0.7), algebraic_rewrite (z=+0.7) |
| `New.Seesaw` | 21 | 2,102 | 0.51 / 0.44 | 64.7% | 32.0 | 100.0% | constructive_term_ratio (z=+0.6), case_branching (z=+0.0) |
| `New.Rows` | 19 | 2,252 | 0.49 / 0.49 | 60.9% | 40.0 | 100.0% | algebraic_rewrite (z=+0.4), constructive_term_ratio (z=+0.3) |
| `New.RealPlace` | 18 | 2,328 | 0.73 / 0.26 | 53.7% | 16.5 | 100.0% | algebraic_rewrite (z=+0.8), analytic_bounds (z=+0.6) |
| `Lib.GLn` | 16 | 1,102 | 0.81 / 0.17 | 51.6% | 13.5 | 100.0% | structural_recursive (z=+1.1), indirect_classical (z=+0.8) |
| `Lib.SiegelWeil` | 13 | 1,700 | 0.67 / 0.28 | 52.6% | 33.0 | 100.0% | algebraic_rewrite (z=+0.6), structural_recursive (z=+0.3) |
| `New.Curve` | 12 | 1,106 | 0.63 / 0.37 | 53.9% | 24.5 | 100.0% | deductive_cadence (z=+1.2), algebraic_rewrite (z=+0.8) |
| `Lib.CM` | 11 | 1,249 | 0.79 / 0.19 | 47.4% | 13.0 | 100.0% | algebraic_rewrite (z=+1.0), deductive_cadence (z=+0.5) |
| `New.Lift` | 8 | 1,342 | 0.69 / 0.30 | 66.9% | 31.5 | 100.0% | constructive_term_ratio (z=+0.7), deductive_cadence (z=+0.6) |
| `New.TwistedHecke` | 8 | 948 | 0.60 / 0.36 | 53.3% | 8.5 | 100.0% | structural_recursive (z=+0.8), algebraic_rewrite (z=+0.6) |
| `New.Columns` | 7 | 975 | 0.73 / 0.25 | 47.1% | 39.0 | 100.0% | deductive_cadence (z=+0.6), analytic_bounds (z=+0.4) |
| `New.Data` | 7 | 694 | 0.49 / 0.25 | 57.6% | 27.0 | 100.0% | constructive_term_ratio (z=+0.1), analytic_bounds (z=+0.0) |
| `Lib.Analytic` | 5 | 510 | 0.88 / 0.12 | 51.2% | 7.0 | 100.0% | analytic_bounds (z=+2.3), deductive_cadence (z=+1.5) |
| `Lib.Cyclotomic` | 5 | 671 | 0.81 / 0.19 | 50.0% | 23.0 | 100.0% | indirect_classical (z=+1.5), deductive_cadence (z=+1.3) |
| `New.DiscreteSeries` | 5 | 661 | 0.54 / 0.35 | 46.9% | 22.0 | 100.0% | analytic_bounds (z=+1.9), algebraic_rewrite (z=+1.3) |
| `New.Endgame` | 4 | 299 | 0.62 / 0.38 | 48.3% | 30.5 | 100.0% | analytic_bounds (z=+1.5), deductive_cadence (z=+0.9) |
| `New.Trace` | 4 | 290 | 0.46 / 0.41 | 71.7% | 41.5 | 100.0% | indirect_classical (z=+3.0), constructive_term_ratio (z=+1.1) |
| `Root` | 2 | 19 | 0.56 / 0.44 | 100.0% | 27.0 | 50.0% | constructive_term_ratio (z=+2.9), metaprogramming_accent (z=+0.0) |
| `New.Core` | 2 | 63 | 0.82 / 0.18 | 72.7% | 13.5 | 100.0% | case_branching (z=+2.5), constructive_term_ratio (z=+1.1) |
| `New.Heights` | 2 | 137 | 0.78 / 0.22 | 44.4% | 14.5 | 100.0% | indirect_classical (z=+0.8), analytic_bounds (z=+0.4) |
| `New.Patching` | 2 | 334 | 0.80 / 0.20 | 30.0% | 31.0 | 100.0% | structural_recursive (z=+2.9), case_branching (z=+0.8) |
| `New.SiegelWeil` | 2 | 231 | 1.00 / 0.00 | 37.5% | 39.5 | 100.0% | structural_recursive (z=+1.6), deductive_cadence (z=+1.2) |
| `New.Forms` | 1 | 108 | 0.62 / 0.31 | 53.3% | 34.0 | 100.0% | structural_recursive (z=+1.1), case_branching (z=+0.2) |
| `New.GaloisRep` | 1 | 45 | 1.00 / 0.00 | 50.0% | 44.0 | 100.0% | indirect_classical (z=+4.1), deductive_cadence (z=+1.3) |
| `New.Main` | 1 | 64 | 1.00 / 0.00 | 40.0% | 53.0 | 100.0% | analytic_bounds (z=+1.8), deductive_cadence (z=+1.2) |
| `New.Weil` | 1 | 25 | 1.00 / 0.00 | 0.0% | 14.0 | 100.0% | analytic_bounds (z=+4.0), algebraic_rewrite (z=+0.5) |

## Strongest Macro Component Flows (`source -> target`)

| Source | Target | Imports | Src->Dst Files | Funnel Ratio | Reciprocity | Direct (TR)? |
|---|---|---:|---|---:|---:|:---:|
| `Lib.General` | `Lib.Adelic` | 17 | 14 -> 14 | 1.0x | 0.82 | no |
| `Lib.General` | `Lib.Weil` | 15 | 14 -> 14 | 1.0x | 0.40 | no |
| `Lib.Adelic` | `Lib.General` | 14 | 12 -> 13 | 1.1x | 0.82 | no |
| `Lib.General` | `Lib.Cohomology` | 14 | 12 -> 14 | 1.2x | 0.64 | yes |
| `Lib.Adelic` | `Lib.ClassField` | 13 | 13 -> 11 | 0.8x | 0.38 | no |
| `Lib.Adelic` | `Lib.Weil` | 13 | 11 -> 12 | 1.1x | 0.69 | no |
| `Lib.General` | `Lib.Shimura` | 13 | 12 -> 13 | 1.1x | 0.54 | no |
| `Lib.General` | `Lib.DiscreteSeries` | 11 | 9 -> 10 | 1.1x | 0.45 | no |
| `Lib.General` | `Lib.ClassField` | 10 | 8 -> 10 | 1.2x | 0.40 | no |
| `Lib.Weil` | `Lib.SiegelWeil` | 10 | 8 -> 9 | 1.1x | 0.40 | yes |
| `Lib.Weil` | `New.Exchange` | 10 | 8 -> 10 | 1.2x | 0.00 | no |
| `Lib.Cohomology` | `Lib.General` | 9 | 9 -> 8 | 0.9x | 0.64 | no |
| `Lib.Cohomology` | `Lib.PadicComparison` | 9 | 7 -> 8 | 1.1x | 1.00 | no |
| `Lib.DiscreteSeries` | `Lib.Adelic` | 9 | 7 -> 9 | 1.3x | 0.67 | yes |
| `Lib.PadicComparison` | `Lib.Cohomology` | 9 | 9 -> 7 | 0.8x | 1.00 | no |
| `Lib.Weil` | `Lib.Adelic` | 9 | 8 -> 9 | 1.1x | 0.69 | no |
| `Lib.Adelic` | `Lib.Shimura` | 8 | 8 -> 5 | 0.6x | 0.00 | yes |
| `New.RealPlace` | `New.Filling` | 8 | 8 -> 7 | 0.9x | 0.62 | yes |
| `Lib.Adelic` | `Lib.GaloisRep` | 7 | 7 -> 6 | 0.9x | 0.57 | no |
| `Lib.DiscreteSeries` | `Lib.Weil` | 7 | 6 -> 5 | 0.8x | 0.29 | no |
| `Lib.Shimura` | `Lib.General` | 7 | 7 -> 5 | 0.7x | 0.54 | no |
| `Lib.Weil` | `Lib.ClassField` | 7 | 7 -> 5 | 0.7x | 0.43 | no |
| `Lib.Weil` | `New.Seesaw` | 7 | 6 -> 7 | 1.2x | 0.00 | no |
| `Lib.Adelic` | `Lib.DiscreteSeries` | 6 | 5 -> 6 | 1.2x | 0.67 | no |
| `Lib.ClassField` | `Lib.GaloisRep` | 6 | 6 -> 6 | 1.0x | 0.33 | no |

## Top RH Dominator Chokepoints

| Rank | Module | Macro | Dominated Modules | Dependents | Depth |
|---:|---|---|---:|---:|---:|
| 1 | `New.Endgame.LongForms` | `New.Endgame` | 582 | 1 | 52 |
| 2 | `Lib.GaloisRep.Main.AvatarCompatibility` | `Lib.GaloisRep` | 117 | 2 | 30 |
| 3 | `Lib.GaloisRep.Main.SeedRepresentation` | `Lib.GaloisRep` | 111 | 1 | 29 |
| 4 | `Lib.Cohomology.PointClass.GaloisRep` | `Lib.Cohomology` | 75 | 1 | 25 |
| 5 | `New.Selmer.FitTwistsExist` | `New.Selmer` | 61 | 1 | 50 |
| 6 | `New.Filling.FillingTheorem` | `New.Filling` | 21 | 2 | 49 |
| 7 | `Lib.Shimura.IntegralModel.ModelExistence` | `Lib.Shimura` | 21 | 1 | 25 |
| 8 | `New.Selmer.DenominatorBound` | `New.Selmer` | 19 | 1 | 49 |
| 9 | `New.Exchange.ExchangeTheorem` | `New.Exchange` | 13 | 3 | 38 |
| 10 | `New.Seesaw.BesselGeneric` | `New.Seesaw` | 13 | 2 | 43 |
| 11 | `Lib.ClassField.GaloisCohomology.TameCocycles` | `Lib.ClassField` | 12 | 2 | 27 |
| 12 | `New.Columns.TwistedHeckeType` | `New.Columns` | 12 | 2 | 41 |
| 13 | `New.Exchange.EqualRankValue` | `New.Exchange` | 12 | 1 | 37 |
| 14 | `New.Lift.ExponentTheorems` | `New.Lift` | 11 | 2 | 34 |
| 15 | `Lib.ClassField.GreenbergWiles.SelmerMembership` | `Lib.ClassField` | 11 | 1 | 26 |

## Canonical Paths from Foundations to `Main`

- **Lib.General** (9 hops from `Lib.General.LinearAlgebra.Base`): `Lib.General` -> `Lib.Analytic` -> `New.Endgame` -> `New.Data` -> `New.Main` -> `Root`
- **Lib.Weil** (12 hops from `Lib.Weil.Construction.SubmoduleNormedSpace`): `Lib.Weil` -> `Lib.Adelic` -> `Lib.General` -> `Lib.Adelic` -> `Lib.GLn` -> `Lib.Adelic` -> `New.Core` -> `New.Columns` -> `New.Endgame` -> `New.Main` -> `Root`
- **Lib.Adelic** (9 hops from `Lib.Adelic.Adeles.CoprimeValuation`): `Lib.Adelic` -> `Lib.General` -> `Lib.Analytic` -> `New.Endgame` -> `New.Data` -> `New.Main` -> `Root`
- **Lib.ClassField** (13 hops from `Lib.ClassField.GaloisCohomology.ContinuousCocycles`): `Lib.ClassField` -> `Lib.Adelic` -> `Lib.LocalGL` -> `Lib.General` -> `New.Trace` -> `New.Seesaw` -> `New.Data` -> `New.Main` -> `Root`
- **Lib.Shimura** (12 hops from `Lib.Shimura.Uniformisation.LieExponential`): `Lib.Shimura` -> `Lib.CM` -> `Lib.General` -> `Lib.SiegelWeil` -> `New.Exchange` -> `New.Endgame` -> `New.Main` -> `Root`
- **Lib.DiscreteSeries** (11 hops from `Lib.DiscreteSeries.CuspKernel.CircleMean`): `Lib.DiscreteSeries` -> `Lib.Weil` -> `New.Weil` -> `New.Rows` -> `New.Endgame` -> `New.Main` -> `Root`
- **Lib.Cohomology** (10 hops from `Lib.Cohomology.Etale.Defs`): `Lib.Cohomology` -> `Lib.Weil` -> `New.Rows` -> `New.Endgame` -> `New.Main` -> `Root`
- **Lib.PadicHodge** (12 hops from `Lib.PadicHodge.Crystalline.NonUnitalUnits`): `Lib.PadicHodge` -> `Lib.ClassField` -> `Lib.Adelic` -> `Lib.LocalGL` -> `Lib.General` -> `New.Trace` -> `New.Seesaw` -> `New.Data` -> `New.Main` -> `Root`
- **Lib.GaloisRep** (12 hops from `Lib.GaloisRep.Pseudocharacter.SemisimpleReps`): `Lib.GaloisRep` -> `Lib.ClassField` -> `Lib.GaloisRep` -> `New.Selmer` -> `New.Endgame` -> `New.Main` -> `Root`
- **New.Selmer** (7 hops from `New.Selmer.RibetCramer`): `New.Selmer` -> `New.Patching` -> `New.Selmer` -> `New.Endgame` -> `New.Main` -> `Root`
- **New.Exchange** (7 hops from `New.Exchange.TriangleNorms`): `New.Exchange` -> `New.Endgame` -> `New.Main` -> `Root`
- **New.Filling** (11 hops from `New.Filling.EichlerFlag`): `New.Filling` -> `New.RealPlace` -> `New.Filling` -> `New.Core` -> `New.Columns` -> `New.Endgame` -> `New.Main` -> `Root`
- **Lib.PadicComparison** (20 hops from `Lib.PadicComparison.Crystalline.CrystallineTests`): `Lib.PadicComparison` -> `Lib.General` -> `Lib.Cohomology` -> `Lib.GaloisRep` -> `Lib.Adelic` -> `New.Selmer` -> `New.Endgame` -> `New.Main` -> `Root`
- **Lib.LocalGL** (14 hops from `Lib.LocalGL.Green.MackeyFormula`): `Lib.LocalGL` -> `New.TwistedHecke` -> `New.Columns` -> `New.Endgame` -> `New.Main` -> `Root`
- **New.Seesaw** (8 hops from `New.Seesaw.LatticeAndTorsionDefs`): `New.Seesaw` -> `New.Trace` -> `New.Exchange` -> `New.Endgame` -> `New.Main` -> `Root`
- **New.Rows** (9 hops from `New.Rows.PartnerCut`): `New.Rows` -> `New.Curve` -> `New.Columns` -> `New.Endgame` -> `New.Main` -> `Root`
