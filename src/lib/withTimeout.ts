/** React Native sets no time limit on requests, and a dead connection would hold the caller forever. */
export async function withTimeout<T>(task: PromiseLike<T>, limit: number, onExpire: () => T | Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expired = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(onExpire()), limit);
  });
  try {
    return await Promise.race([task, expired]);
  } finally {
    clearTimeout(timer);
  }
}
