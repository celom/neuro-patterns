# Neuroanatomical Grounding: Patterns #10 and #11

## Pattern #10: Repertoire of Counterfactuals

### Brain Circuits
1. **Hippocampal preplay/prospective coding** -- Dragoi & Tonegawa 2011 (Nature), 2013 (Nature); Redish 2016 (Nat Rev Neurosci)
   - Generates novel sequences (not replays) representing unexplored trajectories
   - Vicarious trial-and-error at choice points: place cells sweep alternative paths
   - Maps to: SimulationEngine interface (categorically different from ReplayStrategy)

2. **DMN simulation network** -- Schacter et al. 2012 (TICS); Buckner & Carroll 2007 (TICS); Andrews-Hanna et al. 2014 (Neuron)
   - Constructive episodic simulation: recombines episode elements into novel scenarios
   - Two subsystems: MTL (scene construction) and dmPFC (social simulation)
   - Maps to: CounterfactualDomain typing (spatial/temporal/social/causal)

3. **PFC model-based planning** -- Daw et al. 2005 (Nat Neurosci), 2011 (Neuron)
   - Counterfactual reasoning is inherently model-based (requires transition model)
   - dlPFC maintains/manipulates model; vmPFC evaluates outcomes
   - Maps to: SimulationEngine uses PredictiveLayer in decoupled mode

4. **OFC counterfactual valuation** -- Coricelli et al. 2005 (Nat Neurosci); Camille et al. 2004 (Nat Neurosci); Boorman et al. 2009 (Neuron)
   - OFC generates counterfactual prediction error (value of best alternative minus actual)
   - Distinct from DA reward prediction error: compares actual vs unrealized alternatives
   - OFC lesions: can describe counterfactuals but cannot assign affective value
   - Maps to: EvaluationFunction is mandatory; regret is first-class output

5. **Reality monitoring** -- Johnson & Raye 1981/2000; Simons et al. 2008 (Cereb Cortex)
   - Anterior mPFC distinguishes internally generated from externally derived representations
   - Lesions produce source confusion and confabulation
   - Maps to: immutable source tag on CounterfactualTrajectory; vividness proxy

### Neuromodulatory Control (Dial composition)
- DA -> counterfactual search breadth (inverse: low DA from negative RPE triggers broader search)
- ACh -> simulation mode/generativity (high ACh = novel recombination; low ACh = replay-based)
- 5-HT -> tree depth (patience enables deeper search; depletion = shallow, impulsive counterfactuals)
- NE -> focus dimensions (high NE = single-variable "focal hypothesis"; low NE = multi-variable variation)

### Composition Seams (with neural evidence)
- Memory Consolidation -> Counterfactuals: hippocampal recombination (Kumaran & McClelland 2012)
- Narrative Self -> Counterfactuals: shared DMN substrate (Buckner & Carroll 2007)
- Predictive Loop -> Counterfactuals: decoupled generative model (Grush 2004)
- Counterfactuals -> Predictive Loop: regret as prediction error (Coricelli et al. 2005)
- Observer -> Counterfactuals: reality monitoring (Simons et al. 2008)

### Plausibility Constraints
1. No untagged simulations (or confabulation results)
2. Bounded depth (working memory limit ~3-5 explicit steps, Cowan 2001)
3. Valuation is mandatory (no OFC-orphaned simulations)
4. Hippocampal necessity (memory traces as raw material; Hassabis et al. 2007)

---

## Pattern #11: Intentional Stance Adapter

### Brain Circuits
1. **rTPJ** -- Saxe & Kanwisher 2003 (NeuroImage); Decety & Lamm 2007 (NYAS)
   - Selective for mental state representations (beliefs, desires, intentions)
   - False-belief processing: represents beliefs known to be false
   - Maps to: AttributedBelief with divergentFromSelf flag

2. **mPFC** -- Amodio & Frith 2006 (Nat Rev Neurosci); Mitchell et al. 2006 (Neuron)
   - Self/other distinction: ventral (self-relevant) vs dorsal (dissimilar others)
   - Two strategies: simulation (similar others) vs schema-based (dissimilar others)
   - Maps to: MentalizingStrategy type ('simulation' | 'schema')

3. **STS** -- Allison et al. 2000 (TICS); Pelphrey et al. 2004 (Neuropsychologia)
   - Action understanding: extracts intention behind observed movements
   - Responds more to unexpected actions (intention prediction error)
   - Maps to: IntentionPredictionError interface

4. **Mirror neuron system** -- Rizzolatti & Craighero 2004 (Annu Rev Neurosci)
   - Action-level simulation (but NOT sufficient for full mentalizing)
   - Controversial; contributes to 'simulation' strategy for observable actions only
   - Constraint: adapter must not rely exclusively on simulation

5. **ACCg** -- Apps et al. 2016 (Neuron)
   - Encodes prediction errors specifically about others' actions
   - Distinct from self-related (dACC) and reward (ventral striatum) prediction errors
   - Maps to: IntentionPredictionError drives model revision

### Somatic Marker Connection (MY key contribution)
- Embodied simulation: understanding others' emotions by reactivating body maps (Gallese 2005)
- "As-if" body loop: insular cortex generates virtual body states for attributed emotions (Damasio 1999)
- Insular lesions impair recognition of others' disgust (Calder et al. 2000, Nature Neurosci)
- Somatosensory lesions impair emotion recognition from faces (Adolphs et al. 2000, J Neurosci)
- Pain empathy activates affective components of own pain matrix (Singer et al. 2004, Science)
- Maps to: optional SomaticAttribution interface with valence, arousal, pathway

### Neuromodulatory Control (Dial composition)
- DA -> mentalizing depth/effort (via social reward signaling; oxytocin-DA interaction)
- 5-HT -> attribution richness (depletion = utilitarian/mechanistic; Crockett et al. 2010)
- NE -> stance complexity (inverted-U: moderate NE = full intentional stance; extreme NE = simpler stances; Arnsten 2009)
- ACh -> not specified (potential: expected social uncertainty -> model-based mentalizing)

### Plausibility Constraints
1. Attribution must be revisable (TPJ continuous updating; Koster-Hale & Saxe 2013)
2. Self-other distinction is load-bearing (mPFC damage = egocentric projection; Brass et al. 2009)
3. No direct access to target's internal states (all mentalizing is inferential)
4. Metabolically expensive: must degrade gracefully under resource constraints
5. Observer composition mandatory for attribution error detection
