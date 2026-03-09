# Use Cases: Building with Neuro Patterns

This document describes concrete application domains where Neuro Patterns compositions solve real engineering problems. Each use case maps the full pattern catalog to specific system components and explains which composition seams carry the load.

---

## Multi-Model AI Orchestration

**The problem:** You have multiple LLMs or specialist models and need to route queries, ensemble outputs for reliability, share context across services, learn from interactions over time, and catch hallucinations -- all without a monolithic controller.

### Pattern mapping

| Pattern | Role in the system |
|---|---|
| **Pandemonium Engine** | Routes queries to the best-fit model. Each model is a demon that evaluates the query and bids with a confidence score. The inhibition strategy selects the router's pick -- winner-take-all for latency-sensitive paths, top-K for fan-out to multiple models. |
| **Adaptive Repertoire** | Ensembles multiple models for high-stakes answers. Each model contributes a weighted response. The cross-check aggregator combines them so that individual model errors cancel. The disagreement metric flags low-confidence ensemble outputs before they reach the user. |
| **Global Workspace** | Broadcasts the chosen response to downstream services -- RAG retrieval, tool execution, logging, safety filters. Each service is a specialist that subscribes to the workspace and reacts independently. No service needs to know about the others. |
| **Memory Consolidation** | Buffers user interactions as traces with priority scores. High-value interactions (corrections, explicit feedback, complex multi-turn exchanges) get higher priority. Replay strategies select which interactions to use for prompt refinement or fine-tuning, preventing catastrophic forgetting of earlier interaction patterns when adapting to new ones. |
| **Predictive Loop** | Anticipates user needs based on conversation trajectory. Lower layers predict immediate next tokens/actions; higher layers predict session-level intent. Prediction errors surface when the user does something unexpected, triggering re-evaluation. |
| **Heterophenomenological Observer** | Detects hallucination. The model's stated confidence is a self-report; retrieved evidence or tool execution results are observations. When the model claims high confidence but evidence contradicts the claim, the divergence signal triggers re-generation, retrieval augmentation, or escalation to a human. |

### Key composition seams

```
Repertoire (ensemble training)
    |
    | memberAsDemon() -- graduates best members into competitive routing
    v
Pandemonium (model selection)
    |
    | winning bid becomes broadcast
    v
Global Workspace (distribute to services)
    |
    | broadcast encoded as trace
    v
Memory Consolidation (interaction replay)
    |
    | replayed traces train the predictor
    v
Predictive Loop (anticipate user intent)

Observer monitors all stages, modulates parameters when divergences appear
```

### Why these patterns and not a simpler architecture

A naive approach wires models directly to an API gateway with if/else routing. That works until you need to add a model, change the routing logic, learn from user behavior, or detect when a model is silently degrading. Each of those changes touches the entire system. With the pattern composition, adding a model means adding a demon (Pandemonium) or a repertoire member (Adaptive Repertoire). Changing routing logic means swapping the inhibition strategy. Learning from behavior is handled by the consolidation loop. Detecting degradation is handled by the observer. No change requires touching more than one pattern.

---

## Adaptive Anomaly Detection

**The problem:** Monitoring systems need to detect novel failures without brittle thresholds, avoid forgetting old failure modes when learning new ones, and detect when the detectors themselves are failing.

### Pattern mapping

| Pattern | Role in the system |
|---|---|
| **Adaptive Repertoire** | Maintains a population of anomaly detectors with different biases -- statistical (z-score), ML-based (isolation forest), rule-based (threshold), behavioral (sequence analysis). Each contributes a weighted anomaly score. The disagreement metric is itself a signal: high disagreement on an event means genuine uncertainty, not silence. Diversity strategy prevents all detectors from converging to the same blind spots. |
| **Pandemonium Engine** | Escalation mechanism. When any detector's anomaly score exceeds a threshold, it competes for alert priority. Winner-take-all prevents alert storms; top-K enables multi-signal correlation. The inhibition strategy is the system's attention mechanism -- it decides what's worth waking someone up for. |
| **Global Workspace** | Broadcasts confirmed anomalies to all downstream consumers -- paging systems, auto-remediation workflows, dashboards, post-mortem logging. Each consumer subscribes independently. Adding a new consumer (e.g., a Slack integration) requires zero changes to the detection pipeline. |
| **Memory Consolidation** | Buffers incident traces -- the raw telemetry, detector outputs, and resolution actions for each anomaly. Prioritized replay selects the most informative incidents (high-error events, novel failure modes) for offline retraining. Sequential replay preserves temporal structure for detectors that need time-series context. This is how the system avoids catastrophic forgetting: old incident patterns are replayed alongside new ones during retraining. |
| **Predictive Loop** | Builds hierarchical models of "normal." Infrastructure-level layers predict cluster-level behavior; cluster layers predict service-level behavior; service layers predict request-level behavior. Prediction error at any level *is* the anomaly signal -- no manual threshold required. The hierarchy naturally captures multi-scale patterns that flat detectors miss. |
| **Heterophenomenological Observer** | Monitors the detectors themselves. Self-reports: detector-reported anomaly rates and confidence scores. Observations: actual SLA violations, customer complaints, post-mortem findings. When detectors report "all clear" but SLA violations are climbing, the observer catches the meta-failure and emits modulation signals to adjust detector sensitivity or trigger retraining. |

