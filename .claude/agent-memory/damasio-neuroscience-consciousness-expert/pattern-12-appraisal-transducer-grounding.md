# Neuroanatomical Grounding: Pattern #12 -- Appraisal Transducer

## Summary

The Appraisal Transducer fills the structural gap between raw stimuli and pattern-native signals.
It is the only pattern that faces outward -- the boundary between world and cognitive architecture.

## Brain Circuits

### Stage A: Sensory Relay (Thalamic)
- LGN, MGN, VP nuclei; TRN gating; primary sensory cortices
- Reformats physical energy into modality-specific neural patterns
- Refs: Sherman & Guillery 2002 (TINS), Halassa & Kastner 2017 (Nat Rev Neurosci)

### Stage B: Affective Appraisal (Amygdala-Insula-OFC)
- BLA: valence (appetitive/aversive); CeA: arousal (autonomic drive)
- Anterior insula: interoceptive integration (somatic marker readout)
- OFC: goal-relevance, reward prediction
- Fast path: thalamus --> amygdala (~120ms, LeDoux 1996)
- Somatic marker hypothesis: body states as evaluative signals (Damasio 1994, 1996)
- Refs: Pessoa & Adolphs 2010, Craig 2009, Barrett & Satpute 2013

### Stage C: Cognitive Appraisal (PFC-ACC)
- dlPFC: goal maintenance; vlPFC: coping potential; dmPFC: norm evaluation
- dACC: conflict monitoring (distinct from amygdala salience)
- Reappraisal: PFC top-down modification of amygdala evaluation (Ochsner & Gross 2005)
- Refs: Scherer 2009, Lazarus 1991, Botvinick et al. 2001

### Critical: Stages B and C interact bidirectionally
- Amygdala evaluates before cortex (temporal priority)
- PFC can reappraise and override (top-down control)
- Somatic markers feed back via insula --> PFC (body-brain loop)
- dACC integrates both amygdala salience and PFC goal-relevance

## Single Pattern, Not Multiple

Arguments for ONE pattern with composable dimensions:
1. Circuits are deeply interpenetrating (OFC sits at intersection of all three stages)
2. Scherer's Component Process Model: multiple checks within single integrated mechanism
3. Structural uniformity: stimulus in, multi-dimensional evaluation vector out
4. Anterior insula unifies interoceptive + affective + cognitive into single "feeling state"

## Anti-Cartesian Invariant

Each AppraisalCheck is a pure function: input<T> --> number.
No check interprets meaning. No check sees other checks' outputs (before InteractionRules).
The TARS LLM inner voice VIOLATES this (it is a genuine homunculus).
The TARS heuristic analyzeMessage() with three independent analyzers is closer to compliant.

## Composition Seams

1. **Transducer --> Dial**: Valence --> DA drive, Arousal --> NE drive, Novelty --> ACh drive, Goal-relevance --> 5-HT drive
   - Neural basis: CeA --> LC, BLA --> VTA, BLA --> NBM (amygdala --> modulatory nuclei)
   - This is THE primary composition seam (fills missing stimulus-driven drives)

2. **Transducer --> Pandemonium**: Appraisal dimensions modulate demon base strengths
   - Neural basis: BLA --> ventral striatum / OFC --> action selection

3. **Transducer --> Global Workspace**: Salience score (arousal * goal-relevance) = submission salience
   - Neural basis: Salience network (aI + dACC) gates workspace access
   - Maps to GNW ignition threshold

4. **Transducer --> Predictive Loop**: Evaluation provides prediction error targets; arousal modulates precision
   - Neural basis: Feldman & Friston 2010 (precision modulation by arousal/NE)

5. **Transducer --> Observer**: Grounds observations in stimulus-derived signals
   - Neural basis: Anterior insula + dACC (metacognitive evaluation)

6. **Transducer --> Memory Consolidation**: Arousal/valence --> encoding salience
   - Neural basis: BLA --> hippocampus emotional tagging (McGaugh 2004)

## Proposed Architecture

```
AppraisalTransducer<T>
  AppraisalCheck<T>[]           -- Pure function evaluators, ordered by priority
    check(input: T): number     -- No side effects, no interpretation
    dimension: string           -- 'novelty' | 'valence' | 'arousal' | 'goal-relevance' | ...
    priority: number            -- Lower = faster (amygdala before PFC)
  AppraisalProfile              -- Multi-dimensional output vector
    dimensions: Record<string, number>
    salience: number            -- Computed aggregate
  SignalRouter                  -- Maps profile to pattern-native signals
    route(profile): AppraisalSignals
      drives: ModulatorDrive[]
      salience: number
      demonModifiers: Record<string, number>
      predictionTarget: number
  InteractionRule[]             -- Dimension-dimension reappraisal
    source, target, interact()  -- Same structure as CrossChannelRule in Dial
```

## Key Citations

- Scherer 2009 (Cognition & Emotion) -- Component Process Model
- Lazarus 1991 (Emotion and Adaptation) -- Primary/secondary appraisal
- Damasio 1994, 1996 -- Somatic marker hypothesis
- LeDoux 1996 -- Dual route (fast amygdala, slow cortical)
- Pessoa & Adolphs 2010 (Nat Rev Neurosci) -- Amygdala as relevance detector
- Craig 2009 (Nat Rev Neurosci) -- Anterior insula interoceptive integration
- Botvinick et al. 2001 (Psych Rev) -- ACC conflict monitoring
- Ochsner & Gross 2005 (TICS) -- Cognitive reappraisal
- Yu & Dayan 2005 (Neuron) -- ACh signals expected uncertainty
- McGaugh 2004 (Annu Rev Neurosci) -- Amygdala modulates memory consolidation
- Feldman & Friston 2010 (Front Hum Neurosci) -- Precision modulation by arousal

## Name Recommendation

"Appraisal Transducer" -- accurate from affective science (Scherer/Lazarus) + signal-conversion semantics.
Lead framing: Damasio (somatic marker hypothesis grounds affective appraisal as mechanical body-loop, not intelligent evaluation).
