# Original Submission (Alpöge) — Metadata Analysis Report

- **Dataset ID**: `original` (Lean v4.33.1)
- **Description**: Frozen original Lean 4 submission (175,187 modules)
- **Core RH/GRH spine anchor**: `Supplements.Kernels.MainTheorems`

## Global Totals (Submission Modules)

- **Modules**: 175,187
- **Lines of code**: 17,374,215 raw (15,531,759 non-blank, 15,531,759 code-only after comment stripping)
- **Theorems / Lemmas**: 818,755
- **Defs / Types / Instances**: 242,069
- **Internal file-to-file imports**: 753,261 (0 unresolved, 0 cycles)
- **Max topological proof depth**: 202
- **Macro pillars**: 16 | **Meso domains**: 429

## Proof Cones

- `main`: **175,187** modules
- `core_spine`: **175,179** modules
- `main_theorems`: **175,179** modules
- `main_theorems_critical`: **175,183** modules
- `main_conclusion`: **175,174** modules
- `crit_line`: **14,301** modules
- `cor_gk`: **170,702** modules
- **Side-branch-only modules** (in `Main` closure but NOT imported by `Supplements.Kernels.MainTheorems`): **8**
  - `Development.AutomorphicArithmetic`: 4
  - `Root`: 2
  - `Supplements`: 2

## Macro Pillars Overview

| Macro Component | Files | Code LOC | Thm/Def Ratio | Term % | Median Depth | RH Core % | Top Reasoning Traits |
|---|---:|---:|---:|---:|---:|---:|---|
| `Development.AbelianVarietyTheory` | 99,187 | 7,335,206 | 0.82 / 0.17 | 27.3% | 48.0 | 100.0% | metaprogramming_accent (z=+3.6), deductive_cadence (z=+0.6) |
| `Development.AutomorphicArithmetic` | 18,431 | 1,646,702 | 0.78 / 0.22 | 31.0% | 63.0 | 100.0% | metaprogramming_accent (z=+1.0), case_branching (z=+0.7) |
| `Formalism` | 18,254 | 2,789,976 | 0.68 / 0.32 | 42.5% | 22.0 | 100.0% | analytic_bounds (z=+2.0), case_branching (z=+0.8) |
| `Development.AutomorphicSpectrum` | 15,147 | 1,080,692 | 0.85 / 0.14 | 23.4% | 35.0 | 100.0% | deductive_cadence (z=+0.6), structural_recursive (z=+0.5) |
| `GroundTheory` | 8,507 | 963,283 | 0.72 / 0.25 | 41.9% | 8.0 | 100.0% | structural_recursive (z=+0.5), algebraic_rewrite (z=+0.4) |
| `Development.WeilBound` | 7,051 | 747,009 | 0.75 / 0.24 | 37.5% | 48.0 | 100.0% | structural_recursive (z=+1.2), case_branching (z=+0.8) |
| `ReciprocityTheory` | 3,845 | 498,172 | 0.76 / 0.23 | 30.4% | 10.0 | 100.0% | analytic_bounds (z=+1.1), algebraic_rewrite (z=+0.8) |
| `CompanionTheory` | 2,027 | 173,982 | 0.80 / 0.20 | 31.3% | 32.0 | 100.0% | case_branching (z=+0.9), structural_recursive (z=+0.8) |
| `Development.EtaleCohomology` | 1,398 | 89,965 | 0.66 / 0.32 | 42.5% | 9.0 | 100.0% | deductive_cadence (z=+0.6), case_branching (z=+0.4) |
| `Development.ResolutionOfSingularities` | 499 | 129,565 | 0.83 / 0.16 | 35.6% | 9.0 | 100.0% | deductive_cadence (z=+0.0), indirect_classical (z=-0.0) |
| `PositivityTheory` | 449 | 47,696 | 0.57 / 0.42 | 51.8% | 97.0 | 100.0% | analytic_bounds (z=+0.9), structural_recursive (z=+0.7) |
| `Development.DiscreteGroups` | 215 | 20,899 | 0.81 / 0.18 | 29.8% | 53.0 | 100.0% | indirect_classical (z=+2.0), analytic_bounds (z=+1.2) |
| `Lemmata` | 167 | 8,561 | 0.98 / 0.02 | 3.2% | 0.0 | 100.0% | indirect_classical (z=+1.6), structural_recursive (z=+0.5) |
| `BuildAid` | 5 | 15 | 0.00 / 0.00 | 0.0% | 0.0 | 100.0% | metaprogramming_accent (z=-0.4), constructive_term_ratio (z=-1.5) |
| `Supplements` | 3 | 17 | 1.00 / 0.00 | 100.0% | 200.0 | 33.3% | constructive_term_ratio (z=+2.3), metaprogramming_accent (z=-0.4) |
| `Root` | 2 | 19 | 0.56 / 0.44 | 100.0% | 101.0 | 0.0% | constructive_term_ratio (z=+2.3), metaprogramming_accent (z=-0.4) |

