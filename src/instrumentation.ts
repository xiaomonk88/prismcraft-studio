export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Refund tasks orphaned by a previous crash/restart and keep sweeping periodically.
    const { ensureTaskSweeper } = await import("./lib/server/generation");
    ensureTaskSweeper();
  }
}