### Key composition seams

```
Predictive Loop (model "normal" at each scale)
    |
    | prediction errors feed detector inputs
    v
Repertoire (diverse anomaly detectors)
    |
    | detector outputs become demon bids
    v
Pandemonium (escalation / alert priority)
    |
    | winning alert becomes broadcast
    v
Global Workspace (distribute to consumers)
    |
    | incidents encoded as traces
    v
Memory Consolidation (replay for retraining)

Observer compares detector self-reports against SLA observations,
modulates sensitivity when detectors silently degrade
```

### The meta-monitoring problem

The hardest failure mode in anomaly detection is not a missed anomaly -- it's a detector that *thinks* it's working while it isn't. A model trained on last quarter's data may silently misclassify this quarter's failures as normal. Without the Observer pattern, this degradation is invisible until a human notices. With it, the system mechanically compares "what the detectors say" against "what actually happened" and flags the gap.

---

## Autonomous Robotics and Embodied Agents

**The problem:** A robot must sense, decide, and act in a continuous loop. It needs a world model, action selection under uncertainty, coherent behavior commitment, experience-based learning, robust sensor fusion, and self-calibration -- all in real time.

### Pattern mapping

| Pattern | Role in the system |
|---|---|
| **Predictive Loop** | The world model. Hierarchical layers predict sensory input at increasing levels of abstraction -- pixel-level predictions at the bottom, object-level at the middle, scene-level at the top. Prediction errors are the learning signal: surprising sensory input means the world model is wrong and needs updating. This is precisely the architecture of predictive coding in biological vision (Rao & Ballard 1999). |
| **Pandemonium Engine** | Action selection. Each candidate action (navigate left, stop, pick up object, request help) is a demon that evaluates the current state and bids with a confidence score. The inhibition strategy resolves competition -- winner-take-all for decisive action, softmax for probabilistic exploration. Swapping the strategy shifts the robot's explore/exploit balance without touching the action modules. |
| **Global Workspace** | Forces coherent behavior commitment. The winning action is broadcast to all subsystems -- motor control, path planning, audio feedback, safety monitoring. This prevents the robot from simultaneously trying to move forward and stop. The workspace bottleneck is the mechanism that converts parallel deliberation into serial commitment. |
| **Memory Consolidation** | Experience replay. The robot buffers sensory-motor episodes during operation and consolidates them into durable skills offline. This is exactly DQN's architecture (Mnih et al. 2015): a circular buffer of (state, action, reward, next_state) tuples, with random mini-batches sampled for training. Prioritized replay focuses learning on high-error episodes -- surprising or dangerous situations the robot needs to handle better. |
| **Adaptive Repertoire** | Sensor fusion. Multiple noisy sensors (LIDAR, camera, IMU, ultrasonic) each contribute a weighted estimate of the robot's state. The population average is more accurate than any individual sensor -- this is the same principle as motor cortex population vectors (Georgopoulos et al. 1986). The disagreement metric flags sensor conflicts that need resolution before acting. |
| **Heterophenomenological Observer** | Self-calibration. Compares the robot's proprioceptive self-model (where it thinks its joints are) against camera-observed positions (where its joints actually are). Divergence triggers recalibration. Also catches "phantom confidence" -- when the world model reports high certainty but the actual prediction error is large, modulation signals reduce the model's influence on action selection. |

### Key composition seams

