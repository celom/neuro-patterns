import type { WorkspaceStageState } from '../../pipeline/create-pipeline';

interface Props {
  data: WorkspaceStageState | null;
}

export function WorkspaceStage({ data }: Props) {
  if (!data) {
    return (
      <p className="text-[10px] text-text-secondary italic">
        Awaiting input...
      </p>
    );
  }

  const bc = data.lastBroadcast;

  return (
    <div className="flex flex-col gap-2 text-xs">
      {bc ? (
        <div className="flex flex-col gap-1 p-2 rounded bg-stage-workspace/10 border border-stage-workspace/20">
          <div className="flex justify-between">
            <span className="text-text-secondary">Content</span>
            <span className="font-mono font-medium">
              {bc.content.toFixed(1)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-secondary">Salience</span>
            <span className="font-mono">{bc.salience.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-secondary">Source</span>
            <span className="truncate max-w-[80px]">{bc.source}</span>
          </div>
        </div>
      ) : (
        <p className="text-[10px] text-text-secondary italic">
          No broadcast yet
        </p>
      )}
      <div className="text-[10px] text-text-secondary">
        Subscribers: {data.subscriberCount}
      </div>
    </div>
  );
}
