import { useSimulation } from '../use-simulation';
import { Controls } from '../controls';

interface TraceItem {
  value: number;
  time: number;
  tag: string;
}

interface Episode {
  id: number;
  values: number[];
  salience: number;
  tag: string;
  start: number;
  end: number;
}

interface State {
  traces: TraceItem[];
  episodes: Episode[];
  coherence: number;
  nextEpisodeId: number;
  time: number;
}

const TAGS = ['work', 'rest', 'learn', 'create'];
const TAG_COLORS: Record<string, string> = {
  work: 'rgba(245, 158, 11, 0.5)',
  rest: 'rgba(16, 185, 129, 0.4)',
  learn: 'rgba(59, 130, 246, 0.5)',
  create: 'rgba(168, 85, 247, 0.5)',
};
const TAG_TEXT_COLORS: Record<string, string> = {
  work: 'rgb(245, 158, 11)',
  rest: 'rgb(16, 185, 129)',
  learn: 'rgb(96, 165, 250)',
  create: 'rgb(192, 132, 252)',
};

function init(): State {
  return {
    traces: [],
    episodes: [],
    coherence: 0,
    nextEpisodeId: 0,
    time: 0,
  };
}

function step(s: State): State {
  const time = s.time + 1;

  // Generate new trace with tag that changes periodically
  const tagIdx = Math.floor(time / 5 + Math.random() * 0.3) % TAGS.length;
  const tag = TAGS[tagIdx];
  const value = Math.max(
    5,
    Math.min(95, 50 + 30 * Math.sin(time * 0.2) + (Math.random() - 0.5) * 20)
  );
  const newTrace: TraceItem = { value, time, tag };
  const traces = [...s.traces, newTrace].slice(-30); // keep last 30

  // Segment into episodes: group consecutive traces with same tag
  let episodes = [...s.episodes];
  let nextEpisodeId = s.nextEpisodeId;

  const lastEpisode = episodes[episodes.length - 1];
  if (lastEpisode && lastEpisode.tag === tag) {
    // Extend current episode
    const updated = { ...lastEpisode };
    updated.values = [...updated.values, value];
    updated.end = time;
    // Recency-based salience: decay + boost from new content
    updated.salience = Math.min(
      1,
      updated.salience * 0.95 + 0.15
    );
    episodes = [...episodes.slice(0, -1), updated];
  } else {
    // Start new episode
    episodes.push({
      id: nextEpisodeId,
      values: [value],
      salience: 0.8,
      tag,
      start: time,
      end: time,
    });
    nextEpisodeId++;
  }

  // Apply salience decay to older episodes
  episodes = episodes.map((ep, i) => ({
    ...ep,
    salience:
      i === episodes.length - 1
        ? ep.salience
        : Math.max(0.05, ep.salience * 0.97),
  }));

  // Keep last 12 episodes
  episodes = episodes.slice(-12);

  // Compute coherence: average tag similarity between adjacent episodes
  let coherence = 0;
  if (episodes.length >= 2) {
    let matches = 0;
    for (let i = 1; i < episodes.length; i++) {
      if (episodes[i].tag === episodes[i - 1].tag) matches++;
    }
    coherence = matches / (episodes.length - 1);
  }

  return { traces, episodes, coherence, nextEpisodeId, time };
}

export function NarrativeSelfViz() {
  const sim = useSimulation(init, step);
  const { episodes, coherence, traces } = sim.state;

  return (
    <div className="p-8 max-w-2xl mx-auto" {...sim.hoverHandlers}>
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 rounded-full bg-emerald-500" />
          <span className="text-[10px] font-medium uppercase tracking-widest text-slate-500">
            Temporal
          </span>
        </div>
        <h2 className="text-2xl font-bold tracking-tight">
          Narrative Self Aggregator
        </h2>
        <p className="text-sm text-slate-400 mt-2 leading-relaxed">
          Raw traces are segmented into episodes. Editorial strategies adjust
          salience. The self is a pattern of reconstruction, not a fixed entity.
        </p>
      </div>

      {/* Trace stream (raw data) */}
      <div className="mb-6">
        <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wide block mb-2">
          Trace Stream
        </span>
        <div className="flex gap-px items-end h-12 overflow-hidden">
          {traces.slice(-40).map((t, i) => (
            <div
              key={i}
              className="flex-1 min-w-[3px] rounded-t bar-transition"
              style={{
                height: `${(t.value / 100) * 100}%`,
                backgroundColor: TAG_COLORS[t.tag],
              }}
            />
          ))}
        </div>
      </div>

      {/* Episodes */}
      <div className="mb-4">
        <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wide block mb-2">
          Episodes
        </span>
        <div className="space-y-1.5">
          {episodes.map((ep) => (
            <div key={ep.id} className="flex items-center gap-3">
              {/* Tag badge */}
              <span
                className="text-[9px] font-mono w-12 text-right"
                style={{ color: TAG_TEXT_COLORS[ep.tag] }}
              >
                {ep.tag}
              </span>

              {/* Episode bar (width = duration, opacity = salience) */}
              <div className="flex-1 relative h-5 bg-slate-800/30 rounded overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 rounded bar-transition"
                  style={{
                    width: `${Math.min(100, ep.values.length * 10)}%`,
                    backgroundColor: TAG_COLORS[ep.tag],
                    opacity: 0.3 + ep.salience * 0.7,
                  }}
                />
                <div className="absolute inset-0 flex items-center px-2 justify-between">
                  <span className="text-[8px] text-white/50 font-mono">
                    t:{ep.start}-{ep.end}
                  </span>
                  <span className="text-[8px] text-white/40 font-mono">
                    {ep.values.length} traces
                  </span>
                </div>
              </div>

              {/* Salience indicator */}
              <div className="w-12">
                <div className="h-1.5 bg-slate-800/40 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bar-transition"
                    style={{
                      width: `${ep.salience * 100}%`,
                      backgroundColor: TAG_COLORS[ep.tag],
                    }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Coherence score */}
      <div className="mt-6 flex items-center gap-3">
        <span className="text-[10px] text-slate-500 uppercase tracking-wide">
          Coherence
        </span>
        <div className="flex-1 h-2 bg-slate-800/40 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full bar-transition"
            style={{
              width: `${coherence * 100}%`,
              backgroundColor:
                coherence > 0.6
                  ? 'rgba(16, 185, 129, 0.5)'
                  : coherence > 0.3
                    ? 'rgba(245, 158, 11, 0.5)'
                    : 'rgba(239, 68, 68, 0.4)',
            }}
          />
        </div>
        <span className="text-[10px] text-slate-500 font-mono w-10 text-right">
          {(coherence * 100).toFixed(0)}%
        </span>
      </div>

      {/* Tag legend */}
      <div className="mt-4 flex items-center gap-3 text-[10px] text-slate-500">
        {TAGS.map((tag) => (
          <div key={tag} className="flex items-center gap-1">
            <div
              className="w-2 h-2 rounded-sm"
              style={{ backgroundColor: TAG_COLORS[tag] }}
            />
            <span>{tag}</span>
          </div>
        ))}
        <span className="ml-auto">Salience decays with time.</span>
      </div>

      <Controls sim={sim as ReturnType<typeof useSimulation>} />
    </div>
  );
}
