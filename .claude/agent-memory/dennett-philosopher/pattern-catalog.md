# Neuro Patterns: Full Catalog Notes

## Composability Map

```
                     [User Illusion Facade] (8)
                            |
                    presents coherent view of
                            |
                    [Narrative Self] (6)
                      /           \
             constructs from     monitored by
                /                       \
    [Multiple Drafts] (2)    [Heterophenomenological Observer] (5)
         |         \                    |
    editors are     fame via      collects reports from
         |           \                  |
    [Pandemonium] (3)  \          [Intentional Stance Adapter] (1)
         |              \               |
    demons built from    \        wraps all components
         |                \
    [Competence w/o       [Evolutionary Tinkerer] (9)
     Comprehension] (4)         |
         |               discovers via
    analyzed by               |
         |          [Free-Floating Rationale Detector] (7)
         |
    ~~ resists ~~> [Cartesian Gravity Well] (10) <~~ anti-pattern
```

## Pattern 12 (Implemented): Afferent Transducer
- Direction: world-to-mind (causal transduction), opposite of Intentional Stance (mind-to-world)
- Anti-Cartesian: independent dimension checks (no cross-access), multiple drafts (no Singleton Interpretation)
- Multiple Drafts enforced: DraftStrategy must produce >=2 drafts; dualRouteDraftStrategy produces subcortical + cortical
- Anti-patterns: The Appraiser, The Singleton Interpretation, The Omniscient Sensor, The Comprehending Transducer
- Named "Afferent" not "Appraisal" to avoid homuncular connotations
- Composition: bidirectional with Dial (drives + gain hooks), Pandemonium (demon modulation), GW (salience), Observer (drafts as self-reports)

## Pattern Relationships (Adjacency)
- IntentionalStance: foundational, wraps all others
- MultipleDrafts + Pandemonium: editors = demons
- Pandemonium + CompetenceWithout: demons are deliberately stupid
- MultipleDrafts + NarrativeSelf: narrative woven from famous drafts
- HeterophenomenologicalObserver: monitors all patterns externally
- UserIllusionFacade: outward-facing layer wrapping everything
- EvolutionaryTinkerer + FreeFloatingRationale: evolution creates, detector discovers
- CartesianGravityWell: what happens when you fail to apply the others

## Implementation Priority (suggested)
1. Core interfaces: IntentionalStance, CompetenceWithout
2. Process patterns: MultipleDrafts, Pandemonium
3. Emergent patterns: NarrativeSelf, UserIllusion
4. Meta patterns: HeterophenomenologicalObserver, FreeFloatingRationale, EvolutionaryTinkerer
5. Anti-pattern documentation: CartesianGravityWell
