import {
  DEPT_DEFS,
  SCENARIOS,
  PHASE_META,
  type State,
  type DeptId,
} from './utils';

// ── Layout constants ──────────────────────────────────────────────────────────

const W = 540;
const H = 420;
const CX = 270;
const CY = 195;
const HUB_R = 38;
const RING_R = 135;
const NODE_R = 26;
const LABEL_R = 170;

// Clockwise from top: fire, police, medical, comms, logistics, intel
const DEPT_ORDER: readonly DeptId[] = [
  'fire',
  'police',
  'medical',
  'comms',
  'logistics',
  'intel',
];

interface DeptPos {
  x: number;
  y: number;
  angle: number;
}

function deptPosition(index: number): DeptPos {
  const angle = -90 + index * 60;
  const rad = (angle * Math.PI) / 180;
  return {
    x: CX + RING_R * Math.cos(rad),
    y: CY + RING_R * Math.sin(rad),
    angle,
  };
}

type Anchor = 'start' | 'middle' | 'end';

function labelPosition(pos: DeptPos): {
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
    // Top (270) and bottom (90) — center the label
    anchor = 'middle';
  } else if (norm > 290 || norm < 70) {
    // Right side (330, 30) — text flows rightward
    anchor = 'start';
  } else {
    // Left side (150, 210) — text flows leftward
    anchor = 'end';
  }
  return { x, y, anchor };
}

