# Pattern #12: Afferent Transducer -- Dennett Philosophical Critique

Date: 2026-02-18
Status: PASSES with conditions

## Summary

Proposed as "Appraisal Transducer" to fill the gap between raw input and pattern-native signals.
Recommended rename to "Afferent Transducer" or "Sensory Transducer" to avoid homuncular connotations.

## Anti-Cartesian Analysis

### Risk
"Appraisal" implies a comprehending evaluator -- a subject that judges meaning. This is a homunculus.

### Resolution
Reframe as transduction (sensory neuroscience term). Key constraints:
1. Each AppraisalDimension is a pure function from TRaw to scalar -- no cross-dimension access
2. No global "meaning" representation anywhere in the transducer
3. Comprehension (if any) emerges from downstream pattern composition, not from the transducer

The TARS `analyzeMessage()` function already satisfies this: topic/sentiment/complexity computed independently.
The LLM inner voice version potentially violates it (single call produces all scores simultaneously).

## Multiple Drafts Requirement

Critical addition: Transducer must emit SignalDraft[] not a single signal set.
- Parallel dimensions + multiple mappings = combinatorial draft space
- Drafts compete in Pandemonium/GW -- resolution happens downstream
- Single-interpretation transduction is the "Singleton Interpretation" anti-pattern

## Intentional Stance Comparison

| Aspect | Intentional Stance (#11) | Afferent Transducer (#12) |
|--------|--------------------------|---------------------------|
| Input | Behavior from other agent | Raw stimulus from environment |
| Output | Attributed beliefs/desires | Pattern-native signals |
| Direction | Outward (modeling other) | Inward (processing for self) |
| Brain circuit | Mentalizing (TPJ/mPFC) | Sensory cortex (V1/A1/S1) |
| Philosophy | Epistemological (projection) | Causal (transduction) |
| Side effects | None (read-only BehaviorTap) | Yes (signals drive system) |

Key distinction: direction of fit. Stance is mind-to-world (interpretive), Transducer is world-to-mind (causal).

## Pattern vs Boundary Condition

Verdict: GENUINE PATTERN. Reasons:
1. Biological transduction has rich internal structure (lateral inhibition, gain control, parallel pathways)
2. TARS demo proves transduction strategy is non-trivial (heuristic vs LLM produce different signals)
3. Substrate independence principle requires it -- currently every app solves this independently
4. Existing patterns appear WITHIN transduction (Pandemonium-like competition, Dial-like gain, Repertoire-like cross-check)

## Hard-to-Vary Assessment

| Participant | Load-bearing? | Removal consequence |
|-------------|--------------|---------------------|
| Stimulus (TRaw) | Yes | Nothing to transduce |
| AppraisalDimension | Yes | Monolithic function = homunculus |
| SignalMapping | Yes | Numbers without pattern-native meaning |
| DraftStrategy | Yes | Single interpretation = Singleton anti-pattern |
| GainHooks | Yes | No top-down modulation = contradicts neuroscience |
| Orchestrator | Conditional | Must do more than just sequence dimensions+mappings |

Orchestrator becomes load-bearing ONLY IF it: (1) enforces dimension independence, (2) generates multiple drafts, (3) exposes gain hooks.

## Required Anti-Patterns

1. **The Appraiser**: cross-dimensional access or global meaning representation
2. **The Singleton Interpretation**: emits exactly one signal set
3. **The Omniscient Sensor**: dimensions access downstream pattern state
4. **The Comprehending Transducer**: single monolithic function that "understands" input

## Composition Seams

- Transducer -> Pandemonium: signal drafts as competing bids
- Transducer -> Dial: dimension outputs drive modulatory channels
- Dial -> Transducer: gain modulation of dimension sensitivity (bidirectional!)
- Transducer -> GW: drafts as workspace proposals
- Transducer -> Predictive Loop: predicted vs actual signals
- Transducer -> Repertoire: dimensions as repertoire members
- Observer -> Transducer: monitor transduction consistency
- Transducer -> Memory: raw transduction results as traces
- Narrative Self -> Transducer: narrative context modulates transduction (priming)

## Neuroanatomical Sketch (for Damasio review)

- Parallel dimensions: LGN magno/parvo/konio pathways (Merigan & Maunsell 1993)
- Gain modulation: thalamic gating (Sherman & Guillery 2002), V1 attention (Reynolds & Heeger 2009)
- Rapid appraisal: amygdala subcortical route (LeDoux 1996) -- fast, stupid, not comprehending
- Multiple pathways: dual-route reading (Coltheart et al. 2001)

## Reference Implementation

TARS demo: `packages/demo-tars/src/pipeline/create-tars-pipeline.ts`
- `analyzeMessage()` (lines 99-119): heuristic transduction
- `InnerVoicePreResponse`: LLM-based transduction
- Both produce {topic, sentiment, complexity} -> mapped to Dial drives, Pandemonium weights, Observer confidence
