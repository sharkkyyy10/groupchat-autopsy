/** Runs jobs one after the other, in the order they were asked for. A job that fails doesn't hold up the next one. */
export function serial(): <T>(job: () => T | Promise<T>) => Promise<T> {
  let last: Promise<unknown> = Promise.resolve();
  return (job) => {
    const result = last.then(job);
    last = result.catch(() => {});
    return result;
  };
}