/** SVG arc path for a busy indicator around a node */
function busyArc(cx: number, cy: number, r: number, fraction: number): string {
  if (fraction <= 0) return '';
  const clamped = Math.min(fraction, 0.99);
  const startAngle = -90;
  const endAngle = startAngle + clamped * 360;
  const startRad = (startAngle * Math.PI) / 180;
  const endRad = (endAngle * Math.PI) / 180;
  const x1 = cx + r * Math.cos(startRad);
  const y1 = cy + r * Math.sin(startRad);
  const x2 = cx + r * Math.cos(endRad);
  const y2 = cy + r * Math.sin(endRad);
  const largeArc = clamped > 0.5 ? 1 : 0;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function DispatchCanvas({ state }: { state: State }) {
  const scenario = SCENARIOS[state.scenarioIndex];
  const phaseMeta = PHASE_META[state.phase];
  const isPropose = state.phase === 'propose';
  const isCompete = state.phase === 'compete';
  const isBroadcast = state.phase === 'broadcast';
  const isRespond = state.phase === 'respond';

  const winner = state.departments.find((d) => d.isWinner);

  const positioned = DEPT_ORDER.map((id, i) => {
    const def = DEPT_DEFS.find((d) => d.id === id)!;
    const dept = state.departments.find((d) => d.id === id)!;
    const pos = deptPosition(i);
    return { def, dept, pos, index: i };
  });

  // Hub color: winner color during compete/broadcast/respond, neutral otherwise
  const hubFill = (isCompete || isBroadcast || isRespond) && winner
    ? winner.color
    : '#141820';
  const hubFillOpacity = (isCompete || isBroadcast || isRespond) && winner
    ? 0.15
    : 0.9;

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        {/* 0. Defs — arrow markers for propose lines */}
        <defs>
          {positioned.map(({ dept }) => (
            <marker
              key={`arrow-${dept.id}`}
              id={`arrow-${dept.id}`}
              markerWidth="6"
              markerHeight="4"
              refX="5"
              refY="2"
              orient="auto"
            >
              <path
                d="M 0 0 L 6 2 L 0 4"
                fill="none"
                stroke={dept.color}
                strokeWidth={0.8}
              />
            </marker>
          ))}
        </defs>

        {/* 1. Background */}
        <rect width={W} height={H} fill="#0c0f14" rx="8" />

        {/* 2. Ring guide */}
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

        {/* 3. PROPOSE: faint dashed inward arrows from each node to hub */}
        {isPropose &&
          positioned.map(({ dept, pos }) => (
            <line
              key={`prop-${dept.id}`}
              x1={pos.x}
              y1={pos.y}
              x2={CX}
              y2={CY}
              stroke={dept.color}
              strokeWidth={1}
              strokeDasharray="4 4"
              opacity={0.1 + dept.salience * 0.2}
              markerEnd={`url(#arrow-${dept.id})`}
              className="focus-transition"
            />
          ))}

        {/* 3b. PROPOSE: salience ring opacity per node */}
        {isPropose &&
          positioned.map(({ dept, pos }) => (
            <circle
              key={`sal-ring-${dept.id}`}
              cx={pos.x}
              cy={pos.y}
              r={NODE_R + 3}
              fill="none"
              stroke={dept.color}
              strokeWidth={1.5}
              opacity={dept.salience * 0.5}
              className="focus-transition"
            />
          ))}

        {/* 4. BROADCAST: bold outward radiation lines from hub to all nodes */}
        {isBroadcast &&
          winner &&
          positioned.map(({ dept, pos }) => (
            <line
              key={`broadcast-${dept.id}`}
              x1={CX}
              y1={CY}
              x2={pos.x}
              y2={pos.y}
              stroke={winner.color}
              strokeWidth={dept.isWinner ? 3 : 2.5}
              opacity={dept.isWinner ? 0.7 : 0.5}
              className="focus-transition"
            />
          ))}

        {/* 4b. BROADCAST: expanding ripple circles from hub */}
        {isBroadcast &&
          winner &&
          [0, 1, 2].map((ring) => (
            <circle
              key={`ripple-${ring}`}
              cx={CX}
              cy={CY}
              r={HUB_R}
              fill="none"
              stroke={winner.color}
              strokeWidth={1.5}
              opacity={0}
            >
              <animate
                attributeName="r"
                from={String(HUB_R)}
                to={String(RING_R)}
                dur="0.8s"
                begin={`${ring * 0.2}s`}
                repeatCount="indefinite"
              />
              <animate
                attributeName="opacity"
                from="0.35"
                to="0"
                dur="0.8s"
                begin={`${ring * 0.2}s`}
                repeatCount="indefinite"
              />
            </circle>
          ))}

        {/* 5. COMPETE: pulse outline on winner node */}
        {isCompete &&
          winner &&
          positioned
            .filter(({ dept }) => dept.isWinner)
            .map(({ dept, pos }) => (
              <circle
                key={`pulse-${dept.id}`}
                cx={pos.x}
                cy={pos.y}
                r={NODE_R + 4}
                fill="none"
                stroke={dept.color}
                strokeWidth={2}
                opacity={0}
              >
                <animate
                  attributeName="opacity"
                  from="0.6"
                  to="0"
                  dur="0.6s"
                  repeatCount="indefinite"
                />
              </circle>
            ))}

        {/* 5b. COMPETE: hub pulse ring */}
        {isCompete && winner && (
          <circle
            cx={CX}
            cy={CY}
            r={HUB_R}
            fill="none"
            stroke={winner.color}
            strokeWidth={2.5}
            opacity={0}
          >
            <animate
              attributeName="opacity"
              from="0.5"
              to="0"
              dur="0.7s"
              repeatCount="indefinite"
            />
            <animate
              attributeName="r"
              from={String(HUB_R)}
              to={String(HUB_R + 12)}
              dur="0.7s"
              repeatCount="indefinite"
            />
          </circle>
        )}

        {/* 6. Hub circle */}
        <circle cx={CX} cy={CY} r={HUB_R} fill="#141820" opacity={0.9} />
        <circle
          cx={CX}
          cy={CY}
          r={HUB_R}
          fill={hubFill}
          opacity={hubFillOpacity}
          className="focus-transition"
        />
        <circle
          cx={CX}
          cy={CY}
          r={HUB_R}
          fill="none"
          stroke={
            (isCompete || isBroadcast || isRespond) && winner
              ? winner.color
              : 'rgb(51, 65, 85)'
          }
          strokeWidth={
            (isBroadcast || isRespond) && winner ? 2 : 0.5
          }
          opacity={
            (isCompete || isBroadcast || isRespond) && winner ? 0.6 : 0.3
          }
          className="focus-transition"
        />

        {/* 6b. Hub text */}
        {isPropose && (
          <text
            x={CX}
            y={CY - 4}
            textAnchor="middle"
            fill="rgb(148, 163, 184)"
            fontSize={9}
            fontFamily="ui-monospace, monospace"
          >
            DISPATCH
          </text>
        )}
        {isPropose && (
          <text
            x={CX}
            y={CY + 10}
            textAnchor="middle"
            fill="rgb(100, 116, 139)"
            fontSize={8}
            fontFamily="ui-monospace, monospace"
          >
            {scenario.label}
          </text>
        )}
        {isCompete && (
          <text
            x={CX}
            y={CY + 4}
            textAnchor="middle"
            fill="rgb(251, 191, 36)"
            fontSize={9}
            fontWeight="bold"
            fontFamily="ui-monospace, monospace"
          >
            IGNITING
          </text>
        )}
        {isBroadcast && winner && (
          <>
            <text
              x={CX}
              y={CY - 6}
              textAnchor="middle"
              fill={winner.color}
              fontSize={8}
              fontWeight="bold"
              fontFamily="ui-monospace, monospace"
            >
              {winner.name.toUpperCase()}
            </text>
            <text
              x={CX}
              y={CY + 8}
              textAnchor="middle"
              fill="rgb(148, 163, 184)"
              fontSize={7}
              fontFamily="ui-monospace, monospace"
            >
              broadcasting...
            </text>
          </>
        )}
        {isRespond && (
          <text
            x={CX}
            y={CY + 4}
            textAnchor="middle"
            fill="rgb(244, 63, 94)"
            fontSize={8}
            fontWeight="bold"
            fontFamily="ui-monospace, monospace"
          >
            RESPONDING
          </text>
        )}

        {/* 7. Phase indicator below hub */}
        <text
          x={CX}
          y={CY + HUB_R + 16}
          textAnchor="middle"
          fontSize={9}
          fontWeight="bold"
          fontFamily="ui-monospace, monospace"
          fill={
            state.phase === 'propose'
              ? 'rgb(167, 139, 250)'
              : state.phase === 'compete'
                ? 'rgb(251, 191, 36)'
                : state.phase === 'broadcast'
                  ? 'rgb(52, 211, 153)'
                  : 'rgb(244, 63, 94)'
          }
        >
          {phaseMeta.label}
        </text>

        {/* 8. Department node circles */}
        {positioned.map(({ dept, pos }) => {
          const isWin = dept.isWinner && (isCompete || isBroadcast || isRespond);
          const nodeOpacity = isCompete
            ? dept.isWinner
              ? 1
              : 0.3
            : isBroadcast
              ? dept.received
                ? 0.8
                : dept.isWinner
                  ? 1
                  : 0.3
              : 0.6 + dept.salience * 0.4;

          return (
            <g key={`node-${dept.id}`}>
              {/* Node fill */}
              <circle
                cx={pos.x}
                cy={pos.y}
                r={NODE_R}
                fill={dept.color}
                opacity={nodeOpacity * 0.25}
                className="focus-transition"
              />
              {/* Node border */}
              <circle
                cx={pos.x}
                cy={pos.y}
                r={NODE_R}
                fill="none"
                stroke={dept.color}
                strokeWidth={isWin ? 2.5 : 1}
                opacity={isWin ? 0.9 : nodeOpacity * 0.6}
                className="focus-transition"
              />
              {/* Abbreviation text */}
              <text
                x={pos.x}
                y={pos.y + 4}
                textAnchor="middle"
                fill={dept.color}
                fontSize={12}
                fontWeight="bold"
                fontFamily="ui-monospace, monospace"
                opacity={isWin ? 1 : 0.7}
                className="focus-transition"
              >
                {dept.abbr}
              </text>
            </g>
          );
        })}

        {/* 8b. Receive indicator ring during broadcast */}
        {isBroadcast &&
          winner &&
          positioned.map(({ dept, pos }) => {
            if (dept.isWinner || !dept.received) return null;
            return (
              <circle
                key={`recv-${dept.id}`}
                cx={pos.x}
                cy={pos.y}
                r={NODE_R + 4}
                fill="none"
                stroke={winner.color}
                strokeWidth={1.5}
                opacity={0.4}
                className="focus-transition"
              />
            );
          })}

        {/* 9. Busy arc indicators around each node */}
        {positioned.map(({ dept, pos }) => {
          if (dept.busy <= 0.02) return null;
          const d = busyArc(pos.x, pos.y, NODE_R + 7, dept.busy);
          if (!d) return null;
          return (
            <path
              key={`busy-${dept.id}`}
              d={d}
              fill="none"
              stroke={dept.color}
              strokeWidth={2}
              strokeLinecap="round"
              opacity={0.4 + dept.busy * 0.3}
              className="focus-transition"
            />
          );
        })}

        {/* 10. Labels outside ring */}
        {positioned.map(({ dept, pos }) => {
          const lbl = labelPosition(pos);
          return (
            <g key={`label-${dept.id}`}>
              <text
                x={lbl.x}
                y={lbl.y}
                textAnchor={lbl.anchor}
                fill="rgb(148, 163, 184)"
                fontSize={10}
                fontFamily="ui-sans-serif, system-ui, sans-serif"
              >
                {dept.name}
              </text>
              {/* Salience value during propose/compete */}
              {(isPropose || isCompete) && (
                <text
                  x={lbl.x}
                  y={lbl.y + 13}
                  textAnchor={lbl.anchor}
                  fill={dept.color}
                  fontSize={8}
                  fontFamily="ui-monospace, monospace"
                  opacity={0.7}
                >
                  {dept.salience.toFixed(2)}
                </text>
              )}
            </g>
          );
        })}

        {/* 11. RESPOND: reaction labels next to each node */}
        {isRespond &&
          positioned.map(({ dept, pos }) => {
            if (dept.isWinner || !dept.reactionAction) return null;
            // Position reaction label offset from node, away from center
            const dx = pos.x - CX;
            const dy = pos.y - CY;
            const len = Math.sqrt(dx * dx + dy * dy);
            const offsetX = (dx / len) * 18;
            const offsetY = (dy / len) * 14;
            const norm = ((pos.angle % 360) + 360) % 360;
            const finalAnchor: Anchor =
              (norm >= 250 && norm <= 290) || (norm >= 70 && norm <= 110)
                ? 'middle'
                : norm > 290 || norm < 70
                  ? 'start'
                  : 'end';
            return (
              <text
                key={`react-${dept.id}`}
                x={pos.x + offsetX}
                y={pos.y + offsetY + (pos.angle > 0 ? 6 : -4)}
                textAnchor={finalAnchor}
                fill={dept.color}
                fontSize={8}
                fontFamily="ui-sans-serif, system-ui, sans-serif"
                opacity={0.85}
                className="focus-transition"
              >
                {dept.reactionAction}
              </text>
            );
          })}

        {/* 12. Winner star marker */}
        {(isBroadcast || isRespond) &&
          winner &&
          positioned
            .filter(({ dept }) => dept.isWinner)
            .map(({ dept, pos }) => (
              <text
                key={`star-${dept.id}`}
                x={pos.x}
                y={pos.y - NODE_R - 4}
                textAnchor="middle"
                fontSize={11}
                fill={dept.color}
                opacity={0.9}
              >
                {'\u2605'}
              </text>
            ))}
      </svg>
    </div>
  );
}
