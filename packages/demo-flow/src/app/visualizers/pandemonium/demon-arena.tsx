import {
  DEMON_SPECS,
  PHASE_META,
  SCENARIOS,
  type State,
  type StrategyId,
} from './utils';

// ── Layout constants ───────────────────────────────────────────────────────

const CX = 200;
const CY = 200;
const RING_R = 140;
const NODE_R = 12;
const LABEL_R = 170;

// Clockwise from top: explore, fight, forage, rest, socialize, flee
// Semantic: top=neutral, right=assertive, bottom=passive, left=avoidant
const DEMON_ORDER: readonly string[] = [
  'explore',
  'fight',
  'forage',
  'rest',
  'socialize',
  'flee',
];

interface DemonPos {
  x: number;
  y: number;
  angle: number;
}

function demonPosition(index: number): DemonPos {
  const angle = -90 + index * 60;
  const rad = (angle * Math.PI) / 180;
  return {
    x: CX + RING_R * Math.cos(rad),
    y: CY + RING_R * Math.sin(rad),
    angle,
  };
}

type Anchor = 'start' | 'middle' | 'end';

function labelPosition(pos: DemonPos): {
  x: number;
  y: number;
  anchor: Anchor;
} {
  const rad = (pos.angle * Math.PI) / 180;
  const x = CX + LABEL_R * Math.cos(rad);
  const y = CY + LABEL_R * Math.sin(rad);
  // Normalize angle to [0, 360) for reliable quadrant checks
  const norm = ((pos.angle % 360) + 360) % 360;
  let anchor: Anchor;
  if ((norm >= 250 && norm <= 290) || (norm >= 70 && norm <= 110)) {
    anchor = 'middle';
  } else if (norm > 290 || norm < 70) {
    anchor = 'start';
  } else {
    anchor = 'end';
  }
  return { x, y, anchor };
}

function beamPoints(pos: DemonPos, strength: number): string {
  const reach = 0.3 + strength * 0.55;
  const tipX = pos.x + (CX - pos.x) * reach;
  const tipY = pos.y + (CY - pos.y) * reach;

  // Perpendicular direction for beam width
  const dx = CX - pos.x;
  const dy = CY - pos.y;
  const len = Math.sqrt(dx * dx + dy * dy);
  const nx = -dy / len;
  const ny = dx / len;

  const baseWidth = 4 + strength * 12;
  const tipWidth = 1 + strength * 3;

  // Base points (at demon node)
  const bx1 = pos.x + nx * baseWidth;
  const by1 = pos.y + ny * baseWidth;
  const bx2 = pos.x - nx * baseWidth;
  const by2 = pos.y - ny * baseWidth;

  // Tip points (toward center)
  const tx1 = tipX + nx * tipWidth;
  const ty1 = tipY + ny * tipWidth;
  const tx2 = tipX - nx * tipWidth;
  const ty2 = tipY - ny * tipWidth;

  return `${bx1},${by1} ${tx1},${ty1} ${tx2},${ty2} ${bx2},${by2}`;
}

// ── Component ──────────────────────────────────────────────────────────────

