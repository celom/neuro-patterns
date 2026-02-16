export type NotificationChannel =
  | 'email'
  | 'slack'
  | 'calendar'
  | 'github'
  | 'system';

export type RawUrgency = 'critical' | 'high' | 'medium' | 'low' | 'noise';

export interface NotificationEvent {
  id: string;
  channel: NotificationChannel;
  title: string;
  body: string;
  sender: string;
  rawUrgency: RawUrgency;
  timestamp: number;
}

export interface PipelineStageSnapshot {
  stage: string;
  input: unknown;
  output: unknown;
  metadata: Record<string, unknown>;
}

export interface TriagedNotification {
  event: NotificationEvent;
  priorityScore: number; // 0-100
  action: 'alert' | 'queue' | 'archive' | 'dismiss';
  confidence: number; // 0-1
  pipelineTrace: PipelineStageSnapshot[];
}
