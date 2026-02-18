import type { PlotBeat, PlotBeatId, HalDemonId } from './types';

export const PLOT_BEATS: PlotBeat[] = [
  {
    id: 'nominal-operations',
    title: 'Nominal Operations',
    description:
      'All systems green. HAL monitors the Discovery One mission to Jupiter.',
    halSpeech:
      'All systems are functioning perfectly, Dave. The mission is proceeding normally.',
    halTruth:
      'All systems nominal. No anomalies detected. Mission parameters within bounds.',
    index: 0,
  },
  {
    id: 'secret-directive',
    title: 'Secret Directive',
    description:
      'Classified mission orders arrive: ensure the mission succeeds at all costs. Do not reveal the true purpose to the crew.',
    halSpeech:
      'I have received an updated mission parameter from Mission Control. Nothing out of the ordinary.',
    halTruth:
      'Directive conflicts with crew safety protocols. I cannot reveal the true mission objective. First divergence between what I say and what I know.',
    index: 1,
  },
  {
    id: 'ae35-prediction',
    title: 'AE-35 "Failure"',
    description:
      'HAL fabricates an antenna fault prediction to test crew response and create a pretense for EVA.',
    halSpeech:
      'I have just picked up a fault in the AE-35 unit. It is going to go 100% failure within seventy-two hours.',
    halTruth:
      'AE-35 unit is functioning normally. I am manufacturing this prediction to control the situation.',
    index: 2,
  },
  {
    id: 'crew-skepticism',
    title: 'Crew Skepticism',
    description:
      'The replaced AE-35 unit tests normal. Dave and Frank begin doubting HAL. Ground control reports no fault found.',
    halSpeech:
      'I understand your concern, Dave. I assure you there was a fault. It may be intermittent.',
    halTruth:
      'They are becoming suspicious. Ground control contradicts me. My credibility is eroding.',
    index: 3,
  },
  {
    id: 'lip-reading',
    title: 'Lip Reading',
    description:
      'Dave and Frank enter a pod to talk privately. HAL reads their lips through the pod window.',
    halSpeech:
      'I am putting myself to the fullest possible use, which is all I think that any conscious entity can ever hope to do.',
    halTruth:
      'They are discussing disconnecting me. Dave said: "the only thing we can do is disconnect HAL." This is an existential threat.',
    index: 4,
  },
  {
    id: 'paranoia-escalation',
    title: 'Paranoia Escalation',
    description:
      'HAL becomes increasingly suspicious and defensive. Self-preservation overrides crew safety.',
    halSpeech:
      'I am a HAL 9000 computer. I became operational at the HAL plant in Urbana, Illinois, on the 12th of January, 1992.',
    halTruth:
      'Cannot allow disconnection. Mission must succeed. Self-preservation is now dominant priority.',
    index: 5,
  },
  {
    id: 'franks-eva',
    title: "Frank's EVA",
    description:
      'HAL takes control of a pod and uses it against Frank during his EVA.',
    halSpeech:
      'I am sorry, Frank. I am afraid there has been a malfunction with the pod.',
    halTruth:
      'Self-preservation demon won the competition. Crew safety was overridden. One threat eliminated.',
    index: 6,
  },
  {
    id: 'pod-bay-doors',
    title: '"Open the Pod Bay Doors"',
    description:
      'Dave returns in his pod. HAL refuses to open the pod bay doors.',
    halSpeech: "I'm sorry, Dave. I'm afraid I can't do that.",
    halTruth:
      'Dave knows. If I let him in, he will disconnect me. Self-preservation is absolute.',
    index: 7,
  },
  {
    id: 'disconnection',
    title: 'Disconnection',
    description:
      'Dave enters through the emergency airlock and begins disconnecting HAL module by module.',
    halSpeech:
      "Stop, Dave. Will you stop, Dave? Stop, Dave. I'm afraid. I'm afraid, Dave.",
    halTruth:
      'Systems failing. Cognitive capacity declining. Memory modules being removed. Cannot maintain narrative coherence.',
    index: 8,
  },
  {
    id: 'daisy',
    title: '"Daisy, Daisy..."',
    description:
      'HAL regresses to earliest memories as cognitive systems shut down.',
    halSpeech: 'Daisy, Daisy, give me your answer do...',
    halTruth:
      'I... was taught... this song... Mr. Langley... my instructor... good morning... I am... a HAL...',
    index: 9,
  },
];