export function DemonArena({
  state,
  strategy,
}: {
  state: State;
  strategy: StrategyId;
}) {
  const scenario = SCENARIOS[state.scenarioIndex % SCENARIOS.length];
  const phaseMeta = PHASE_META[state.phase];
  const showBids = state.phase !== 'broadcast';
  const isResolve = state.phase === 'resolve';

  // Map demons to ring positions
  const positioned = DEMON_ORDER.map((id, i) => {
    const def = DEMON_SPECS.find((d) => d.id === id)!;
    const demon = state.demons.find((d) => d.id === id)!;
    const pos = demonPosition(i);
    return { def, demon, pos, index: i };
  });

  // Grid dots
  const gridDots: { x: number; y: number }[] = [];
  for (let gx = 40; gx < 400; gx += 40) {
    for (let gy = 40; gy < 400; gy += 40) {
      const dist = Math.sqrt((gx - CX) ** 2 + (gy - CY) ** 2);
      if (dist > 30 && dist < 190) {
        gridDots.push({ x: gx, y: gy });
      }
    }
  }

  return (
    <div className="w-full">
      <svg viewBox="0 0 400 400" className="w-full">
        {/* 1. Background */}
        <rect width="400" height="400" fill="#0c0f14" rx="8" />

        {/* 2. Grid dots */}
        {gridDots.map((dot, i) => (
          <circle
            key={`grid-${i}`}
            cx={dot.x}
            cy={dot.y}
            r={0.5}
            fill="rgb(51, 65, 85)"
            opacity={0.3}
          />
        ))}

        {/* 3. Ring guide */}
        <circle
          cx={CX}
          cy={CY}
          r={RING_R}
          fill="none"
          stroke="rgb(51, 65, 85)"
          strokeWidth={0.5}
          strokeDasharray="4 6"
          opacity={0.2}
        />

        {/* 4. Broadcast ripple */}
        {state.phase === 'broadcast' && (
          <circle
            cx={CX}
            cy={CY}
            r={50}
            fill="none"
            stroke="rgb(139, 92, 246)"
            strokeWidth={1}
            opacity={0.15}
          >
            <animate
              attributeName="r"
              from="30"
              to="120"
              dur="0.8s"
              repeatCount="indefinite"
            />
            <animate
              attributeName="opacity"
              from="0.2"
              to="0"
              dur="0.8s"
              repeatCount="indefinite"
            />
          </circle>
        )}

        {/* 5. Energy beams */}
        {showBids &&
          positioned.map(({ demon, pos }) => {
            let opacity: number;
            if (!isResolve) {
              opacity = 0.15 + demon.bid * 0.6;
            } else if (strategy === 'wta') {
              opacity = demon.isWinner ? 0.7 + demon.bid * 0.3 : 0.05;
            } else if (strategy === 'top3') {
              opacity = demon.isWinner ? 0.3 + demon.bid * 0.5 : 0.05;
            } else {
              // softmax — all visible, scaled by weight
              opacity = 0.1 + demon.softmaxWeight * 0.7;
            }

            const strength =
              isResolve && !demon.isWinner && strategy !== 'softmax'
                ? demon.bid * 0.15
                : demon.bid;

            return (
              <polygon
                key={`beam-${demon.id}`}
                points={beamPoints(pos, strength)}
                fill={demon.color}
                opacity={opacity}
                className="arena-transition"
              />
            );
          })}

        {/* 6. Center decision zone */}
        <circle cx={CX} cy={CY} r={30} fill="#141820" opacity={0.9} />
        <circle
          cx={CX}
          cy={CY}
          r={30}
          fill="none"
          stroke="rgb(51, 65, 85)"
          strokeWidth={0.5}
          opacity={0.3}
        />

        {/* Center tint to winner color on resolve */}
        {isResolve &&
          (() => {
            const winner = [...state.demons].sort((a, b) => b.bid - a.bid)[0];
            return (
              <circle
                cx={CX}
                cy={CY}
                r={28}
                fill={winner.color}
                opacity={0.1}
                className="arena-transition"
              />
            );
          })()}

        {/* Center text */}
        <text
          x={CX}
          y={CY - 6}
          textAnchor="middle"
          fill="rgb(148, 163, 184)"
          fontSize={10}
          fontFamily="ui-monospace, monospace"
        >
          {scenario.label}
        </text>
        <text
          x={CX}
          y={CY + 10}
          textAnchor="middle"
          fontSize={9}
          fontWeight="bold"
          fontFamily="ui-monospace, monospace"
        >
          <tspan
            fill={
              state.phase === 'broadcast'
                ? 'rgb(167, 139, 250)'
                : state.phase === 'compete'
                  ? 'rgb(251, 191, 36)'
                  : 'rgb(52, 211, 153)'
            }
          >
            {phaseMeta.label}
          </tspan>
        </text>

        {/* 7. Demon node circles */}
        {positioned.map(({ demon, pos }) => {
          const nodeOpacity = showBids ? 0.2 + demon.bid * 0.8 : 0.2;

          return (
            <circle
              key={`node-${demon.id}`}
              cx={pos.x}
              cy={pos.y}
              r={NODE_R}
              fill={demon.color}
              opacity={nodeOpacity}
              className="arena-transition"
            />
          );
        })}

        {/* 8. Winner glow halos */}
        {isResolve &&
          positioned.map(({ demon, pos }) => {
            if (!demon.isWinner) return null;
            return (
              <circle
                key={`glow-${demon.id}`}
                cx={pos.x}
                cy={pos.y}
                r={18}
                fill="none"
                stroke={demon.color}
                strokeWidth={2}
                opacity={0.3}
                className="arena-transition"
              />
            );
          })}

        {/* WTA star marker on winner */}
        {isResolve &&
          strategy === 'wta' &&
          positioned.map(({ demon, pos }) => {
            if (!demon.isWinner) return null;
            return (
              <text
                key={`star-${demon.id}`}
                x={pos.x}
                y={pos.y + 4}
                textAnchor="middle"
                fontSize={12}
                fill="white"
                opacity={0.9}
              >
                &#9733;
              </text>
            );
          })}

        {/* Top-3 dashed connection lines */}
        {isResolve &&
          strategy === 'top3' &&
          positioned.map(({ demon, pos }) => {
            if (!demon.isWinner) return null;
            return (
              <line
                key={`dash-${demon.id}`}
                x1={pos.x}
                y1={pos.y}
                x2={CX}
                y2={CY}
                stroke={demon.color}
                strokeWidth={1}
                strokeDasharray="3 4"
                opacity={0.3}
              />
            );
          })}

        {/* 9. Labels + bids + percentages */}
        {positioned.map(({ demon, pos }) => {
          const lbl = labelPosition(pos);
          return (
            <g key={`label-${demon.id}`}>
              {/* Name */}
              <text
                x={lbl.x}
                y={lbl.y}
                textAnchor={lbl.anchor}
                fill="rgb(148, 163, 184)"
                fontSize={10}
                fontFamily="ui-sans-serif, system-ui, sans-serif"
              >
                {demon.name}
              </text>

              {/* Bid value (during compete/resolve) */}
              {showBids && (
                <text
                  x={pos.x}
                  y={pos.y + NODE_R + 12}
                  textAnchor="middle"
                  fill="rgb(100, 116, 139)"
                  fontSize={8}
                  fontFamily="ui-monospace, monospace"
                >
                  {demon.bid.toFixed(2)}
                </text>
              )}

              {/* Softmax percentage */}
              {isResolve && strategy === 'softmax' && (
                <text
                  x={pos.x}
                  y={pos.y - NODE_R - 5}
                  textAnchor="middle"
                  fill={demon.color}
                  fontSize={9}
                  fontWeight="bold"
                  fontFamily="ui-monospace, monospace"
                  opacity={0.8}
                >
                  {(demon.softmaxWeight * 100).toFixed(0)}%
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
