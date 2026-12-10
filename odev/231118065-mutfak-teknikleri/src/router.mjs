export function createRouter({ choose }) {
  return async (query) => choose(query);
}
