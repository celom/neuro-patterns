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
});

