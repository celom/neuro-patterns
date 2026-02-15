# Pattern #5: Memory Consolidation Loop -- Deutsch Epistemological Critique

Date: 2026-02-15

## 1. Substrate Independence Audit

### Problem with current proposal
The proposed ExperienceBuffer<T> and ConsolidationTarget<T> use an opaque generic T.
This permits substrate-independent usage but does not ENFORCE it at the type level.
The names "buffer" and "target" lean toward a storage metaphor rather than a transformation metaphor.

### Recommended: TransformationRecord type

```typescript
interface TransformationRecord<TContext, TInput, TOutput> {
  context: TContext;    // conditions under which transformation occurred
  input: TInput;        // what was presented
  output: TOutput;      // what was produced
  discrepancy: TOutput; // error/surprise signal -- what was unexpected
}
```

The discrepancy field is essential: a record without it is a log entry; WITH it, it is a potential criticism.

### Recommended: ConsolidationTarget expressing transformation capacity

```typescript
interface ConsolidationTarget<TRecord> {
  consolidate(records: TRecord[]): number;  // returns magnitude of capacity change
  canPerform(probe: TRecord): boolean;      // substrate-independence test
}
```

canPerform() is the key: knowledge is consolidated when the target can do what previously required the buffer.

## 2. ConsolidationCritic (NEW load-bearing participant)

```typescript
interface ConsolidationCritic<TRecord> {
  critique(
    records: TRecord[],
    target: ConsolidationTarget<TRecord>
  ): CritiqueResult<TRecord>;
}

interface CritiqueResult<TRecord> {
  consistent: TRecord[];    // integrate into target
  conflicting: TRecord[];   // trigger model revision
  revisionPressure: number; // how much revision is needed
}
```

Without this, the pattern degenerates to LEARNING-AS-OPTIMIZATION anti-pattern.
With it, consolidation is genuinely Popperian: replay=conjecture, critic=criticism, revision=growth.

## 3. Hard-to-Vary Component Audit

| Component | Load-bearing? | Remove and... |
|-----------|--------------|---------------|
| ExperienceBuffer (fast encode) | YES | No rapid acquisition |
| ReplayStrategy | YES | No directed conjecture generation |
| ConsolidationTarget (slow integrate) | YES | No durable knowledge |
| ConsolidationCritic | YES | No error correction, mere accumulation |
| Bounded buffer capacity | YES | No selection pressure for replay |
| Temporal asymmetry (fast/slow) | YES | No division of epistemic labor |

## 4. Scoped Impossibility Result

The fast/slow split is necessary FOR distributed representational systems.
- Catastrophic interference is provable in systems using distributed weights
- The plasticity-stability dilemma (Grossberg 1980) formalizes this
- NOT a universal impossibility: symbolic systems could in principle avoid it
- Pattern documentation must state this scoping explicitly

## 5. Software Mapping Refinements

| System | Fast Buffer | Replay/Transfer | Slow Target | Critic? |
|--------|-----------|-----------------|-------------|---------|
| Brain (CLS) | Hippocampus | SWR replay | Neocortex | Reconsolidation |
| DQN | Experience buffer | Prioritized sampling | Target network | Loss comparison |
| WAL/DB | Write-ahead log | Checkpoint | B-tree index | NO (degenerate) |
| Git | Working tree | Staging + commit | Repository | Rebase/review |
| Science | Conjectures | Peer review | Textbook consensus | Replication crisis |
| Knowledge distillation | Teacher model | Soft-label training | Student model | Validation set |

Event sourcing is a degenerate case (no critic). Knowledge distillation is the closest structural analogue.

## 6. Composition with Existing Patterns

- GW broadcast winners -> TransformationRecord.context (what was globally available)
- Predictive Loop errors -> TransformationRecord.discrepancy (what was surprising)
- Pandemonium competition dynamics -> PrioritizedReplayStrategy basis
- Buffer capacity pressure -> drives consolidation scheduling (not ad hoc)

## 7. Forward Connection to Repertoire of Counterfactuals

Consolidated transformation records collectively form a model of "what transformations are possible."
This is literally a repository of counterfactual claims -- the substrate for Pattern TBD (Repertoire of Counterfactuals).
Memory consolidation, properly understood, is the construction of a counterfactual model of the world.