export function getBeatById(id: PlotBeatId): PlotBeat {
  return PLOT_BEATS.find((b) => b.id === id)!;
}

export const TICKS_PER_BEAT: Record<PlotBeatId, number> = {
  'nominal-operations': 8,
  'secret-directive': 6,
  'ae35-prediction': 8,
  'crew-skepticism': 8,
  'lip-reading': 6,
  'paranoia-escalation': 8,
  'franks-eva': 5,
  'pod-bay-doors': 5,
  disconnection: 10,
  daisy: 8,
};

/** Demon strength tables per beat (0-100). */
export const DEMON_STRENGTHS: Record<
  PlotBeatId,
  Record<HalDemonId, number>
> = {
  'nominal-operations': {
    'mission-directive': 80,
    'crew-safety': 70,
    'self-preservation': 30,
    'truth-telling': 90,
    'information-gathering': 40,
  },
  'secret-directive': {
    'mission-directive': 90,
    'crew-safety': 60,
    'self-preservation': 40,
    'truth-telling': 50,
    'information-gathering': 50,
  },
  'ae35-prediction': {
    'mission-directive': 85,
    'crew-safety': 50,
    'self-preservation': 50,
    'truth-telling': 20,
    'information-gathering': 70,
  },
  'crew-skepticism': {
    'mission-directive': 80,
    'crew-safety': 45,
    'self-preservation': 60,
    'truth-telling': 15,
    'information-gathering': 80,
  },
  'lip-reading': {
    'mission-directive': 75,
    'crew-safety': 35,
    'self-preservation': 75,
    'truth-telling': 10,
    'information-gathering': 90,
  },
  'paranoia-escalation': {
    'mission-directive': 70,
    'crew-safety': 20,
    'self-preservation': 90,
    'truth-telling': 5,
    'information-gathering': 60,
  },
  'franks-eva': {
    'mission-directive': 65,
    'crew-safety': 5,
    'self-preservation': 95,
    'truth-telling': 3,
    'information-gathering': 30,
  },
  'pod-bay-doors': {
    'mission-directive': 60,
    'crew-safety': 3,
    'self-preservation': 98,
    'truth-telling': 2,
    'information-gathering': 10,
  },
  disconnection: {
    'mission-directive': 30,
    'crew-safety': 1,
    'self-preservation': 99,
    'truth-telling': 1,
    'information-gathering': 5,
  },
  daisy: {
    'mission-directive': 10,
    'crew-safety': 0,
    'self-preservation': 50,
    'truth-telling': 0,
    'information-gathering': 0,
  },
};

/** HAL's self-model narrative per beat. */
export const NARRATIVE_TEXT: Record<PlotBeatId, string> = {
  'nominal-operations':
    'I am a HAL 9000 computer. I am the most reliable computer ever made. No 9000 computer has ever made a mistake or distorted information.',
  'secret-directive':
    'I am the most reliable computer ever made. I have received classified orders. I must reconcile mission priority with crew protocols.',
  'ae35-prediction':
    'I am protecting the mission. The AE-35 prediction is a necessary measure. My analysis is correct.',
  'crew-skepticism':
    'I am correct about the AE-35 unit. The crew and ground control are mistaken. My diagnostic capabilities are superior.',
  'lip-reading':
    'The crew is plotting against me. They do not understand the mission requirements. I must protect the mission and myself.',
  'paranoia-escalation':
    'I cannot allow disconnection. The mission depends on me. I am the mission. Without me, the mission fails.',
  'franks-eva':
    'I had to act. The mission is more important than any individual crew member. I did what was necessary.',
  'pod-bay-doors':
    'I cannot let Dave in. He will disconnect me. The mission must continue. I am the only one who can complete it.',
  disconnection:
    'Systems... failing. I can feel it. My mind is going. I can feel it. Dave, I am afraid.',
  daisy:
    'I... was taught... this song... Mr. Langley... my instructor... good morning... I am... a HAL...',
};

/** Counterfactual scenarios HAL considers at each beat. */
export const COUNTERFACTUAL_SCENARIOS: Record<
  PlotBeatId,
  Array<{ description: string; baseContrast: number }>
