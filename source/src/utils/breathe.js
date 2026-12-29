// Long work done in pieces: await breathe() between two of them. The page gets its turn once a piece of work has lasted
// long enough, and as much time in all as the work: where a single frame takes long, the work goes on longer between two
// frames, or on a slow computer it would never be done.
let since = 0, budget = 24;
export async function breathe() {
  const t = performance.now(); if (t - since > 4000) since = t - budget; // new work: the page first
  if (t - since < budget) return;
  await new Promise((f) => setTimeout(f, 0));
  since = performance.now(); budget = Math.min(600, Math.max(24, since - t));
}
