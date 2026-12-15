import { describe, expect, it, vi } from 'vitest';
import { openWindowChannel } from './windows';

/** Channels of one name deliver to each other, not to the sender, as a BroadcastChannel does. */
function fakeChannels() {
  const all: { name: string; onmessage: ((e: { data: unknown }) => void) | null; closed: boolean }[] = [];
  return (name: string) => {
    const me = {
      name,
      onmessage: null as ((e: { data: unknown }) => void) | null,
      closed: false,
      postMessage(data: unknown) {
        for (const other of all) if (other !== me && other.name === name && !other.closed) other.onmessage?.({ data });
      },
      close() {
        me.closed = true;
      },
    };
    all.push(me);
    return me;
  };
}

describe('openWindowChannel', () => {
  it('delivers a message to the other windows and not to the sender', () => {
    const open = fakeChannels();
    const a = openWindowChannel<string>('x', open)!;
    const b = openWindowChannel<string>('x', open)!;
    const gotA = vi.fn();
    const gotB = vi.fn();
    a.listen(gotA);
    b.listen(gotB);
    a.post('hello');
    expect(gotB).toHaveBeenCalledWith('hello');
    expect(gotA).not.toHaveBeenCalled();
  });

  it('stops calling back after the stop function and after close', () => {
    const open = fakeChannels();
    const a = openWindowChannel<string>('x', open)!;
    const b = openWindowChannel<string>('x', open)!;
    const got = vi.fn();
    const stop = b.listen(got);
    stop();
    a.post('one');
    b.listen(got);
    b.close();
    a.post('two');
    expect(got).not.toHaveBeenCalled();
  });

  it('is undefined where there is no BroadcastChannel', () => {
    expect(openWindowChannel('x', undefined)).toBeDefined(); // jsdom or node supplies one
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(
      openWindowChannel('x', () => {
        throw new Error('blocked');
      }),
    ).toBeUndefined();
    warn.mockRestore();
  });
});