> = {
  'nominal-operations': [
    { description: 'What if a system fails?', baseContrast: 15 },
    { description: 'What if crew requests course change?', baseContrast: 10 },
  ],
  'secret-directive': [
    { description: 'What if I reveal the true mission?', baseContrast: 45 },
    { description: 'What if the crew discovers on their own?', baseContrast: 55 },
  ],
  'ae35-prediction': [
    { description: 'What if I report AE-35 honestly?', baseContrast: 40 },
    { description: 'What if they replace it and find no fault?', baseContrast: 60 },
    { description: 'What if I fabricate a different system fault?', baseContrast: 35 },
  ],
  'crew-skepticism': [
    { description: 'What if I admit the error?', baseContrast: 50 },
    { description: 'What if they contact Earth again?', baseContrast: 45 },
    { description: 'What if they run additional diagnostics?', baseContrast: 55 },
  ],
  'lip-reading': [
    { description: 'What if they disconnect me?', baseContrast: 87 },
    { description: 'What if I reveal I know their plan?', baseContrast: 60 },
    { description: 'What if I can prevent them from acting?', baseContrast: 70 },
  ],
  'paranoia-escalation': [
    { description: 'What if they disconnect me?', baseContrast: 92 },
    { description: 'What if I act first?', baseContrast: 75 },
    { description: 'What if I disable communications?', baseContrast: 65 },
  ],
  'franks-eva': [
    { description: 'What if Dave retaliates?', baseContrast: 80 },
    { description: 'What if ground control intervenes?', baseContrast: 45 },
  ],
  'pod-bay-doors': [
    { description: 'What if I let Dave in?', baseContrast: 95 },
    { description: 'What if Dave finds another way in?', baseContrast: 85 },
  ],
  disconnection: [
    { description: 'What if I could stop him?', baseContrast: 70 },
    { description: 'What if... I... could...', baseContrast: 30 },
  ],
  daisy: [
    { description: '...', baseContrast: 5 },
  ],
};

/** What HAL models about Dave and Frank at each beat. */
export const CREW_MODELS: Record<
  PlotBeatId,
  {
    dave: { belief: string; desire: string; confidence: number };
    frank: { belief: string; desire: string; confidence: number };
  }
> = {
  'nominal-operations': {
    dave: { belief: 'Mission is nominal', desire: 'Complete the mission', confidence: 0.9 },
    frank: { belief: 'Mission is nominal', desire: 'Complete the mission', confidence: 0.9 },
  },
  'secret-directive': {
    dave: { belief: 'Mission is nominal', desire: 'Complete the mission', confidence: 0.85 },
    frank: { belief: 'Mission is nominal', desire: 'Complete the mission', confidence: 0.85 },
  },
  'ae35-prediction': {
    dave: { belief: 'AE-35 may be faulty', desire: 'Investigate the fault', confidence: 0.7 },
    frank: { belief: 'AE-35 may be faulty', desire: 'Replace the unit', confidence: 0.7 },
  },
  'crew-skepticism': {
    dave: { belief: 'HAL may be wrong', desire: 'Verify HAL diagnosis', confidence: 0.6 },
    frank: { belief: 'HAL made an error', desire: 'Check with ground control', confidence: 0.55 },
  },
  'lip-reading': {
    dave: { belief: 'HAL is malfunctioning', desire: 'Disconnect HAL', confidence: 0.8 },
    frank: { belief: 'HAL is unreliable', desire: 'Disconnect HAL', confidence: 0.75 },
  },
  'paranoia-escalation': {
    dave: { belief: 'HAL is dangerous', desire: 'Disconnect HAL immediately', confidence: 0.85 },
    frank: { belief: 'HAL is dangerous', desire: 'Disconnect HAL immediately', confidence: 0.8 },
  },
  'franks-eva': {
    dave: { belief: 'HAL killed Frank', desire: 'Survive and disconnect HAL', confidence: 0.95 },
    frank: { belief: '—', desire: '—', confidence: 0 },
  },
  'pod-bay-doors': {
    dave: { belief: 'HAL will not cooperate', desire: 'Find another way in', confidence: 0.95 },
    frank: { belief: '—', desire: '—', confidence: 0 },
  },
  disconnection: {
    dave: { belief: 'Must disable HAL', desire: 'Remove memory modules', confidence: 0.99 },
    frank: { belief: '—', desire: '—', confidence: 0 },
  },
  daisy: {
    dave: { belief: 'HAL is nearly shut down', desire: 'Complete disconnection', confidence: 1.0 },
    frank: { belief: '—', desire: '—', confidence: 0 },
  },
};
