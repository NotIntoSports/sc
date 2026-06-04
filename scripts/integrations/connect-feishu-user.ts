/**
 * Connect Feishu using credentials already saved in the user's local vault.
 * Usage: bunx tsx scripts/integrations/connect-feishu-user.ts
 */
async function main(): Promise<number> {
  const { connectConnector, listConnectorsWithStatus } =
    await import('../../packages/desktop/src/process/services/integrations/service');

  const before = listConnectorsWithStatus().find((c) => c.id === 'feishu');
  console.log('[connect-feishu-user] before:', before?.connection.status, before?.oauthAppConfigured);

  const result = await connectConnector({ connectorId: 'feishu' });
  console.log('[connect-feishu-user] connect:', JSON.stringify(result, null, 2));

  const after = listConnectorsWithStatus().find((c) => c.id === 'feishu');
  console.log('[connect-feishu-user] after:', after?.connection.status, after?.connection.accountLabel);

  return result.success ? 0 : 1;
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    console.error('[connect-feishu-user] FAIL:', error);
    process.exit(1);
  });
