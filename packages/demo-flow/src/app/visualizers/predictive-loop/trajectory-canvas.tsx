import { getLayerTrace, MOTION_PATTERNS, type State } from './utils';

export function TrajectoryCanvas({ state }: { state: State }) {
  const { position, trace, phase, trail, predictionTrail, regimeIndex } = state;
  const pos = getLayerTrace(trace, 0);
  const ghost = pos.prediction;
  const regime = MOTION_PATTERNS[regimeIndex % MOTION_PATTERNS.length];
  const showError = phase === 'compare';

  return (
    <svg
      viewBox="0 0 400 300"
      className="w-full rounded-lg border border-slate-700/40"
      style={{ background: '#0c0f14' }}
    >
      {/* Grid dots */}
      {Array.from({ length: 9 }, (_, xi) =>
        Array.from({ length: 6 }, (_, yi) => (
          <circle
            key={`${xi}-${yi}`}
            cx={40 + xi * 40}
            cy={30 + yi * 48}
            r={0.6}
            fill="rgba(148, 163, 184, 0.12)"
          />
        )),
      )}

      {/* Actual trail (fading segments) */}
      {trail.length > 1 &&
        trail
          .slice(1)
          .map((p, i) => (
            <line
              key={`t${i}`}
              x1={trail[i].x}
              y1={trail[i].y}
              x2={p.x}
              y2={p.y}
              stroke={`rgba(139, 92, 246, ${0.05 + (i / (trail.length - 1)) * 0.3})`}
              strokeWidth={1.5}
              strokeLinecap="round"
            />
          ))}

      {/* Prediction trail (fading dashed segments) */}
      {predictionTrail.length > 1 &&
        predictionTrail
          .slice(1)
          .map((p, i) => (
            <line
              key={`pt${i}`}
              x1={predictionTrail[i].x}
              y1={predictionTrail[i].y}
              x2={p.x}
              y2={p.y}
              stroke={`rgba(139, 92, 246, ${0.03 + (i / (predictionTrail.length - 1)) * 0.15})`}
              strokeWidth={1}
              strokeDasharray="3 2"
              strokeLinecap="round"
            />
          ))}

      {/* Error vector (prediction → actual) */}
      {showError && pos.errorMag > 2 && (
        <line
          x1={ghost.x}
          y1={ghost.y}
          x2={position.x}
          y2={position.y}
          stroke="rgba(239, 68, 68, 0.6)"
          strokeWidth={1.5}
          strokeLinecap="round"
        />
      )}

      {/* Prediction ghost dot */}
      <circle cx={ghost.x} cy={ghost.y} r={6} fill="rgba(139, 92, 246, 0.25)" />

      {/* Actual dot glow + solid */}
      <circle
        cx={position.x}
        cy={position.y}
        r={10}
        fill="rgba(139, 92, 246, 0.12)"
      />
      <circle cx={position.x} cy={position.y} r={5} fill="rgb(139, 92, 246)" />

      {/* Regime label */}
      <text
        x={12}
        y={18}
        fill="rgba(148, 163, 184, 0.4)"
        fontSize={9}
        fontFamily="monospace"
      >
        {regime.label}
      </text>

      {/* Phase indicator */}
      <text
        x={388}
        y={18}
        fill={
          phase === 'predict'
            ? 'rgba(139, 92, 246, 0.5)'
            : phase === 'compare'
              ? 'rgba(239, 68, 68, 0.5)'
              : 'rgba(16, 185, 129, 0.5)'
        }
        fontSize={9}
        fontFamily="monospace"
        textAnchor="end"
      >
        {phase.toUpperCase()}
      </text>
    </svg>
  );
}
