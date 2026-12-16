export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  await import('./lib/app-settings'); // makes the chosen language available to every route
  const { startScheduler } = await import('./lib/scheduler');
  startScheduler();
}