## Strongest Macro Component Flows (`source -> target`)

| Source | Target | Imports | Src->Dst Files | Funnel Ratio | Reciprocity | Direct (TR)? |
|---|---|---:|---|---:|---:|:---:|
| `Formalism` | `Development.AbelianVarietyTheory` | 39,772 | 2,978 -> 19,016 | 6.4x | 0.00 | no |
| `ReciprocityTheory` | `Development.AbelianVarietyTheory` | 31,669 | 1,050 -> 12,068 | 11.5x | 0.00 | no |
| `Development.AbelianVarietyTheory` | `Development.AutomorphicArithmetic` | 11,790 | 6,616 -> 5,995 | 0.9x | 0.06 | no |
| `Development.AbelianVarietyTheory` | `Development.AutomorphicSpectrum` | 7,076 | 1,720 -> 3,133 | 1.8x | 0.00 | no |
| `Development.AutomorphicSpectrum` | `Development.WeilBound` | 6,183 | 3,457 -> 1,731 | 0.5x | 0.99 | yes |
| `Development.WeilBound` | `Development.AutomorphicSpectrum` | 6,148 | 1,005 -> 4,804 | 4.8x | 0.99 | no |
| `ReciprocityTheory` | `Development.AutomorphicSpectrum` | 5,165 | 319 -> 2,711 | 8.5x | 0.00 | no |
| `Development.AbelianVarietyTheory` | `Development.WeilBound` | 5,157 | 2,214 -> 1,750 | 0.8x | 0.01 | no |
| `GroundTheory` | `Development.AutomorphicSpectrum` | 4,293 | 1,240 -> 1,942 | 1.6x | 0.00 | no |
| `GroundTheory` | `Development.WeilBound` | 1,452 | 952 -> 479 | 0.5x | 0.00 | no |
| `Development.WeilBound` | `Development.AutomorphicArithmetic` | 1,444 | 903 -> 991 | 1.1x | 0.05 | no |
| `Development.AbelianVarietyTheory` | `CompanionTheory` | 1,222 | 442 -> 545 | 1.2x | 0.48 | yes |
| `ReciprocityTheory` | `GroundTheory` | 1,161 | 215 -> 716 | 3.3x | 0.00 | no |
| `CompanionTheory` | `Development.AutomorphicSpectrum` | 1,035 | 242 -> 417 | 1.7x | 0.16 | yes |
| `ReciprocityTheory` | `Development.WeilBound` | 969 | 253 -> 501 | 2.0x | 0.00 | no |
| `Formalism` | `Development.AutomorphicArithmetic` | 948 | 473 -> 493 | 1.0x | 0.22 | no |
| `GroundTheory` | `Development.AutomorphicArithmetic` | 914 | 295 -> 579 | 2.0x | 0.06 | no |
| `GroundTheory` | `Development.AbelianVarietyTheory` | 855 | 164 -> 578 | 3.5x | 0.00 | yes |
| `Formalism` | `Development.AutomorphicSpectrum` | 851 | 220 -> 470 | 2.1x | 0.00 | no |
| `PositivityTheory` | `Development.AutomorphicSpectrum` | 818 | 44 -> 723 | 16.4x | 0.15 | yes |
| `Formalism` | `CompanionTheory` | 762 | 336 -> 388 | 1.2x | 0.00 | no |
| `Development.AutomorphicArithmetic` | `Development.AbelianVarietyTheory` | 744 | 467 -> 421 | 0.9x | 0.06 | no |
| `Development.EtaleCohomology` | `Development.AutomorphicArithmetic` | 694 | 536 -> 164 | 0.3x | 0.03 | yes |
| `Formalism` | `Lemmata` | 634 | 270 -> 18 | 0.1x | 0.19 | yes |
| `CompanionTheory` | `Development.AbelianVarietyTheory` | 590 | 96 -> 459 | 4.8x | 0.48 | no |