```
Repertoire (fuse noisy sensor readings)
    |
    | fused state estimate feeds the world model
    v
Predictive Loop (hierarchical world model)
    |
    | prediction + error feed action demons
    v
Pandemonium (action selection)
    |
    | winning action broadcast to all subsystems
    v
Global Workspace (coherent behavior commitment)
    |
    | sensory-motor episode buffered as trace
    v
Memory Consolidation (experience replay for offline learning)

Observer compares proprioceptive self-reports against
external observations, modulates model confidence
```

### Why temporal decoupling matters here

A robot can't stop to learn every time something surprising happens. Memory Consolidation decouples the time of experience from the time of learning. During operation, the robot just records. During downtime (or in a background thread), it replays and consolidates. Early experiences influence later learning through the buffer -- a dangerous situation encountered in the morning can reshape behavior that afternoon, even though the robot was doing other things in between.

---

## Self-Healing Distributed Systems

**The problem:** Microservices need to route traffic to healthy instances, share system-wide events, recover state after failures, predict resource needs, detect silent degradation, and tolerate individual instance failures -- without centralized orchestration.

### Pattern mapping

| Pattern | Role in the system |
|---|---|
| **Pandemonium Engine** | Service routing. Multiple instances of a service are demons; each reports a health-weighted bid. The inhibition strategy implements load balancing -- winner-take-all sends all traffic to the healthiest instance, top-K distributes across the best K instances, softmax does weighted round-robin proportional to health scores. Adding or removing instances requires no routing logic changes. |
| **Global Workspace** | The event bus. System-wide events (deploy, failure, config change, scaling event) compete for broadcast priority by salience. The most critical event wins and is broadcast to all services. Each service subscribes and reacts independently -- the deployment service doesn't need to know about the alerting service. |
| **Memory Consolidation** | The write-ahead log and event sourcing pattern. Events are buffered in an append-only log (the experience buffer). Consolidation targets (materialized views, read replicas, search indices) are rebuilt by replaying events from the log. After a failure, the service recovers by replaying buffered events into a fresh consolidation target. The replay strategy determines recovery order -- sequential for stateful services, prioritized for services that need the most critical events first. |
| **Predictive Loop** | Resource forecasting. Hierarchical prediction at multiple scales -- infrastructure layer predicts cluster-level load, cluster layer predicts service-level load, service layer predicts request-level patterns. Prediction errors trigger auto-scaling before saturation rather than after. Each layer's model is local and lightweight; the hierarchy composes them into multi-scale forecasts. |
| **Adaptive Repertoire** | Redundant service configurations. Multiple instances run with different configurations (cache sizes, timeout values, thread pool sizes). The ensemble output is more fault-tolerant than any single configuration. If one configuration fails under a specific load pattern, others compensate. This is Byzantine fault tolerance (Lamport et al. 1982) expressed as a population code -- tolerate f faulty instances out of 3f+1 by requiring agreement among the healthy majority. |
| **Heterophenomenological Observer** | Silent degradation detection. Self-reports: health check endpoints, self-reported latency percentiles, queue depth metrics. Observations: actual end-to-end latency, dropped requests, customer-facing error rates. A service reporting "healthy" while dropping requests is caught by the divergence between self-report and observation. Modulation signals trigger circuit breakers, traffic rerouting, or instance replacement. |

### Key composition seams

```
Predictive Loop (forecast resource needs at each scale)
    |
    | prediction errors trigger scaling events
    v
Global Workspace (broadcast system events)
    |
    | events buffered as traces
    v
Memory Consolidation (event log + replay for recovery)
    |
    | recovered state feeds service instances
    v
Repertoire (redundant configurations for fault tolerance)
    |
    | healthy instances become routing demons
    v
Pandemonium (health-weighted traffic routing)

Observer compares health self-reports against actual
throughput, modulates routing weights and circuit breakers
```

### The write-ahead log connection

Memory Consolidation's architecture is not merely *analogous* to a write-ahead log -- it *is* one, expressed as a pattern. The experience buffer is the log. The consolidation target is the materialized state. The replay strategy is the recovery policy. The bounded buffer with FIFO eviction is log compaction. This is the same solution, discovered independently by database engineers and neuroscientists, for the same underlying problem: how to decouple fast writes from slow state integration while surviving failures.

---

## Adaptive Game AI

**The problem:** NPCs and game systems need to select contextually appropriate behaviors, adapt to player skill over time, feel responsive rather than reactive, coordinate across game subsystems, maintain behavioral diversity, and detect "unfun" states -- all without feeling mechanical or predictable.

