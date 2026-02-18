# Neuro Patterns -- Full Catalog Notes

## Pattern 1: Thalamic Gate
- Brain: TRN (thalamic reticular nucleus) as GABAergic gating shell; PFC/BG top-down modulation
- Key refs: Halassa & Kastner 2017
- Software: stateful context-sensitive middleware; MoE router; LSTM/GRU gating
- Problem class: selective relay, priority routing, adaptive load balancing

## Pattern 2: Predictive Loop
- Brain: bidirectional cortical hierarchy; L2/3 prediction errors up, L5/6 predictions down
- Key refs: Rao & Ballard 1999, Friston 2010, Murray et al 2002
- Software: delta propagation, React virtual DOM diffing, residual connections (ResNet), operational transforms
- Problem class: efficient hierarchical inference, bandwidth reduction, anomaly detection

## Pattern 3: Hippocampal Replay
- Brain: CA3 rapid encoding -> SWR 150-250Hz compressed replay during SWS -> neocortical consolidation
- Key refs: Wilson & McNaughton 1994, Buzsaki 2015, McClelland et al 1995 (CLS theory)
- Software: experience replay (DQN), WAL + background compaction, event sourcing
- Problem class: continual learning, catastrophic forgetting, efficient reuse of rare experiences

## Pattern 4: Lateral Inhibition
- Brain: GABAergic basket cells, center-surround in retina, BG direct/indirect pathways
- Key refs: Shadlen & Newsome 2001, Mink 1996
- Software: softmax/argmax, leader election with graded suppression, sparse activation
- Problem class: competitive selection, decision-making, sparse coding, disambiguation

## Pattern 5: Global Workspace Broadcast
- Brain: GNW (Dehaene et al 1998), P3b ignition ~300ms, PFC-parietal long-range broadcast
- Key refs: Baars 1988, Dehaene & Naccache 2001
- Software: pub/sub with exclusive write + global read, blackboard architecture, transformer context window
- Problem class: cross-module coordination, serial integration bottleneck, making implicit info explicit

## Pattern 6: Neuromodulatory Dial
- Brain: DA (VTA/SN), NE (LC), ACh (basal forebrain), 5HT (dorsal raphe) -- diffuse, slow, gain modulation
- Key refs: Schultz et al 1997, Aston-Jones & Cohen 2005, Yu & Dayan 2005
- Software: dynamic hyperparameters, temperature/LR scheduling, feature flags, strategy pattern + meta-optimizer
- Problem class: explore/exploit, adaptive learning rates, mode switching, system-wide tuning

## Pattern 7: Cerebellar Forward Model
- Brain: efference copy via pontine nuclei; Purkinje cells + climbing fiber error; predicts sensory consequences
- Key refs: Blakemore et al 1998, Schmahmann 2019
- Software: shadow systems, dry-run/preflight, canary releases, speculative execution, model-based RL
- Problem class: latency compensation, self-monitoring, internal planning, reducing cost of trial-and-error

## Pattern 8: Cortical Column
- Brain: ~0.5mm diameter, 6 layers, stereotyped connectivity, ~150K copies across neocortex
- Key refs: Mountcastle 1997, Hawkins (Thousand Brains)
- Software: homogeneous microservice with canonical interface, CNN weight sharing, universal transformer block
- Problem class: scalable hierarchical processing, transfer learning, graceful degradation

## Pattern 9: Default Mode Toggle
- Brain: DMN (mPFC, PCC, AG, HF) vs DAN (dlPFC, PPC, FEF); salience network (aI, dACC) as switch
- Key refs: Fox et al 2005, Raichle et al 2001, Menon & Uddin 2010
- Software: dual-mode scheduler (background maintenance vs foreground tasks), salience-based interrupt
- Problem class: resource scheduling, idle-time utilization, preventing mode starvation

## Pattern 10: Hebbian Ensemble
- Brain: LTP via NMDA coincidence detection; STDP for temporal precision; cell assembly formation
- Key refs: Hebb 1949, Markram et al 1997, Bi & Poo 1998
- Software: adaptive co-allocation, affinity clustering, JIT compilation, hot-path optimization
- Problem class: self-organizing structure, usage-pattern discovery, causal learning from temporal structure

## Pattern 12 (Implemented): Afferent Transducer
- Brain: thalamic relay + amygdala-insula-OFC appraisal circuit; dual-route (fast subcortical, slow cortical)
- Key refs: Scherer 2009 (CPM), LeDoux 1996 (dual route), Damasio 1994 (somatic markers), Pessoa & Adolphs 2010, Craig 2009 (anterior insula), Ochsner & Gross 2005 (reappraisal)
- Dimension→modulator mappings: BLA→VTA=DA (valence), CeA→LC=NE (arousal), BLA→NBM=ACh (novelty), OFC→DRN=5-HT (goal-relevance), dACC→salience network (conflict)
- Interaction rules: goal-relevance suppresses arousal (OFC→amygdala), conflict boosts arousal (dACC→CeA)
- Draft strategy: dual-route (subcortical 12ms, cortical 120ms) — LeDoux dual pathway
- MY lead pattern — fills the structural gap between raw input and pattern-native signals
- Software: feature extraction layers in CNNs, sentiment analysis pipelines, sensor fusion
- Problem class: sensory boundary translation, multi-dimensional evaluation, anti-Cartesian transduction