## Top RH Dominator Chokepoints

| Rank | Module | Macro | Dominated Modules | Dependents | Depth |
|---:|---|---|---:|---:|---:|
| 1 | `Development.AutomorphicArithmetic.CharacterBoxes.MainConclusion` | `Development.AutomorphicArithmetic` | 160,875 | 1 | 198 |
| 2 | `Development.AutomorphicArithmetic.Foundations.GaloisRepresentations.IntegralStructures.RowSrc` | `Development.AutomorphicArithmetic` | 13,055 | 2 | 197 |
| 3 | `Development.AutomorphicArithmetic.Foundations.GaloisRepresentations.IntegralStructures.GaloisRepresentationsOfThetaLift` | `Development.AutomorphicArithmetic` | 12,272 | 1 | 196 |
| 4 | `Development.AutomorphicArithmetic.Foundations.GaloisRepresentations.IntegralStructures.GeometricFlagBases.WeightOneGeometricRealization` | `Development.AutomorphicArithmetic` | 10,802 | 1 | 195 |
| 5 | `Development.AutomorphicArithmetic.Foundations.GaloisRepresentations.IntegralStructures.GeometricFlagBases.GeometricRealizationOfWeightOne` | `Development.AutomorphicArithmetic` | 10,430 | 1 | 194 |
| 6 | `Development.AutomorphicArithmetic.CharacterBoxes.RiemannHypothesisOfEveryCharacter` | `Development.AutomorphicArithmetic` | 10,065 | 3 | 167 |
| 7 | `Development.AutomorphicArithmetic.AutomorphicVarieties.ModularityArgument.ThresholdArguments.DenseThresholdCases.VwinOfRow` | `Development.AutomorphicArithmetic` | 8,082 | 1 | 171 |
| 8 | `Development.AutomorphicArithmetic.AutomorphicVarieties.ModularityArgument.ThresholdArguments.DenseThresholdCases.TopMainZj` | `Development.AutomorphicArithmetic` | 8,081 | 2 | 170 |
| 9 | `Development.AutomorphicArithmetic.AutomorphicVarieties.ModularityArgument.ThresholdArguments.DenseThresholdCases.WindowBoundOfLiteratureLevel` | `Development.AutomorphicArithmetic` | 7,951 | 1 | 148 |
| 10 | `Development.WeilBound.CoreStatements.AutomorphicKernels.MoriwakiBigness.HilbertSamuelApplications.TopCovolSlim2Use` | `Development.WeilBound` | 6,076 | 2 | 141 |
| 11 | `Development.AbelianVarietyTheory.Proofs.DivisorProofs.CovolumeOfSlimAndHyp` | `Development.AbelianVarietyTheory` | 5,695 | 1 | 157 |
| 12 | `Development.AbelianVarietyTheory.Proofs.DivisorProofs.CovolumeOfHeightPrintsStatement` | `Development.AbelianVarietyTheory` | 4,897 | 1 | 156 |
| 13 | `Development.AbelianVarietyTheory.Proofs.DivisorProofs.CovolumeOfHeightHyp` | `Development.AbelianVarietyTheory` | 4,896 | 1 | 155 |
| 14 | `Development.AutomorphicArithmetic.ThetaCorrespondence.ThetaPairLifts.ThirdPlaceSeries.EveryCharacterOfLiteratureOfVWin` | `Development.AutomorphicArithmetic` | 4,472 | 1 | 171 |
| 15 | `Development.AutomorphicArithmetic.ThetaCorrespondence.ThetaPairLifts.ThirdPlaceSeries.SiegelEisensteinSecondTermHypotheses` | `Development.AutomorphicArithmetic` | 3,937 | 1 | 170 |

