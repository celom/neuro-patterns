# Demo Triage

A real-time notification triage application that demonstrates the [Neuro Patterns](../neuro-patterns/) cognitive architecture library in action. The app composes six cognitive design patterns into an adaptive pipeline that prioritizes incoming notifications, learns from user feedback, and visualizes each processing stage live.

## The Problem

Modern developers and team leads face a constant stream of notifications from email, Slack, calendars, GitHub, and system alerts. Most notification systems treat all messages equally or rely on static rules. What's needed is a system that weighs multiple heuristics simultaneously, adapts to individual work patterns, and explains its reasoning.

## The Solution

Demo Triage models the notification prioritization process after how the brain handles competing stimuli: multiple independent evaluators produce divergent assessments, a competitive bottleneck selects the most salient signal, and the result is broadcast globally for integration, memory formation, prediction, and meta-monitoring. User feedback closes the loop, driving real-time adaptation.

Each notification flows through a six-stage cognitive pipeline:

```
Incoming Event
     |
     v
 [1] Adaptive Repertoire ---- 3 independently-wrong members cross-check
     |
     v
 [2] Pandemonium Engine ------ members compete as demons; top bid wins
     |
     v
 [3] Global Workspace -------- broadcast winner to all subscribers
     |           |
     v           v
 [4] Memory            [5] Predictive Loop
     Consolidation           prediction vs actual, error-correction
     buffer + replay
     |
     v
 [6] Heterophenomenological Observer
     divergence detection --> modulates predictor & repertoire
     |
     v
 Triaged Notification {score, action, confidence, trace}
```

## How Each Pattern Is Used

| Stage | Pattern | What It Does |
|-------|---------|--------------|
| 1 | **Adaptive Repertoire** | Three members produce independent priority scores: a *channel heuristic* (static channel ranking x urgency), a *keyword scanner* (scans for urgency keywords like "deploy", "down", "error"), and a *recency bias* (favors recent events). Their weighted average cancels individual errors. |
| 2 | **Pandemonium Engine** | The three repertoire members are converted to competing "demons" that bid for attention. The top bids survive; the rest are inhibited. No central arbiter decides -- priority emerges from competition. |
| 3 | **Global Workspace** | The winning bid is broadcast to all subscribed specialists. Two subscribers receive it: a *buffer encoder* (writes to memory) and a *predictor specialist* (updates the prediction model). |
| 4 | **Memory Consolidation** | A 50-item experience buffer stores broadcast contents. Every 10 events, prioritized replay selects the top 5 experiences and replays them through the predictor -- enabling learning from important patterns without re-experiencing them. |
| 5 | **Predictive Loop** | A single-layer hierarchy predicts the next priority score. After each event, it compares prediction to actual outcome and adjusts via error-correction (learning rate 0.05, tunable). |
| 6 | **Heterophenomenological Observer** | Monitors the gap between what the pipeline "reports" (priorityScore x confidence) and what the predictor actually outputs. When divergence is high, it modulates the predictor's learning rate (dampen by 0.85x) and nudges repertoire weights toward equality to restore diversity. |

## User Feedback Loop

The pipeline doesn't just classify -- it learns. When a user clicks **Engage** or **Dismiss** on a triaged notification:

1. The observer records the feedback as an external observation
2. Divergence between the pipeline's confidence and user behavior is detected
3. If divergence exceeds a threshold, modulation targets fire:
   - The predictor's learning rate is dampened to reduce overcorrection
   - The repertoire's member weights are nudged toward equality to increase diversity
4. Over time, the system adapts its prioritization to match user preferences

## Interface

### Header (Controls)
- **Play/Pause** -- Start or stop the event generation loop
- **Speed** -- 1x, 2x, or 5x event frequency
- **Sensitivity** -- Slider (0-100) that adjusts action thresholds in real time. High sensitivity (75+) lowers the bar for alerts; low sensitivity raises it, archiving or dismissing more
- **Reset** -- Clear all state and start fresh

### System Monitoring (6-Panel Grid)
Each cognitive stage is visualized in its own panel:
- **Repertoire** -- Member contributions and aggregate score
- **Pandemonium** -- Demon bids and the current winner
- **Workspace** -- Last broadcast content and subscriber count
- **Memory** -- Buffer fill level and recent traces
- **Predictor** -- Prediction vs actual with error bar, learning rate
- **Observer** -- Divergence count and modulation events

### Pipeline View (Two Columns)
- **Event Stream** (left) -- Live feed of incoming raw notifications with channel badges
- **Triaged Inbox** (right) -- Notifications sorted into Alerts, Queued, and Archived sections, each with priority bars and Engage/Dismiss buttons

### Stats Bar (Footer)
Aggregated metrics: total processed, counts by action, average priority, average confidence, consolidation cycles, and user feedback totals.

## Simulation Data

The event generator draws from 25 notification templates across 5 channels:

| Channel | Examples |
|---------|----------|
| **Email** | Newsletter, invoice, critical DB alert, code review |
| **Slack** | CI failure, team discussion, customer escalation |
| **Calendar** | Sprint planning, 1:1, incident review, all-hands |
| **GitHub** | Critical hotfix PR, minor UI PR, production outage issue, Dependabot |
| **System** | CPU spike, SSL cert expiry, backup completion, disk warning |

Each template carries a `rawUrgency` level (critical, high, medium, low, noise) that seeds the pipeline but does not dictate the outcome -- the six stages collectively determine the final prioritization.

## Running

```sh
# From the monorepo root
bun install
bunx nx serve demo-triage    # development server
bunx nx build demo-triage    # production build
bunx nx test demo-triage     # run tests
```

## Tech Stack

- React 19 with Context + `useReducer` for state management
- Tailwind CSS v4 with custom OkLCH color theme
- Vite for dev server and production builds
- Vitest for testing
- `@neuro-patterns/neuro-patterns` for all cognitive pattern implementations
