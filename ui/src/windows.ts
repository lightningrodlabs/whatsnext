/**
 * One person can have the tool open in several windows: in Moss, the tool's own tab and
 * a prioritization opened from the pocket or from search. A peer signal reaches every window
 * of the person, but a window's own write reaches no other window of that person.
 * So each window tells the others over a BroadcastChannel, with the same message it sends to peers.
 *
 * The pattern comes from syn (packages/store/src/window-coordination.ts). syn also picks one
 * owner window with a Web Lock, because its windows answer sync messages. Here a window only
 * reads after a message, and a second read costs nothing, so no owner is needed.
 */
export interface WindowChannel<T> {
  post(message: T): void;
  /** Calls back for each message from another window. Returns the stop function. */
  listen(callback: (message: T) => void): () => void;
  close(): void;
}

interface ChannelLike {
  postMessage(data: unknown): void;
  close(): void;
  onmessage: ((event: { data: unknown }) => void) | null;
}

/**
 * The channel that the windows of one person share for one tool instance.
 * `undefined` where the browser has no BroadcastChannel: each window then catches up on the timer.
 */
export function openWindowChannel<T>(
  name: string,
  open: ((name: string) => ChannelLike) | undefined = defaultOpen(),
): WindowChannel<T> | undefined {
  if (!open) return undefined;
  let channel: ChannelLike;
  try {
    channel = open(name);
  } catch (e) {
    console.warn('whatsnext: no channel between windows', e);
    return undefined;
  }
  const listeners = new Set<(message: T) => void>();
  channel.onmessage = (event) => {
    for (const l of listeners) l(event.data as T);
  };
  return {
    post(message) {
      try {
        channel.postMessage(message);
      } catch (e) {
        // A message that cannot be sent is not a failed write. The other windows have the timer.
        console.warn('whatsnext: could not tell the other windows', e);
      }
    },
    listen(callback) {
      listeners.add(callback);
      return () => listeners.delete(callback);
    },
    close() {
      listeners.clear();
      channel.close();
    },
  };
}

function defaultOpen(): ((name: string) => ChannelLike) | undefined {
  const g = globalThis as { BroadcastChannel?: new (name: string) => ChannelLike };
  const Channel = g.BroadcastChannel;
  return typeof Channel === 'function' ? (name) => new Channel(name) : undefined;
}
