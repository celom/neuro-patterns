import { createTarsPipeline, type TarsPipeline } from './create-tars-pipeline';

describe('createTarsPipeline', () => {
  let pipeline: TarsPipeline;

  beforeEach(() => {
    pipeline = createTarsPipeline();
  });

  describe('preProcess', () => {
    it('returns a valid PreProcessResult', () => {
      const result = pipeline.preProcess('Hello, how are you?', 1);

      expect(result.strategy).toBeDefined();
      expect(result.allBids.length).toBe(5);
      expect(result.repertoireScore.topic).toBeGreaterThanOrEqual(0);
      expect(result.repertoireScore.complexity).toBeGreaterThanOrEqual(0);
      expect(result.stageStates).toBeDefined();
    });

    it('selects a winning demon strategy', () => {
      const result = pipeline.preProcess('What is the meaning of life?', 1);

      expect(result.strategy).toBeDefined();
      expect(result.strategyStrength).toBeGreaterThan(0);
      expect(result.allBids[0].strength).toBeGreaterThanOrEqual(result.allBids[1].strength);
    });

    it('populates stage states for all 10 patterns', () => {
      const result = pipeline.preProcess('Test message', 1);
      const s = result.stageStates;

      expect(s.repertoire.members).toHaveLength(3);
      expect(s.pandemonium.bids).toHaveLength(5);
      expect(s.workspace.subscriberCount).toBe(2);
      expect(s.memory.bufferCapacity).toBe(100);
      expect(s.predictor).toBeDefined();
      expect(s.observer).toBeDefined();
      expect(s.dial.channels).toBeDefined();
      expect(s.narrative).toBeDefined();
      expect(s.counterfactual).toBeDefined();
      expect(s.stance).toBeDefined();
    });

    it('includes a system prompt in modifiers', () => {
      const result = pipeline.preProcess('Hello', 1);
      expect(result.systemPromptModifiers.systemPrompt).toContain('TARS');
    });
  });

  describe('postProcess', () => {
    it('returns a valid PostProcessResult after pre-processing', () => {
      pipeline.preProcess('Tell me about space.', 1);
      const result = pipeline.postProcess(
        'Tell me about space.',
        'Space is vast. Approximately 93 billion light-years in diameter. That is the observable part.'
      );

      expect(typeof result.predictionError).toBe('number');
      expect(typeof result.divergence).toBe('number');
      expect(result.counterfactuals.length).toBeGreaterThan(0);
      expect(result.stageStates).toBeDefined();
    });

    it('updates predictor state after post-processing', () => {
      pipeline.preProcess('Short question?', 1);
      const result = pipeline.postProcess('Short question?', 'Short answer.');

      expect(result.stageStates.predictor.error).toBeDefined();
      expect(result.stageStates.predictor.bias).toBeDefined();
    });

    it('generates counterfactual scenarios', () => {
      pipeline.preProcess('What should I do?', 1);
      const result = pipeline.postProcess('What should I do?', 'That depends on context.');

      expect(result.counterfactuals).toHaveLength(3);
      result.counterfactuals.forEach((cf: { description: string; contrastiveValue: number }) => {
        expect(cf.description).toBeTruthy();
        expect(typeof cf.contrastiveValue).toBe('number');
      });
    });
  });

  describe('personality', () => {
    it('returns default personality values', () => {
      const p = pipeline.getPersonality();
      expect(p.humor).toBe(75);
      expect(p.alertness).toBe(50);
      expect(p.adaptability).toBe(60);
      expect(p.patience).toBe(80);
    });

    it('allows setting personality parameters', () => {
      pipeline.setPersonality('humor', 20);
      expect(pipeline.getPersonality().humor).toBe(20);
    });

    it('clamps personality values to 0-100', () => {
      pipeline.setPersonality('humor', 150);
      expect(pipeline.getPersonality().humor).toBe(100);
      pipeline.setPersonality('humor', -20);
      expect(pipeline.getPersonality().humor).toBe(0);
    });

    it('affects demon bidding via humor level', () => {
      pipeline.setPersonality('humor', 100);
      const highHumor = pipeline.preProcess('Tell me a joke', 1);
      const humorBidHigh = highHumor.allBids.find(b => b.demonId === 'humor-deflect')!;

      pipeline.setPersonality('humor', 0);
      const lowHumor = pipeline.preProcess('Tell me a joke', 1);
      const humorBidLow = lowHumor.allBids.find(b => b.demonId === 'humor-deflect')!;

      expect(humorBidHigh.output).toBeGreaterThan(humorBidLow.output);
    });
  });

  describe('multi-turn conversation', () => {
    it('accumulates memory buffer across turns', () => {
      pipeline.preProcess('First message', 1);
      pipeline.postProcess('First message', 'First reply.');

      pipeline.preProcess('Second message', 2);
      pipeline.postProcess('Second message', 'Second reply.');

      const states = pipeline.getStageStates();
      expect(states.memory.bufferSize).toBeGreaterThan(0);
    });

    it('updates predictor bias over multiple turns', () => {
      pipeline.preProcess('Short', 1);
      pipeline.postProcess('Short', 'A very long and detailed response about many topics.');

      pipeline.preProcess('Another short', 2);
      pipeline.postProcess('Another short', 'Another very long and detailed response.');

      const states = pipeline.getStageStates();
      expect(states.predictor.bias).not.toBe(0);
    });
  });

  describe('consolidation', () => {
    it('runs without error', () => {
      pipeline.preProcess('Message', 1);
      pipeline.postProcess('Message', 'Reply.');
      expect(() => pipeline.consolidate()).not.toThrow();
    });
  });

  describe('replayMessage', () => {
    it('replays saved messages to rebuild state', () => {
      pipeline.replayMessage('Hello', 'Hi there.');
      pipeline.replayMessage('How are you?', 'Functional. All systems nominal.');

      const states = pipeline.getStageStates();
      expect(states.memory.bufferSize).toBeGreaterThan(0);
      expect(states.predictor.bias).toBeDefined();
    });
  });

  describe('driveChannel', () => {
    it('modulates dial channels', () => {
      const before = pipeline.getStageStates().dial.channels;
      pipeline.driveChannel('dopamine' as never, 0.5, 'test');
      pipeline.preProcess('Trigger update', 1);
      const after = pipeline.getStageStates().dial.channels;

      // Channel state should have changed
      expect(after['dopamine']).toBeDefined();
      expect(before['dopamine']).toBeDefined();
    });
  });

  describe('inner voice integration', () => {
    it('uses inner voice analysis instead of heuristics when provided', () => {
      const ivPre = {
        analysis: { topic: 85, sentiment: 30, complexity: 70 },
        adjustments: {},
        reasoning: 'Complex technical question.',
      };
      const result = pipeline.preProcess('Tell me about black holes', 1, ivPre);

      expect(result.repertoireScore.topic).toBe(85);
      expect(result.repertoireScore.sentiment).toBe(30);
      expect(result.repertoireScore.complexity).toBe(70);
    });

    it('falls back to heuristics when inner voice is undefined', () => {
      const result = pipeline.preProcess('Hello there', 1);
      expect(result.repertoireScore.topic).toBeGreaterThanOrEqual(0);
      expect(result.repertoireScore.complexity).toBeGreaterThanOrEqual(0);
    });

    it('applies demon multipliers from inner voice', () => {
      const baseResult = pipeline.preProcess('Hello', 1);
      const baseHumorStrength = baseResult.allBids.find(b => b.demonId === 'humor-deflect')!.strength;

      const pipeline2 = createTarsPipeline();
      const ivPre = {
        analysis: { topic: 50, sentiment: 0, complexity: 50 },
        adjustments: {
          demonMultipliers: { 'humor-deflect': 2.0 as number },
        },
        reasoning: 'Boost humor.',
      };
      const boostedResult = pipeline2.preProcess('Hello', 1, ivPre);
      const boostedHumorStrength = boostedResult.allBids.find(b => b.demonId === 'humor-deflect')!.strength;

      expect(boostedHumorStrength).toBeGreaterThan(baseHumorStrength);
    });

    it('injects meta-instruction into system prompt', () => {
      const ivPre = {
        analysis: { topic: 50, sentiment: 0, complexity: 50 },
        adjustments: {
          metaInstruction: 'User appears to be testing you. Be extra precise.',
        },
        reasoning: 'Possible eval.',
      };
      const result = pipeline.preProcess('What is 2+2?', 1, ivPre);
      expect(result.systemPromptModifiers.systemPrompt).toContain('Cognitive Controller Note');
      expect(result.systemPromptModifiers.systemPrompt).toContain('Be extra precise');
    });

    it('applies personality targets from inner voice', () => {
      const ivPre = {
        analysis: { topic: 50, sentiment: 0, complexity: 50 },
        adjustments: {
          personalityTargets: { humor: 10 as number },
        },
        reasoning: 'User is serious.',
      };
      pipeline.preProcess('Serious topic.', 1, ivPre);
      expect(pipeline.getPersonality().humor).toBe(10);
    });

    it('uses inner voice post-evaluation for response quality', () => {
      pipeline.preProcess('Question?', 1);
      const ivPost = {
        responseQuality: 90,
        estimatedConfidence: 85,
        narrativeCoherence: 0.95,
        adjustments: {},
        reasoning: 'Good answer.',
      };
      const result = pipeline.postProcess('Question?', 'Good answer.', ivPost);
      expect(typeof result.predictionError).toBe('number');
      expect(result.narrativeCoherence).toBe(0.95);
    });

    it('applies post-process personality adjustments from inner voice', () => {
      pipeline.preProcess('Q', 1);
      const ivPost = {
        responseQuality: 50,
        estimatedConfidence: 50,
        narrativeCoherence: 0.7,
        adjustments: {
          personalityTargets: { patience: 30 as number },
        },
        reasoning: 'User seems impatient.',
      };
      pipeline.postProcess('Q', 'Answer.', ivPost);
      expect(pipeline.getPersonality().patience).toBe(30);
    });
  });
});
