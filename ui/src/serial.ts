/**
 * Returns a function that runs the tasks of one key one after the other, in call order.
 * A task that waits is not dropped. A task that fails does not stop the next one.
 * The returned promise settles as the task does.
 */
export function serialByKey(): (key: string, task: () => Promise<void>) => Promise<void> {
  const tails = new Map<string, Promise<void>>();
  return (key, task) => {
    const result = (tails.get(key) ?? Promise.resolve()).then(task);
    const tail = result.catch(() => {});
    tails.set(key, tail);
    void tail.then(() => {
      if (tails.get(key) === tail) tails.delete(key);
    });
    return result;
  };
}
