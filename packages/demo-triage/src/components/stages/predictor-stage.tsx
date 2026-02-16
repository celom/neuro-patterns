import type { PredictorStageState } from '../../pipeline/create-pipeline';

interface Props {
  data: PredictorStageState | null;
}

export function PredictorStage({ data }: Props) {
  if (!data) {
    return (
      <p className="text-[10px] text-text-secondary italic">
        Awaiting input...
      </p>
    );
  }

  const errorMagnitude = Math.min(100, Math.abs(data.error));

  return (
    <div className="flex flex-col gap-2 text-xs">
      <div className="flex justify-between">
        <span className="text-text-secondary">Predicted</span>
        <span className="font-mono">{data.prediction.toFixed(1)}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-text-secondary">Actual</span>
        <span className="font-mono">{data.actual.toFixed(1)}</span>
      </div>

      {/* Error bar */}
      <div className="flex flex-col gap-0.5">
        <div className="flex justify-between text-[10px]">
          <span className="text-text-secondary">Error</span>
          <span className="font-mono">{data.error.toFixed(2)}</span>
        </div>
        <div className="h-1.5 rounded-full bg-bg-secondary overflow-hidden">
          <div
            className="h-full rounded-full bg-stage-predictor transition-all duration-300"
            style={{ width: `${errorMagnitude}%` }}
          />
        </div>
      </div>

      <div className="flex justify-between text-[10px] text-text-secondary pt-1 border-t border-border-default">
        <span>Bias: {data.bias.toFixed(3)}</span>
        <span>LR: {data.learningRate.toFixed(4)}</span>
      </div>
    </div>
  );
}
