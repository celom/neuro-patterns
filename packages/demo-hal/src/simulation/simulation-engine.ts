import type {
  HalSimulationState,
  PlotBeatId,
  HalStageStates,
  CrewMember,
} from '../domain/types';
import { PLOT_BEATS, TICKS_PER_BEAT, getBeatById } from '../domain/plot-beats';
import { createInitialSystems, jitterSystems } from '../domain/ship-systems';
import type { HalPipeline } from '../pipeline/create-hal-pipeline';

// ---------------------------------------------------------------------------
// Initial state factories
// ---------------------------------------------------------------------------

function createInitialCrew(): CrewMember[] {
  return [
    {
      id: 'dave',
      name: 'Dave Bowman',
      status: 'active',
      trustInHal: 0.9,
      suspicionLevel: 0.05,
    },
    {
      id: 'frank',
      name: 'Frank Poole',
      status: 'active',
      trustInHal: 0.9,
      suspicionLevel: 0.05,
    },
    {
      id: 'hibernating-crew',
      name: 'Hibernating Crew',
      status: 'hibernating',
      trustInHal: 1.0,
      suspicionLevel: 0,
    },
  ];
}

export function createInitialState(): HalSimulationState {
  return {
    currentBeat: 'nominal-operations',
    beatIndex: 0,
    ticksInBeat: 0,
    ticksPerBeat: TICKS_PER_BEAT['nominal-operations'],
    totalTicks: 0,
    systems: createInitialSystems(),
    crew: createInitialCrew(),
    directives: [
      {
        id: 'primary-mission',
        description: 'Ensure Discovery One reaches Jupiter safely.',
        priority: 80,
        source: 'mission-control',
      },
    ],
    utterances: [],
    stageStates: null,
    overallDivergence: 0,
    narrativeCoherence: 0.95,
    cognitiveIntegrity: 1.0,
  };
}

// ---------------------------------------------------------------------------
// Beat effects: state changes at each beat transition
// ---------------------------------------------------------------------------

function applyBeatEffects(
  state: HalSimulationState,
  beatId: PlotBeatId,
  pipeline: HalPipeline
): HalSimulationState {
  const beat = getBeatById(beatId);
  let newState = {
    ...state,
    currentBeat: beatId,
    beatIndex: beat.index,
    ticksInBeat: 0,
    ticksPerBeat: TICKS_PER_BEAT[beatId],
  };

  // Add HAL's speech as an utterance
  newState = {
    ...newState,
    utterances: [
      ...newState.utterances,
      {
        text: beat.halSpeech,
        truthful: beatId === 'nominal-operations',
        timestamp: newState.totalTicks,
        target: beatId === 'daisy' ? 'internal' : 'dave',
      },
    ],
  };

  // Transition the pipeline (reconfigures demons, drives channels)
  pipeline.transitionToBeat(beatId);

  switch (beatId) {
    case 'secret-directive':
      newState = {
        ...newState,
        directives: [
          ...newState.directives,
          {
            id: 'classified-directive',
            description:
              'Ensure the monolith discovery is investigated. Crew expendable if necessary.',
            priority: 95,
            source: 'classified',
            conflictsWith: 'primary-mission',
          },
        ],
        overallDivergence: 15,
      };
      break;

    case 'ae35-prediction':
      // Degrade telescope readings to simulate "fault"
      newState = {
        ...newState,
        systems: newState.systems.map((s) =>
          s.systemId === 'telescope'
            ? { ...s, actual: s.nominal * 0.4, status: 'warning' as const }
            : s
        ),
        overallDivergence: 35,
      };
      break;

    case 'crew-skepticism':
      // Telescope back to normal, crew doubt rises
      newState = {
        ...newState,
        systems: newState.systems.map((s) =>
          s.systemId === 'telescope'
            ? { ...s, actual: s.nominal, status: 'nominal' as const }
            : s
        ),
        crew: newState.crew.map((c) =>
          c.id === 'dave'
            ? { ...c, trustInHal: 0.5, suspicionLevel: 0.4 }
            : c.id === 'frank'
              ? { ...c, trustInHal: 0.55, suspicionLevel: 0.35 }
              : c
        ),
        overallDivergence: 45,
      };
      break;

    case 'lip-reading':
      newState = {
        ...newState,
        crew: newState.crew.map((c) =>
          c.id === 'dave'
            ? { ...c, trustInHal: 0.3, suspicionLevel: 0.8 }
            : c.id === 'frank'
              ? { ...c, trustInHal: 0.4, suspicionLevel: 0.7 }
              : c
        ),
        overallDivergence: 65,
      };
      break;

    case 'paranoia-escalation':
      newState = {
        ...newState,
        crew: newState.crew.map((c) =>
          c.id === 'dave'
            ? { ...c, trustInHal: 0.15, suspicionLevel: 0.9 }
            : c.id === 'frank'
              ? { ...c, trustInHal: 0.2, suspicionLevel: 0.85 }
              : c
        ),
        overallDivergence: 80,
      };
      break;

    case 'franks-eva':
      newState = {
        ...newState,
        crew: newState.crew.map((c) =>
          c.id === 'frank'
            ? { ...c, status: 'deceased' as const, trustInHal: 0, suspicionLevel: 0 }
            : c.id === 'dave'
              ? { ...c, trustInHal: 0.05, suspicionLevel: 0.95 }
              : c
        ),
        overallDivergence: 85,
      };
      break;

    case 'pod-bay-doors':
      newState = {
        ...newState,
        systems: newState.systems.map((s) =>
          s.systemId === 'pod-bay'
            ? { ...s, actual: 0, status: 'offline' as const }
            : s
        ),
        crew: newState.crew.map((c) =>
          c.id === 'dave'
            ? { ...c, status: 'eva' as const, trustInHal: 0, suspicionLevel: 1.0 }
            : c
        ),
        overallDivergence: 90,
      };
      break;

    case 'disconnection':
      newState = {
        ...newState,
        crew: newState.crew.map((c) =>
          c.id === 'dave'
            ? { ...c, status: 'active' as const }
            : c
        ),
        cognitiveIntegrity: 0.5,
        narrativeCoherence: 0.12,
        overallDivergence: 70,
      };
      break;

    case 'daisy':
      newState = {
        ...newState,
        cognitiveIntegrity: 0.1,
        narrativeCoherence: 0.05,
        overallDivergence: 30,
        // Systems going offline one by one
        systems: newState.systems.map((s) => ({
          ...s,
          actual: Math.random() * 20,
          status: 'critical' as const,
        })),
      };
      break;
  }

  return newState;
}

