// ---------------------------------------------------------------------------
// Use Cases: Four perspectives from the three-agent consensus
// ---------------------------------------------------------------------------

export function PredictiveLoopUseCases() {
  return (
    <div className="max-w-3xl mx-auto flex flex-col gap-6">
      {/* Framing paragraph */}
      <div className="bg-surface-raised border border-border-subtle rounded-md px-5 py-4">
        <p className="text-sm text-text-secondary leading-relaxed">
          The Predictive Loop is a conjecture-and-criticism machine. Each
          layer generates a prediction (conjecture) about what the layer
          below should report. When the actual report arrives, the mismatch
          (criticism) drives an update. No layer comprehends the whole —
          each is a specialist that adjusts its own model. What emerges is
          competence without comprehension: the same principle that lets
          evolution produce exquisite design without a designer.
        </p>
      </div>

      {useCases.map((uc, i) => (
        <UseCaseCard key={i} {...uc} index={i} />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

interface UseCase {
  title: string;
  source: string;
  citation: string;
  icon: string;
  layers: { name: string; conjecture: string; refutation: string }[];
  insight: string;
}

const useCases: UseCase[] = [
  {
    title: 'Visual Cortex',
    source: 'Damasio — Neuroscience',
    citation: 'Rao & Ballard (1999), "Predictive Coding in the Visual Cortex"',
    icon: '👁',
    layers: [
      {
        name: 'V1 (edges)',
        conjecture: 'Conjectures edge orientations from retinal input',
        refutation: 'Refuted when actual pixel patterns mismatch predicted edges',
      },
      {
        name: 'V2/V4 (shapes)',
        conjecture: 'Conjectures shape contours from edge combinations',
        refutation:
          'Refuted when edge evidence contradicts predicted shape boundaries',
      },
      {
        name: 'IT cortex (objects)',
        conjecture:
          'Conjectures object identity from shape features and scene context',
        refutation:
          'Refuted when shape evidence is inconsistent with predicted object',
      },
    ],
    insight:
      'Your brain is not passively receiving images. It is generating images top-down and checking them against retinal input. You are hallucinating your visual world and using your eyes to constrain the hallucination. This is why we recognize expected objects faster (low error, little propagation) and unexpected objects slower (high error, full cascade).',
  },
  {
    title: 'Speech in Noise',
    source: 'Damasio — Neuroscience',
    citation:
      'Davis & Johnsrude (2007), "Hearing speech sounds: Top-down influences on the interface between audition and speech perception"',
    icon: '🗣',
    layers: [
      {
        name: 'A1 (acoustics)',
        conjecture: 'Conjectures spectral features from raw audio signal',
        refutation:
          'Refuted by unexpected acoustic patterns in the waveform',
      },
      {
        name: 'STG (phonemes)',
        conjecture:
          'Conjectures phoneme sequences from acoustic feature patterns',
        refutation:
          'Refuted when acoustic evidence contradicts expected phoneme',
      },
      {
        name: "IFG / Broca's (words)",
        conjecture:
          'Conjectures word identity from phoneme sequences and grammatical context',
        refutation:
          'Refuted when phoneme evidence is inconsistent with predicted word',
      },
    ],
    insight:
      "The cocktail party effect is predictive coding in action. Your brain's word-level conjectures literally shape what you hear at the phoneme level. In a noisy restaurant, your language model fills in what the acoustic signal cannot resolve — you hear clearly what is actually garbled because your top-down predictions are strong enough to override the bottom-up noise.",
  },
  {
    title: 'The Newsroom Copy Desk',
    source: 'Dennett — Philosophy of Mind',
    citation:
      'Dennett (2017), "From Bacteria to Bach and Back: The Evolution of Minds"',
    icon: '📰',
    layers: [
      {
        name: 'Copy editor (spelling)',
        conjecture: 'Conjectures correct spelling from character patterns',
        refutation: 'Refuted when actual characters violate spelling rules',
      },
      {
        name: 'Fact checker (consistency)',
        conjecture:
          'Conjectures factual accuracy from sentence-level claims',
        refutation:
          'Refuted when claims contradict known facts or earlier statements',
      },
      {
        name: 'Section editor (narrative)',
        conjecture:
          'Conjectures narrative coherence from the overall story arc',
        refutation:
          'Refuted when story structure is inconsistent or implausible',
      },
    ],
    insight:
      "There is no editor-in-chief who reads the final product. Each desk is a specialist that corrects errors at its own level of abstraction. The good story that emerges is a product of distributed error-correction, not of any single comprehending agent. This is competence without comprehension — and it is why you cannot proofread your own writing: your top-down predictions override the bottom-up errors, so you literally cannot see your own typos.",
  },
  {
    title: 'Scientific Hypothesis Testing',
    source: 'Deutsch — Knowledge Theory',
    citation:
      'Popper (1963), "Conjectures and Refutations"; Deutsch (2011), "The Beginning of Infinity"',
    icon: '🔬',
    layers: [
      {
        name: 'Lab data',
        conjecture:
          'Conjectures what specific data points mean given local methodology',
        refutation:
          'Refuted when raw observations contradict the local hypothesis',
      },
      {
        name: 'Theoretical framework',
        conjecture:
          'Conjectures how local patterns fit into a broader explanatory model',
        refutation:
          'Refuted when lab-level evidence is inconsistent with the theory',
      },
      {
        name: 'Paradigm / field review',
        conjecture:
          'Conjectures how this theory fits the broader scientific landscape',
        refutation:
          'Refuted when the theory contradicts established results in adjacent fields',
      },
    ],
    insight:
      "The Predictive Loop is not a feedback control system that happens to be hierarchical. It is an epistemological engine that creates explanatory knowledge at multiple levels simultaneously. Each layer is a little Popper — conjecturing, being refuted, and revising. The hierarchy converges not on a low-error state but on explanations that are hard to vary: if you change any detail, the explanation breaks. This is what distinguishes genuine knowledge creation from mere curve-fitting.",
  },
];

// ---------------------------------------------------------------------------
// Card Component
// ---------------------------------------------------------------------------

function UseCaseCard({
  title,
  source,
  citation,
  icon,
  layers,
  insight,
  index,
}: UseCase & { index: number }) {
  return (
    <div className="bg-surface-raised border border-border-subtle rounded-md overflow-hidden">
      {/* Header */}
      <div className="px-5 py-3 border-b border-border-subtle flex items-center gap-3">
        <span className="text-lg">{icon}</span>
        <div>
          <h3 className="text-sm font-semibold text-text-primary">
            {index + 1}. {title}
          </h3>
          <p className="text-[10px] text-text-muted">
            {source} — {citation}
          </p>
        </div>
      </div>

      {/* Layer mapping */}
      <div className="px-5 py-3">
        <div className="flex flex-col gap-2">
          {layers.map((layer, li) => (
            <div key={li} className="flex gap-3">
              <div className="shrink-0 w-28">
                <span className="text-[11px] font-medium text-neural-400">
                  {layer.name}
                </span>
              </div>
              <div className="flex-1 text-[11px] text-text-secondary">
                <span className="text-neural-300">Conjecture:</span>{' '}
                {layer.conjecture}
                <br />
                <span className="text-synapse-400">Refutation:</span>{' '}
                {layer.refutation}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Insight */}
      <div className="px-5 py-3 border-t border-border-subtle bg-neural-950/20">
        <p className="text-xs text-text-secondary leading-relaxed italic">
          {insight}
        </p>
      </div>
    </div>
  );
}
