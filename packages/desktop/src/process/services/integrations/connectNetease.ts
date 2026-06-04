/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ConnectConnectorResult, StoredConnectorSecret } from '@/common/types/integrations';
import { isScNeteaseConnectReady } from '@/common/config/scNeteaseProviders';
import { verifyNeteaseMailCredentials } from './api/neteaseMail';
import { upsertConnectorAccountRow } from './database';
import { saveOAuthSecret } from './vault';
import { buildConnectionView } from './serviceHelpers';

type ConnectNeteaseInput = {
  neteaseEmail: string;
  neteaseAuthCode: string;
};

function persistNeteaseConnection(secret: StoredConnectorSecret): ConnectConnectorResult {
  saveOAuthSecret('email', secret);
  upsertConnectorAccountRow({
    connectorId: 'email',
    accountLabel: secret.accountLabel,
    externalUserId: secret.externalUserId,
    status: 'connected',
  });
  return { success: true, connection: buildConnectionView('email') };
}

export async function connectNeteaseMailAsync(input: ConnectNeteaseInput): Promise<ConnectConnectorResult> {
  if (!isScNeteaseConnectReady()) {
    return { success: false, error: 'NETEASE_CONNECT_NOT_READY' };
  }

  const email = input.neteaseEmail.trim();
  const authCode = input.neteaseAuthCode.trim();
  if (!email || !authCode) {
    return { success: false, error: 'NETEASE_CREDENTIALS_REQUIRED' };
  }
  if (!email.includes('@')) {
    return { success: false, error: 'NETEASE_EMAIL_INVALID' };
  }

  try {
    await verifyNeteaseMailCredentials(email, authCode);
    const secret: StoredConnectorSecret = {
      mode: 'oauth',
      accountLabel: email,
      accessToken: authCode,
      connectedAt: Date.now(),
      extra: {
        emailProvider: 'netease',
        neteaseEmail: email,
        neteaseAuthCode: authCode,
      },
    };
    return persistNeteaseConnection(secret);
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
