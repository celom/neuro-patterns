import type { NotificationChannel, RawUrgency } from '../domain/types';

export interface EventTemplate {
  channel: NotificationChannel;
  title: string;
  body: string;
  sender: string;
  rawUrgency: RawUrgency;
}

export const EMAIL_TEMPLATES: EventTemplate[] = [
  {
    channel: 'email',
    title: 'Weekly team sync notes',
    body: 'Attached are the notes from this week\'s sync. Please review before Monday.',
    sender: 'team-lead@company.com',
    rawUrgency: 'low',
  },
  {
    channel: 'email',
    title: 'Invoice #4521 ready for approval',
    body: 'Your invoice requires approval before end of day.',
    sender: 'billing@vendor.com',
    rawUrgency: 'medium',
  },
  {
    channel: 'email',
    title: 'Urgent: Production database reaching capacity',
    body: 'Database usage at 92%. Immediate action required to prevent outage.',
    sender: 'alerts@infra.company.com',
    rawUrgency: 'critical',
  },
  {
    channel: 'email',
    title: 'Newsletter: Top 10 TypeScript tips',
    body: 'Check out this week\'s curated list of TypeScript best practices.',
    sender: 'newsletter@dev.io',
    rawUrgency: 'noise',
  },
  {
    channel: 'email',
    title: 'Quarterly review feedback due',
    body: 'Please submit your peer feedback by Friday.',
    sender: 'hr@company.com',
    rawUrgency: 'medium',
  },
];

export const SLACK_TEMPLATES: EventTemplate[] = [
  {
    channel: 'slack',
    title: 'Deploy to staging failed',
    body: 'CI pipeline for feature/auth-v2 failed at lint step. Error in auth.service.ts:42.',
    sender: '#ci-alerts',
    rawUrgency: 'high',
  },
  {
    channel: 'slack',
    title: 'Lunch plans?',
    body: 'Anyone up for sushi today?',
    sender: '#random',
    rawUrgency: 'noise',
  },
  {
    channel: 'slack',
    title: 'Customer escalation: Acme Corp',
    body: 'Acme Corp reporting data sync issues. Urgent investigation needed.',
    sender: '#support-escalations',
    rawUrgency: 'high',
  },
  {
    channel: 'slack',
    title: 'New feature flag: dark-mode-v2',
    body: 'Dark mode v2 flag is now live in staging. Please test.',
    sender: '#product',
    rawUrgency: 'medium',
  },
  {
    channel: 'slack',
    title: 'Welcome to the team!',
    body: 'Let\'s give a warm welcome to our newest team member!',
    sender: '#general',
    rawUrgency: 'low',
  },
];

export const CALENDAR_TEMPLATES: EventTemplate[] = [
  {
    channel: 'calendar',
    title: 'Meeting: Sprint planning',
    body: 'Bi-weekly sprint planning. Bring your backlog items.',
    sender: 'scrum-master',
    rawUrgency: 'medium',
  },
  {
    channel: 'calendar',
    title: '1:1 with manager in 5 minutes',
    body: 'Your 1:1 starts soon. Agenda: career growth, blockers.',
    sender: 'manager',
    rawUrgency: 'high',
  },
  {
    channel: 'calendar',
    title: 'Company all-hands tomorrow',
    body: 'Q1 results and H2 roadmap presentation.',
    sender: 'ceo',
    rawUrgency: 'low',
  },
  {
    channel: 'calendar',
    title: 'Reminder: dentist appointment',
    body: 'Personal appointment at 3pm.',
    sender: 'personal',
    rawUrgency: 'medium',
  },
  {
    channel: 'calendar',
    title: 'Incident review meeting NOW',
    body: 'Emergency post-mortem for last night\'s outage. All hands on deck.',
    sender: 'incident-commander',
    rawUrgency: 'critical',
  },
];

export const GITHUB_TEMPLATES: EventTemplate[] = [
  {
    channel: 'github',
    title: 'PR #342: Fix memory leak in worker pool',
    body: 'Critical fix for memory leak causing OOM in production workers.',
    sender: 'senior-dev',
    rawUrgency: 'high',
  },
  {
    channel: 'github',
    title: 'Issue #891: Button misaligned on mobile',
    body: 'Minor UI issue on the settings page. Low priority.',
    sender: 'qa-tester',
    rawUrgency: 'low',
  },
  {
    channel: 'github',
    title: 'PR #350: Add error handling to payment flow',
    body: 'Adds retry logic and error boundaries to the payment processing pipeline.',
    sender: 'backend-dev',
    rawUrgency: 'medium',
  },
  {
    channel: 'github',
    title: 'Dependabot: bump lodash from 4.17.20 to 4.17.21',
    body: 'Security patch for prototype pollution vulnerability.',
    sender: 'dependabot',
    rawUrgency: 'medium',
  },
  {
    channel: 'github',
    title: 'Issue #900: Production API returning 500 errors',
    body: 'Multiple users reporting 500 errors on /api/orders endpoint since deploy.',
    sender: 'on-call-engineer',
    rawUrgency: 'critical',
  },
];

export const SYSTEM_TEMPLATES: EventTemplate[] = [
  {
    channel: 'system',
    title: 'Server CPU at 95%',
    body: 'Production server us-east-1a CPU utilization critical. Auto-scaling triggered.',
    sender: 'monitoring',
    rawUrgency: 'critical',
  },
  {
    channel: 'system',
    title: 'SSL certificate expires in 7 days',
    body: 'Certificate for api.company.com needs renewal.',
    sender: 'cert-monitor',
    rawUrgency: 'high',
  },
  {
    channel: 'system',
    title: 'Backup completed successfully',
    body: 'Nightly database backup completed. 2.3GB compressed.',
    sender: 'backup-service',
    rawUrgency: 'noise',
  },
  {
    channel: 'system',
    title: 'Disk space warning: /var/log at 80%',
    body: 'Log volume approaching capacity. Consider log rotation.',
    sender: 'disk-monitor',
    rawUrgency: 'medium',
  },
  {
    channel: 'system',
    title: 'Service health check failed: auth-service',
    body: 'Auth service not responding on port 8443. Last healthy: 2m ago.',
    sender: 'health-checker',
    rawUrgency: 'critical',
  },
  {
    channel: 'system',
    title: 'Memory usage normal',
    body: 'All services within expected memory bounds.',
    sender: 'monitoring',
    rawUrgency: 'noise',
  },
];

export const ALL_TEMPLATES: EventTemplate[] = [
  ...EMAIL_TEMPLATES,
  ...SLACK_TEMPLATES,
  ...CALENDAR_TEMPLATES,
  ...GITHUB_TEMPLATES,
  ...SYSTEM_TEMPLATES,
];
