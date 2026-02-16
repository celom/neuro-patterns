interface SparklineProps {
  data: number[];
  color: string;
  min?: number;
  max?: number;
}

export function Sparkline({ data, color, min, max }: SparklineProps) {
  if (data.length < 2) {
    return (
      <svg viewBox="0 0 100 24" preserveAspectRatio="none" className="w-full h-6">
        <line
          x1="0"
          y1="12"
          x2="100"
          y2="12"
          stroke={color}
          strokeWidth="1"
          opacity="0.3"
        />
      </svg>
    );
  }

  const lo = min ?? Math.min(...data);
  const hi = max ?? Math.max(...data);
  const range = hi - lo || 1;
  const step = 100 / (data.length - 1);

  const points = data
    .map((v, i) => {
      const x = i * step;
      const y = 22 - ((v - lo) / range) * 20;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <svg viewBox="0 0 100 24" preserveAspectRatio="none" className="w-full h-6">
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
