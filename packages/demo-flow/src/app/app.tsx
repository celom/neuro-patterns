import { useState, type FC } from 'react';
import { PredictiveLoopViz } from './visualizers/predictive-loop';
import { PandemoniumViz } from './visualizers/pandemonium';
import { GlobalWorkspaceViz } from './visualizers/global-workspace';
import { AdaptiveRepertoireViz } from './visualizers/adaptive-repertoire';
import { MemoryConsolidationViz } from './visualizers/memory-consolidation';
import { NarrativeSelfViz } from './visualizers/narrative-self';
import { ObserverViz } from './visualizers/observer';
import { NeuromodulatoryDialViz } from './visualizers/neuromodulatory-dial';
import { CounterfactualViz } from './visualizers/counterfactual';
import { IntentionalStanceViz } from './visualizers/intentional-stance';

interface PatternEntry {
  id: string;
  name: string;
  component: FC;
}

interface TierGroup {
  name: string;
  color: string;
  patterns: PatternEntry[];
}

const TIERS: TierGroup[] = [
  {
    name: 'Sensory Processing',
    color: '#8b5cf6',
    patterns: [
      {
        id: 'predictive-loop',
        name: 'Predictive Loop',
        component: PredictiveLoopViz,
      },
      {
        id: 'pandemonium',
        name: 'Pandemonium Engine',
        component: PandemoniumViz,
      },
    ],
  },
  {
    name: 'Integration',
    color: '#3b82f6',
    patterns: [
      {
        id: 'global-workspace',
        name: 'Global Workspace',
        component: GlobalWorkspaceViz,
      },
      {
        id: 'adaptive-repertoire',
        name: 'Adaptive Repertoire',
        component: AdaptiveRepertoireViz,
      },
    ],
  },
  {
    name: 'Temporal',
    color: '#10b981',
    patterns: [
      {
        id: 'memory-consolidation',
        name: 'Memory Consolidation',
        component: MemoryConsolidationViz,
      },
      {
        id: 'narrative-self',
        name: 'Narrative Self',
        component: NarrativeSelfViz,
      },
    ],
  },
  {
    name: 'Meta-Cognition',
    color: '#f59e0b',
    patterns: [
      { id: 'observer', name: 'Observer', component: ObserverViz },
      {
        id: 'neuromodulatory-dial',
        name: 'Neuromodulatory Dial',
        component: NeuromodulatoryDialViz,
      },
    ],
  },
  {
    name: 'Modal Reasoning',
    color: '#f43f5e',
    patterns: [
      {
        id: 'counterfactual',
        name: 'Counterfactual Engine',
        component: CounterfactualViz,
      },
      {
        id: 'intentional-stance',
        name: 'Intentional Stance',
        component: IntentionalStanceViz,
      },
    ],
  },
];

export function App() {
  const [selectedId, setSelectedId] = useState('predictive-loop');

  const allPatterns = TIERS.flatMap((t) => t.patterns);
  const selected = allPatterns.find((p) => p.id === selectedId)!;
  const Viz = selected.component;

  return (
    <div className="flex h-screen bg-slate-950 text-slate-100 overflow-hidden">
      <nav className="w-64 shrink-0 border-r border-slate-800/60 flex flex-col bg-slate-950">
        <div className="p-5 border-b border-slate-800/60">
          <h1 className="text-lg font-semibold tracking-tight">
            Neuro Patterns
          </h1>
          <p className="text-[11px] text-slate-500 mt-1">
            Interactive Visualizer
          </p>
        </div>
        <div className="flex-1 overflow-auto py-4">
          {TIERS.map((tier) => (
            <div key={tier.name} className="mb-5">
              <div className="px-5 flex items-center gap-2 mb-1.5">
                <div
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: tier.color }}
                />
                <span className="text-[10px] font-medium uppercase tracking-widest text-slate-500">
                  {tier.name}
                </span>
              </div>
              {tier.patterns.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setSelectedId(p.id)}
                  className={`w-full text-left px-5 py-1.5 text-sm transition-colors cursor-pointer ${
                    selectedId === p.id
                      ? 'text-white bg-slate-800/50'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          ))}
        </div>
      </nav>

      <main className="flex-1 overflow-auto">
        <Viz key={selectedId} />
      </main>
    </div>
  );
}

export default App;
