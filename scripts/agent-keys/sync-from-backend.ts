/**
 * One-shot: fetch sc providers from running backend and sync to Hermes + OpenClaw.
 * Usage: bunx tsx scripts/agent-keys/sync-from-backend.ts [port]
 */
import {
  syncScProvidersToAgents,
  fetchScProviders,
} from '../../packages/desktop/src/process/services/agentKeys/syncScProvidersToAgents';

async function main(): Promise<number> {
  const portArg = process.argv[2];
  const port = portArg ? Number(portArg) : undefined;
  if (port && Number.isFinite(port)) {
    (globalThis as typeof globalThis & { __backendPort?: number }).__backendPort = port;
  }

  const providers = await fetchScProviders();
  console.log(`[sync] loaded ${providers.length} provider(s) from sc`);
  const withKeys = providers.filter((p) => p.enabled !== false && p.api_key?.trim());
  console.log(`[sync] ${withKeys.length} with API keys`);

  const result = await syncScProvidersToAgents(providers);
  console.log('[sync] result:', JSON.stringify(result, null, 2));
  return result.success ? 0 : 1;
}

main()
  .then((code) => process.exit(code))
  .catch((err) => {
    console.error('[sync] failed:', err);
    process.exit(1);
  });