## Canonical Paths from Foundations to `Main`

- **Development.AbelianVarietyTheory** (8 hops from `Development.AbelianVarietyTheory.Definitions.NonGaloisDescent.UnitLemmaGroup`): `Development.AbelianVarietyTheory` -> `Development.AutomorphicArithmetic` -> `Supplements` -> `Root`
- **Development.AutomorphicArithmetic** (6 hops from `Development.AutomorphicArithmetic.ThetaCorrespondence.ThetaPairLifts.ThirdPlaceSeries.CohomologicalCsdTempered`): `Development.AutomorphicArithmetic` -> `Supplements` -> `Root`
- **Formalism** (10 hops from `Formalism.LocalToGlobal.IndefiniteForms.IndefiniteTree.RealCubicMeans.LogMeanShares.LogMeanStatements.HSClaim`): `Formalism` -> `Development.AbelianVarietyTheory` -> `Development.AutomorphicArithmetic` -> `Supplements` -> `Root`
- **Development.AutomorphicSpectrum** (13 hops from `Development.AutomorphicSpectrum.Definitions.GlobalGeometry.ExistsUnitFormLocalizationEtaleNbhd`): `Development.AutomorphicSpectrum` -> `Development.WeilBound` -> `Development.AutomorphicArithmetic` -> `Supplements` -> `Root`
- **GroundTheory** (9 hops from `GroundTheory.HeightsAndTheta.Heights.KernelsLattice`): `GroundTheory` -> `Development.WeilBound` -> `Development.AutomorphicArithmetic` -> `Supplements` -> `Root`
- **Development.WeilBound** (12 hops from `Development.WeilBound.CoreStatements.PadicHodgeComparison.EtaleCohomologyComparison.WittExactSequences.IsCompl`): `Development.WeilBound` -> `Development.AutomorphicArithmetic` -> `Supplements` -> `Root`
- **ReciprocityTheory** (7 hops from `ReciprocityTheory.AnalyticForms.RegularLocalRings.FinalTheorems`): `ReciprocityTheory` -> `Development.AbelianVarietyTheory` -> `Development.AutomorphicArithmetic` -> `Supplements` -> `Root`
- **CompanionTheory** (8 hops from `CompanionTheory.SpectralGeometry.CountingDefinitions.AdelicEulerProducts.CountData`): `CompanionTheory` -> `Development.AutomorphicSpectrum` -> `Development.AutomorphicArithmetic` -> `Supplements` -> `Root`
- **Development.EtaleCohomology** (17 hops from `Development.EtaleCohomology.CohomologicalPurity.LeafHensCutDef`): `Development.EtaleCohomology` -> `Development.AutomorphicArithmetic` -> `Supplements` -> `Root`
- **Development.ResolutionOfSingularities** (8 hops from `Development.ResolutionOfSingularities.Foundations.BlowupUniversalProperty`): `Development.ResolutionOfSingularities` -> `Development.WeilBound` -> `Development.AutomorphicArithmetic` -> `Supplements` -> `Root`
- **PositivityTheory** (12 hops from `PositivityTheory.AutomorphicForms.PublishedInputs.JacquetLanglands.TorusKernels.ComplexMinusRealLineMeasureCoordinates`): `PositivityTheory` -> `Development.AutomorphicArithmetic` -> `Supplements` -> `Root`
- **Development.DiscreteGroups** (17 hops from `Development.DiscreteGroups.GlobalIrreducibility.DzStickDefs`): `Development.DiscreteGroups` -> `Development.AutomorphicArithmetic` -> `Supplements` -> `Root`
- **Lemmata** (12 hops from `Lemmata.GeneralBFact.Imports`): `Lemmata` -> `ReciprocityTheory` -> `Development.AutomorphicSpectrum` -> `CompanionTheory` -> `Development.AutomorphicArithmetic` -> `Supplements` -> `Root`
- **BuildAid** (8 hops from `BuildAid.D3`): `BuildAid` -> `Development.AbelianVarietyTheory` -> `Development.AutomorphicArithmetic` -> `Supplements` -> `Root`
- **Supplements** (3 hops from `Supplements.Kernels.MainTheorems`): `Supplements` -> `Root`