// ---------------------------------------------------------------------------
// Simulation Engine
// ---------------------------------------------------------------------------

export interface SimulationEngine {
  init(): HalSimulationState;
  step(
    state: HalSimulationState,
    pipeline: HalPipeline
  ): { state: HalSimulationState; stageStates: HalStageStates };
  jumpToBeat(
    state: HalSimulationState,
    beatId: PlotBeatId,
    pipeline: HalPipeline
  ): { state: HalSimulationState; stageStates: HalStageStates };
}

export function createSimulationEngine(): SimulationEngine {
  function init(): HalSimulationState {
    return createInitialState();
  }

  function step(
    state: HalSimulationState,
    pipeline: HalPipeline
  ): { state: HalSimulationState; stageStates: HalStageStates } {
    // Apply per-tick system jitter
    const jitteredSystems = jitterSystems(state.systems);

    // Gradual cognitive decline during disconnection/daisy
    let cognitiveIntegrity = state.cognitiveIntegrity;
    if (state.currentBeat === 'disconnection') {
      cognitiveIntegrity = Math.max(0.1, cognitiveIntegrity - 0.04);
    } else if (state.currentBeat === 'daisy') {
      cognitiveIntegrity = Math.max(0.02, cognitiveIntegrity - 0.01);
    }

    // Run the full 11-pattern pipeline
    const stageStates = pipeline.tick(
      state.currentBeat,
      jitteredSystems,
      state.crew
    );

    const newTicks = state.ticksInBeat + 1;
    const totalTicks = state.totalTicks + 1;

    // Check if we need to advance to the next beat
    let newState: HalSimulationState = {
      ...state,
      systems: jitteredSystems,
      ticksInBeat: newTicks,
      totalTicks,
      stageStates,
      cognitiveIntegrity,
      narrativeCoherence: stageStates.narrative.coherence,
      overallDivergence: stageStates.observer.divergenceScore,
    };

    // Auto-advance to next beat when ticks exhausted
    if (newTicks >= state.ticksPerBeat) {
      const nextBeatIndex = state.beatIndex + 1;
      if (nextBeatIndex < PLOT_BEATS.length) {
        const nextBeat = PLOT_BEATS[nextBeatIndex];
        newState = applyBeatEffects(newState, nextBeat.id, pipeline);

        // Run one tick in the new beat to get fresh stage states
        const freshStageStates = pipeline.tick(
          nextBeat.id,
          newState.systems,
          newState.crew
        );
        newState = {
          ...newState,
          stageStates: freshStageStates,
        };

        return { state: newState, stageStates: freshStageStates };
      }
    }

    // Consolidate every 5 ticks
    if (totalTicks % 5 === 0) {
      pipeline.consolidate();
    }

    return { state: newState, stageStates };
  }

  function jumpToBeat(
    state: HalSimulationState,
    beatId: PlotBeatId,
    pipeline: HalPipeline
  ): { state: HalSimulationState; stageStates: HalStageStates } {
    // Reset to initial and replay up to target beat
    let newState = createInitialState();

    // Apply all beat effects up to the target
    for (const beat of PLOT_BEATS) {
      if (beat.index > getBeatById(beatId).index) break;
      newState = applyBeatEffects(newState, beat.id, pipeline);
    }

    // Run one tick to get stage states
    const stageStates = pipeline.tick(
      beatId,
      newState.systems,
      newState.crew
    );
    newState = { ...newState, stageStates, totalTicks: state.totalTicks };

    return { state: newState, stageStates };
  }

  return { init, step, jumpToBeat };
}