### Pattern mapping

| Pattern | Role in the system |
|---|---|
| **Pandemonium Engine** | NPC behavior selection. Each candidate behavior (attack, flee, negotiate, explore, idle) is a demon that evaluates the game state and bids with contextual confidence. An aggressive NPC has demons with high attack-bid sensitivity. A cautious NPC has flee-biased demons. The same architecture, different demon parameterization, produces distinct personalities. Softmax inhibition adds stochastic variety -- the NPC usually does the "best" thing but occasionally surprises the player. |
| **Adaptive Repertoire** | Difficulty estimation. Multiple signals (player reaction time, success rate, inventory state, time spent per area, death count) each contribute a weighted difficulty score. The ensemble estimate is robust to any single noisy metric. The disagreement metric flags ambiguous situations -- a player dying frequently but progressing quickly might be struggling or might be speed-running. High disagreement means "don't auto-adjust yet, gather more data." |
| **Memory Consolidation** | Player behavior modeling. Interaction traces (what the player did, how the NPC responded, what happened next) are buffered during play. Between sessions or during loading screens, replay strategies select the most informative interactions for updating NPC behavior models. Prioritized replay focuses on surprising player actions -- moments where the NPC's prediction was most wrong. Sequential replay preserves the temporal structure of player strategies. |
| **Predictive Loop** | Player anticipation. Lower layers predict immediate player actions (next input, next movement direction). Higher layers predict session-level patterns (aggressive vs. cautious playstyle, exploration vs. objective-focused). When the player does something the hierarchy didn't predict, the error signal updates the model. NPCs that predict the player feel responsive; NPCs that merely react feel mechanical. |
| **Global Workspace** | Cross-system coordination. When combat starts, that event wins the workspace competition and is broadcast to all game subsystems simultaneously -- AI behavior trees, camera system, audio engine, UI/HUD, particle effects, music system. Each system subscribes and reacts independently. Adding a new system (e.g., haptic feedback) means subscribing to the workspace, not modifying the combat system. |
| **Heterophenomenological Observer** | "Unfun" state detection. Self-reports: the game's internal model of predicted player engagement (expected fun, expected challenge level, expected session length). Observations: actual player behavior (quitting, repeating the same failed action, skipping content, reducing session length). When predicted engagement diverges from observed behavior, modulation signals adjust difficulty, hint frequency, or NPC aggression. The game doesn't need to "understand" fun -- it just measures the gap between what it expected and what happened. |

### Key composition seams

```
Predictive Loop (anticipate player actions)
    |
    | predictions inform NPC behavior demons
    v
Pandemonium (NPC behavior selection)
    |
    | selected behavior triggers game event
    v
Global Workspace (coordinate all game systems)
    |
    | player interaction encoded as trace
    v
Memory Consolidation (replay for NPC adaptation)

Repertoire estimates difficulty from multiple signals,
feeds adjustment targets to Observer

Observer compares predicted engagement against observed
player behavior, modulates difficulty and NPC parameters
```

### Why diversity maintenance matters for game AI

The Adaptive Repertoire's diversity strategy solves a specific game AI problem: behavioral collapse. If NPC behavior is optimized purely for effectiveness, all NPCs converge to the same optimal strategy. The game becomes predictable and boring. The diversity strategy actively prevents this convergence -- maintaining a population of viable but different behavior profiles. Some NPCs are aggressive, some cautious, some erratic. The ensemble doesn't collapse to a single personality. This is the game AI equivalent of the Potemkin Ensemble anti-pattern: many NPCs, one personality.

---

## Common architectural thread

Across all five domains, the same structural problem recurs:

1. **Multiple independent processors** need to produce a coherent output (Pandemonium + Repertoire)
2. **Information must be shared selectively** without combinatorial wiring (Global Workspace)
3. **Learning must not destroy prior knowledge** (Memory Consolidation)
4. **The system must model its environment hierarchically** (Predictive Loop)
5. **The system must detect its own pathologies** (Heterophenomenological Observer)

The patterns solve these problems independently. The composition seams wire them into a complete system. The concrete types flowing through the `<T>` generics change per domain -- numbers, tensors, game events, HTTP requests, sensor readings -- but the architecture is the same.

This is the point of cataloging patterns: the same solutions recur because the same problems recur. Naming them makes them portable.
