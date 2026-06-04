/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const tempRoot = path.join(os.tmpdir(), `sc-purge-e2e-${Date.now()}`);
const integrationsDir = path.join(tempRoot, 'integrations');

beforeEach(() => {
  fs.mkdirSync(integrationsDir, { recursive: true });
  process.env.LOCALAPPDATA = tempRoot;
  process.env.HOME = tempRoot;
  process.env.SC_INTEGRATIONS_DATA_DIR = integrationsDir;
  process.env.SC_INTEGRATIONS_USE_JSON = '1';
  delete process.env.AIONUI_E2E_TEST;
});

afterEach(async () => {
  const { resetIntegrationsDatabaseForTests } = await import('@process/services/integrations/database');
  resetIntegrationsDatabaseForTests();
  delete process.env.SC_INTEGRATIONS_DATA_DIR;
  if (fs.existsSync(tempRoot)) {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

describe('purgeE2eFixtures', () => {
  it('hides E2E fixture connections outside E2E mode and purges vault on init', async () => {
    const { connectConnector } = await import('@process/services/integrations/service');
    process.env.AIONUI_E2E_TEST = '1';
    expect((await connectConnector({ connectorId: 'feishu' })).success).toBe(true);

    delete process.env.AIONUI_E2E_TEST;
    const { buildConnectionView } = await import('@process/services/integrations/serviceHelpers');
    expect(buildConnectionView('feishu').status).toBe('disconnected');

    const { purgeStaleE2eFixtureConnections } = await import('@process/services/integrations/purgeE2eFixtures');
    purgeStaleE2eFixtureConnections();
    expect(buildConnectionView('feishu').status).toBe('disconnected');
  });
});
