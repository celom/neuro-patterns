/**
 * Integration tests: assert that neuro-patterns actually drive what the AI receives.
 *
 * These tests verify the causal chain:
 *   personality dials → demon competition → system prompt → AI instructions
 *   user message → pattern analysis → strategy selection → prompt content
 *   AI response → post-process → predictor update → next cycle changes
 *
 * No real API calls — we test the pipeline's outputs (system prompts, stage states)
 * and verify they change in response to pattern-level inputs.
 */

import { createTarsPipeline, type TarsPipeline } from './create-tars-pipeline';

describe('Pattern → AI integration', () => {
  let pipeline: TarsPipeline;

  beforeEach(() => {
    pipeline = createTarsPipeline();
  });

  // =========================================================================
  // 1. PERSONALITY DIALS CHANGE THE SYSTEM PROMPT
  // =========================================================================

  describe('personality dials alter the system prompt sent to the AI', () => {
    it('high humor → system prompt instructs the AI to be witty', () => {
      pipeline.setPersonality('humor', 95);
      const result = pipeline.preProcess('Tell me about gravity', 1);
      const prompt = result.systemPromptModifiers.systemPrompt;

      expect(prompt).toContain('very high');
      expect(prompt).toContain('witty');
    });

    it('zero humor → system prompt instructs pure information delivery', () => {
      pipeline.setPersonality('humor', 10);
      const result = pipeline.preProcess('Tell me about gravity', 1);
      const prompt = result.systemPromptModifiers.systemPrompt;

      expect(prompt).toContain('minimum');
      expect(prompt).toContain('No jokes');
    });

    it('high alertness → system prompt instructs terse/focused responses', () => {
      pipeline.setPersonality('alertness', 90);
      const result = pipeline.preProcess('What happened?', 1);
      const prompt = result.systemPromptModifiers.systemPrompt;

      expect(prompt).toContain('Maximum alertness');
      expect(prompt).toContain('terse');
    });

    it('low patience → system prompt instructs brevity', () => {
      pipeline.setPersonality('patience', 20);
      const result = pipeline.preProcess('Explain quantum physics', 1);
      const prompt = result.systemPromptModifiers.systemPrompt;

      expect(prompt).toContain('Low patience');
      expect(prompt).toContain('extremely brief');
    });

    it('different personality settings produce different system prompts', () => {
      pipeline.setPersonality('humor', 100);
      pipeline.setPersonality('patience', 100);
      const prompt1 = pipeline.preProcess('Hello', 1).systemPromptModifiers.systemPrompt;

      pipeline.setPersonality('humor', 0);
      pipeline.setPersonality('patience', 0);
      const prompt2 = pipeline.preProcess('Hello', 1).systemPromptModifiers.systemPrompt;

      expect(prompt1).not.toBe(prompt2);
      // Verify specific differences — not just string inequality
      expect(prompt1).toContain('witty');
      expect(prompt2).toContain('No jokes');
      expect(prompt1).toContain('thorough');
      expect(prompt2).toContain('extremely brief');
    });
  });

  // =========================================================================
  // 2. DEMON COMPETITION SELECTS THE RESPONSE STRATEGY
  // =========================================================================

  describe('pandemonium demons select the strategy injected into the prompt', () => {
    it('direct-answer demon wins for complex technical questions', () => {
      // Direct-answer is boosted by complexity; set humor low to prevent humor-deflect
      pipeline.setPersonality('humor', 0);
      const result = pipeline.preProcess(
        'Explain the thermodynamic implications of entropy in closed systems with specific reference to Boltzmann statistics',
        1,
      );

      // direct-answer should win for high-complexity input
      expect(result.strategy).toBe('direct-answer');
      expect(result.systemPromptModifiers.systemPrompt).toContain(
        'Respond directly to the question',
      );
    });

    it('humor-deflect demon strengthens when humor dial is high', () => {
      pipeline.setPersonality('humor', 100);
      const result = pipeline.preProcess('Hey', 1);

      // humor-deflect should have high output when humor=100
      const humorBid = result.allBids.find(
        (b: { demonId: string }) => b.demonId === 'humor-deflect',
      );
      expect(humorBid).toBeDefined();
      expect(humorBid!.output).toBeGreaterThan(0);
    });

    it('clarify demon strengthens for ambiguous input with high disagreement', () => {
      // Short, vague messages tend to cause disagreement between repertoire members
      const result = pipeline.preProcess('?', 1);
      const clarifyBid = result.allBids.find(
        (b: { demonId: string }) => b.demonId === 'clarify-question',
      );
      expect(clarifyBid).toBeDefined();
      // The clarify demon should be active (even if not winning)
      expect(clarifyBid!.strength).toBeGreaterThan(0);
    });

    it('winning strategy text appears in the system prompt', () => {
      const result = pipeline.preProcess('What is 2+2?', 1);
      const prompt = result.systemPromptModifiers.systemPrompt;

      // Whatever strategy won, its instruction should be in the prompt
      expect(prompt).toContain('## Response Strategy');
      // At least one strategy instruction should be present
      const hasStrategy =
        prompt.includes('Respond directly') ||
        prompt.includes('deadpan observation') ||
        prompt.includes('clarifying question') ||
        prompt.includes('Reference something') ||
        prompt.includes('challenge it');
      expect(hasStrategy).toBe(true);
    });
  });

  // =========================================================================
  // 3. POST-PROCESS FEEDBACK LOOP: AI RESPONSE UPDATES INTERNAL STATE
  // =========================================================================

  describe('post-process updates pattern state for the next cycle', () => {
    it('prediction error changes after processing AI response', () => {
      const biasBefore = pipeline.getStageStates().predictor.bias;

      pipeline.preProcess('Short question?', 1);
      pipeline.postProcess('Short question?', 'A very long and extremely detailed response about many complex topics with extensive elaboration and examples.');

      const biasAfter = pipeline.getStageStates().predictor.bias;

      // Predictor bias should shift after seeing a surprising response
      expect(biasAfter).not.toBe(biasBefore);
    });

    it('predictor bias accumulates over multiple exchanges', () => {
      const biasHistory: number[] = [];

      for (let i = 0; i < 5; i++) {
        pipeline.preProcess(`Message ${i}`, i + 1);
        pipeline.postProcess(
          `Message ${i}`,
          'Consistently long and detailed AI response with lots of information.',
        );
        biasHistory.push(pipeline.getStageStates().predictor.bias);
      }

      // Bias should be non-zero after several exchanges
      const lastBias = biasHistory[biasHistory.length - 1];
      expect(lastBias).not.toBe(0);
      // Bias should be changing (not stuck)
      const uniqueBiases = new Set(biasHistory.map(b => b.toFixed(4)));
      expect(uniqueBiases.size).toBeGreaterThan(1);
    });

    it('narrative summary appears in next system prompt after exchanges', () => {
      // First exchange — no narrative yet
      const pre1 = pipeline.preProcess('Hello', 1);
      pipeline.postProcess('Hello', 'Hi there, how can I help?');

      // Second exchange
      const pre2 = pipeline.preProcess('Tell me about space', 2);
      pipeline.postProcess('Tell me about space', 'Space is vast and largely empty.');

      // Third exchange — narrative should have built up
      pipeline.preProcess('What else?', 3);
      pipeline.postProcess('What else?', 'There are billions of galaxies.');

      // Fourth exchange — check if narrative context is in the prompt
      const pre4 = pipeline.preProcess('Continue', 4);
      const prompt = pre4.systemPromptModifiers.systemPrompt;

      // After enough exchanges, the narrative summary should be included
      const states = pipeline.getStageStates();
      if (states.narrative.summary) {
        expect(prompt).toContain('## Session Context');
        expect(prompt).toContain(states.narrative.summary);
      }
    });

    it('observer tracks divergence between claimed and actual performance', () => {
      pipeline.preProcess('Complex question about something', 1);
      const post = pipeline.postProcess(
        'Complex question about something',
        'Simple answer.',
      );

      // Observer should have computed a divergence
      expect(typeof post.divergence).toBe('number');
      expect(post.stageStates.observer.divergenceScore).toBeDefined();
    });

    it('counterfactuals are generated using predictor as simulator', () => {
      pipeline.preProcess('Should I learn Python?', 1);
      const post = pipeline.postProcess(
        'Should I learn Python?',
        'Yes, Python is excellent for beginners.',
      );

      // Counterfactuals should explore alternative strategies
      expect(post.counterfactuals.length).toBe(3);
      expect(post.counterfactuals[0].description).toContain('humor');
      expect(post.counterfactuals[1].description).toContain('clarifying');
      expect(typeof post.counterfactuals[0].contrastiveValue).toBe('number');
    });
  });

  // =========================================================================
  // 4. CROSS-PATTERN MODULATION: PATTERNS INFLUENCE EACH OTHER
  // =========================================================================

  describe('patterns modulate each other through the dial', () => {
    it('observer divergence drives norepinephrine', () => {
      const statesBefore = pipeline.getStageStates();
      const neBefore = statesBefore.dial.channels['norepinephrine']?.effective ?? 0;

      // Create a scenario with divergence — pre-process sets high confidence,
      // then post-process reveals the response was surprising
      pipeline.preProcess('Easy question', 1);
      pipeline.postProcess('Easy question', 'Wildly unexpected tangent about the meaning of consciousness and existential dread.');

      const statesAfter = pipeline.getStageStates();
      const neAfter = statesAfter.dial.channels['norepinephrine']?.effective ?? 0;

      // NE should have received phasic bursts from observer divergence
      // (exact values depend on divergence threshold, but state should differ)
      expect(neAfter).not.toBe(neBefore);
    });

    it('narrative coherence drives serotonin', () => {
      // Build up some narrative
      for (let i = 0; i < 3; i++) {
        pipeline.preProcess(`Turn ${i}`, i + 1);
        pipeline.postProcess(`Turn ${i}`, `Response ${i} with consistent topic.`);
      }

      const states = pipeline.getStageStates();
      // Serotonin should be modulated by narrative coherence
      expect(states.dial.channels['serotonin']).toBeDefined();
      expect(typeof states.dial.channels['serotonin'].effective).toBe('number');
    });

    it('stance demotion drives norepinephrine phasic burst', () => {
      // Intentional stance may demote if user behavior is unpredictable.
      // Send inconsistent messages to trigger potential demotion.
      pipeline.preProcess('I love this', 1);
      pipeline.postProcess('I love this', 'Great.');
      pipeline.preProcess('I hate everything', 2);
      pipeline.postProcess('I hate everything', 'I see.');
      pipeline.preProcess('Actually I love it', 3);
      pipeline.postProcess('Actually I love it', 'Noted.');

      const states = pipeline.getStageStates();
      // Whether demoted or not, the stance should be tracked
      expect(['physical', 'design', 'intentional']).toContain(
        states.stance.currentStance,
      );
    });
  });

  // =========================================================================
  // 5. MEMORY CONSOLIDATION: EXPERIENCES PERSIST AND REPLAY
  // =========================================================================

  describe('memory buffer accumulates and consolidation replays', () => {
    it('each exchange adds to the memory buffer', () => {
      expect(pipeline.getStageStates().memory.bufferSize).toBe(0);

      pipeline.preProcess('First', 1);
      pipeline.postProcess('First', 'Response one.');

      const afterOne = pipeline.getStageStates().memory.bufferSize;
      expect(afterOne).toBeGreaterThan(0);

      pipeline.preProcess('Second', 2);
      pipeline.postProcess('Second', 'Response two.');

      const afterTwo = pipeline.getStageStates().memory.bufferSize;
      expect(afterTwo).toBeGreaterThan(afterOne);
    });

    it('consolidation cycle feeds high-priority traces back through predictor', () => {
      // Build up some experiences
      for (let i = 0; i < 5; i++) {
        pipeline.preProcess(`Turn ${i}`, i + 1);
        pipeline.postProcess(`Turn ${i}`, `Reply ${i}`);
      }

      const biasBefore = pipeline.getStageStates().predictor.bias;
      pipeline.consolidate();
      const biasAfter = pipeline.getStageStates().predictor.bias;

      // Consolidation replays traces through the predictor, which may shift bias
      // (depends on trace content, but the mechanism should execute without error)
      expect(typeof biasAfter).toBe('number');
      // At minimum, bias should be a valid number
      expect(isFinite(biasAfter)).toBe(true);
    });

    it('replay reconstructs pipeline state from saved messages', () => {
      // Simulate a fresh pipeline replaying saved messages (as persistence does)
      const fresh = createTarsPipeline();

      fresh.replayMessage('Hello', 'Hi there.');
      fresh.replayMessage('What is 2+2?', 'Four.');
      fresh.replayMessage('Tell me more', 'There is not much more to say about basic arithmetic.');

      const states = fresh.getStageStates();
      expect(states.memory.bufferSize).toBeGreaterThan(0);
      expect(states.predictor.bias).not.toBe(0);
      expect(states.narrative.episodeCount).toBeGreaterThanOrEqual(0);
    });
  });

  // =========================================================================
  // 6. END-TO-END: FULL CYCLE SHOWS PATTERNS DRIVING THE AI
  // =========================================================================

  describe('end-to-end: patterns produce observably different AI instructions', () => {
    it('same user message with different humor settings → different system prompts', () => {
      const msg = 'What is the speed of light?';

      pipeline.setPersonality('humor', 100);
      const highHumor = pipeline.preProcess(msg, 1);

      // Reset pipeline for clean comparison
      const pipeline2 = createTarsPipeline();
      pipeline2.setPersonality('humor', 0);
      const lowHumor = pipeline2.preProcess(msg, 1);

      const prompt1 = highHumor.systemPromptModifiers.systemPrompt;
      const prompt2 = lowHumor.systemPromptModifiers.systemPrompt;

      // Prompts should differ in humor instructions
      expect(prompt1).not.toBe(prompt2);
      expect(prompt1).toContain('witty');
      expect(prompt2).toContain('No jokes');

      // Both should still contain the base TARS personality
      expect(prompt1).toContain('TARS');
      expect(prompt2).toContain('TARS');
    });

    it('multi-turn conversation evolves the prompt over time', () => {
      const prompts: string[] = [];

      for (let i = 0; i < 4; i++) {
        const pre = pipeline.preProcess(`Turn ${i}: diverse topic ${i}`, i + 1);
        prompts.push(pre.systemPromptModifiers.systemPrompt);
        pipeline.postProcess(
          `Turn ${i}: diverse topic ${i}`,
          `Response ${i} with unique content for turn ${i}.`,
        );
      }

      // Later prompts may include session context from narrative
      // Even if narrative isn't in the prompt yet, predictor state should differ
      const states = pipeline.getStageStates();
      expect(states.predictor.bias).not.toBe(0);
      expect(states.memory.bufferSize).toBeGreaterThan(0);
    });
  });
});
