import {
  createWorkspace,
  type Specialist,
  type Broadcast,
} from './global-workspace.js';

function createTestSpecialist(name: string): Specialist<string> & { received: Broadcast<string>[] } {
  const specialist = {
    received: [] as Broadcast<string>[],
    propose(input: string): Broadcast<string> | null {
      if (input.length > 0) {
        return { content: `${name}:${input}`, source: name, salience: input.length };
      }
      return null;
    },
    receive(broadcast: Broadcast<string>): void {
      specialist.received.push(broadcast);
    },
  };
  return specialist;
}

function createProposer(
  name: string,
  salience: number | null
): Specialist<string> & { received: Broadcast<string>[] } {
  const specialist = {
    received: [] as Broadcast<string>[],
    propose(input: string): Broadcast<string> | null {
      return salience === null
        ? null
        : { content: `${name}:${input}`, source: name, salience };
    },
    receive(broadcast: Broadcast<string>): void {
      specialist.received.push(broadcast);
    },
  };
  return specialist;
}

describe('Workspace', () => {
  it('should return null when no broadcasts are pending', () => {
    const ws = createWorkspace<string>();
    expect(ws.ignite()).toBeNull();
  });

  it('should select the highest-salience broadcast', () => {
    const ws = createWorkspace<string>();
    ws.submit({ content: 'low', source: 'a', salience: 1 });
    ws.submit({ content: 'high', source: 'b', salience: 10 });
    ws.submit({ content: 'mid', source: 'c', salience: 5 });

    const winner = ws.ignite();
    expect(winner).not.toBeNull();
    expect(winner?.content).toBe('high');
    expect(winner?.salience).toBe(10);
  });

  it('should broadcast the winner to all subscribed specialists', () => {
    const ws = createWorkspace<string>();
    const alice = createTestSpecialist('alice');
    const bob = createTestSpecialist('bob');

    ws.subscribe('alice', alice);
    ws.subscribe('bob', bob);
    ws.submit({ content: 'news', source: 'external', salience: 5 });

    ws.ignite();

    expect(alice.received).toHaveLength(1);
    expect(alice.received[0].content).toBe('news');
    expect(bob.received).toHaveLength(1);
    expect(bob.received[0].content).toBe('news');
  });

  it('should exclude the source specialist from receiving its own broadcast', () => {
    const ws = createWorkspace<string>();
    const alice = createTestSpecialist('alice');
    const bob = createTestSpecialist('bob');

    ws.subscribe('alice', alice);
    ws.subscribe('bob', bob);
    ws.submit({ content: 'from alice', source: 'alice', salience: 10 });

    ws.ignite();

    expect(alice.received).toHaveLength(0);
    expect(bob.received).toHaveLength(1);
    expect(bob.received[0].content).toBe('from alice');
  });

  it('should clear pending broadcasts after ignition', () => {
    const ws = createWorkspace<string>();
    ws.submit({ content: 'once', source: 'a', salience: 1 });
    ws.ignite();

    expect(ws.ignite()).toBeNull();
  });

  it('should support multiple ignition cycles', () => {
    const ws = createWorkspace<string>();
    const listener = createTestSpecialist('listener');
    ws.subscribe('listener', listener);

    ws.submit({ content: 'first', source: 'a', salience: 1 });
    ws.ignite();

    ws.submit({ content: 'second', source: 'b', salience: 2 });
    ws.ignite();

    expect(listener.received).toHaveLength(2);
    expect(listener.received[0].content).toBe('first');
    expect(listener.received[1].content).toBe('second');
  });

  describe('compete', () => {
    it('delivers the higher-salience proposal to every subscriber except its source', () => {
      const ws = createWorkspace<string>();
      const weak = createProposer('weak', 1);
      const strong = createProposer('strong', 5);
      const listener = createProposer('listener', null);
      ws.subscribe('weak', weak);
      ws.subscribe('strong', strong);
      ws.subscribe('listener', listener);

      const winner = ws.compete('stimulus');

      const expected = { content: 'strong:stimulus', source: 'strong', salience: 5 };
      expect(winner).toEqual(expected);
      expect(listener.received).toEqual([expected]);
      expect(weak.received).toEqual([expected]);
      expect(strong.received).toEqual([]);
    });

    it('lets a pending submitted broadcast outcompete the proposals', () => {
      const ws = createWorkspace<string>();
      const proposer = createProposer('proposer', 5);
      ws.subscribe('proposer', proposer);
      const submitted = { content: 'urgent', source: 'external', salience: 9 };
      ws.submit(submitted);

      expect(ws.compete('stimulus')).toEqual(submitted);
      expect(proposer.received).toEqual([submitted]);
      expect(ws.ignite()).toBeNull();
    });

    it('returns null and delivers nothing when no specialist proposes', () => {
      const ws = createWorkspace<string>();
      const listener = createProposer('listener', null);
      ws.subscribe('listener', listener);

      expect(ws.compete('stimulus')).toBeNull();
      expect(listener.received).toEqual([]);
    });
  });
});

