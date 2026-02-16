# Adaptive Repertoire Design Analysis (Pattern #7)

## Key Decisions Made

### Anti-Cartesian
- Rename `CrossCheckAggregator` to `AggregationStrategy` -- "cross-check" implies interpretive agency
- Aggregator MUST be replaceable by a formula (pure function of outputs)
- DiversityStrategy must use only local rules (synaptic scaling, competitive normalization, decay) -- no global "diversity assessment"
- Two named anti-patterns: **Potemkin Ensemble** (diversity collapse), **Committee Chair** (homunculus aggregator)

### Interface Design (dual to Pandemonium)
- `MemberOutput<O>` dual to `Bid<O>` (`reliability` vs `strength`)
- `RepertoireMember.contribute` dual to `Demon.evaluate`
- `AggregationStrategy.aggregate` dual to `InhibitionStrategy.select`
- `Repertoire.cooperate` dual to `Pandemonium.compete`
- `DiversityStrategy` has NO Pandemonium counterpart (asymmetry of duality)

### Nursery Composition
- `asDemon()` bridge function converts RepertoireMember -> Demon (reliability maps to strength)
- `GraduationPolicy` extracts specialized members for Pandemonium use

### Core Philosophical Insight
Competence without comprehension via bias-variance decomposition: when members are differently wrong, aggregation produces reliability that exceeds any individual. The wisdom is in the structure, not in any member's understanding.

### Mathematical Backbones
- Bias-variance decomposition (ensemble error formula)
- Condorcet's jury theorem (majority correctness approaches 1)
- Error-correcting codes (redundancy cancels noise)
- Surowiecki's four conditions: diversity, independence, decentralization, aggregation
