# Consolidation Target Persistence -- Constructor-Theoretic Analysis

Date: 2026-03-20

## Decision: Proposal B (inject storage into ConsolidationTarget factory)

### Rejected: Proposal A (extend DomainAdapter with save/load)

## Key Arguments

### 1. Constructor Self-Preservation
- ConsolidationTarget is a constructor whose accumulated state IS the consolidated knowledge
- Unlike a catalyst (unchanged by reaction), target state changes with each consolidation
- Persistence of the constructor and persistence of knowledge are the same thing
- Constructor's self-preservation is constitutive, not an environmental interaction

### 2. Category Error in Proposal A
- DomainAdapter is the system/environment boundary (perceive/act)
- Storage of consolidated knowledge is NOT an environmental interaction
- It is the system maintaining its own identity across time
- Adding save/load to adapter conflates two fundamentally different transformation types

### 3. Substrate Independence Clarified
- SI does NOT require agnosticism about the FACT of persistence
- It requires agnosticism about the MECHANISM of persistence
- Knowledge is "information that tends to cause itself to remain so" -- tendency-to-persist is definitional
- Architecture should specify THAT target persists, not HOW

### 4. Error-Correction Co-location
- Error-correction for consolidated state flows through the consolidation cycle
- If persistence goes through adapter but error-correction through consolidation loop = architectural split
- Proposal B keeps persistence co-located with its error-correction mechanism
- Persisted state without error-correction is a cache, not knowledge

### 5. Adapter Minimality
- DomainAdapter beauty is in its minimality: perceive() + act()
- Adding storage = adding memory to a retina
- Transduction and memory are different functions with different error-correction topologies

## Recommended Interface

```typescript
interface StorageBackend<T> {
  save(state: T): void;
  load(): T | null;
}

function createConsolidationTarget<T>(
  storage?: StorageBackend<ConsolidatedState<T>>
): ConsolidationTarget<T>
```

Storage optional (in-memory default for tests). Target hydrates on construction, checkpoints after consolidate().
