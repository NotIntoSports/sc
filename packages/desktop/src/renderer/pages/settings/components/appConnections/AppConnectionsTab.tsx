/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useState } from 'react';
import { Button, Message, Typography } from '@arco-design/web-react';
import { useTranslation } from 'react-i18next';
import type { ConnectorId, EmailProvider } from '@/common/types/integrations';
import { useIntegrations } from '@/renderer/hooks/integrations/useIntegrations';
import ConnectorCard from './ConnectorCard';
import ConnectorOAuthAppModal from './ConnectorOAuthAppModal';
import EmailConnectModal from './EmailConnectModal';
import NeteaseConnectModal from './NeteaseConnectModal';
import DouyinConnectModal from './DouyinConnectModal';
import ChromeBrowserControlCard from './ChromeBrowserControlCard';

const AppConnectionsTab: React.FC = () => {
  const { t } = useTranslation();
  const { connectors, loading, actionId, connect, disconnect, runDemoSync, refresh } = useIntegrations();
  const [oauthModalConnectorId, setOauthModalConnectorId] = useState<ConnectorId | null>(null);
  const [emailModalVisible, setEmailModalVisible] = useState(false);
  const [neteaseModalVisible, setNeteaseModalVisible] = useState(false);
  const [douyinModalVisible, setDouyinModalVisible] = useState(false);

  const handleConnect = useCallback(
    async (id: ConnectorId) => {
      if (id === 'email') {
        setEmailModalVisible(true);
        return;
      }
      if (id === 'douyin') {
        setDouyinModalVisible(true);
        return;
      }

      const item = connectors.find((c) => c.id === id);
      if (item && !item.oauthAppConfigured) {
        setOauthModalConnectorId(id);
        Message.info(t('settings.appConnections.oauthApp.configureFirst'));
        return;
      }
      Message.info(t('settings.appConnections.oauthOpeningBrowser', { defaultValue: 'Opening browser to sign in…' }));
      const result = await connect(id);
      if (result.success) {
        Message.success(t('settings.appConnections.connectSuccess', { defaultValue: 'Connected' }));
        return;
      }
      if (result.error === 'NOT_OPEN') {
        Message.info(t('settings.appConnections.customNotOpenToast'));
        return;
      }
      if (result.error === 'COMING_SOON') {
        Message.info(t('settings.appConnections.comingSoonToast'));
        return;
      }
      if (result.error === 'OAUTH_APP_NOT_CONFIGURED') {
        setOauthModalConnectorId(id);
        Message.warning(t('settings.appConnections.oauthApp.configureFirst'));
        return;
      }
      Message.error(result.error ?? t('common.failed', { defaultValue: 'Failed' }));
    },
    [connect, connectors, t]
  );

  const handleEmailConnect = useCallback(
    async (input: { emailProvider: EmailProvider; neteaseEmail?: string; neteaseAuthCode?: string }) => {
      const result = await connect('email', input);
      if (result.success) {
        await refresh();
      }
      return result;
    },
    [connect, refresh]
  );

  const handleNeteaseConnect = useCallback(
    async (input: { neteaseEmail: string; neteaseAuthCode: string }) => {
      const result = await connect('email', {
        emailProvider: 'netease',
        neteaseEmail: input.neteaseEmail,
        neteaseAuthCode: input.neteaseAuthCode,
      });
      if (result.success) {
        await refresh();
      }
      return result;
    },
    [connect, refresh]
  );

  const handleDouyinConnect = useCallback(async () => {
    const result = await connect('douyin');
    if (result.success) {
      await refresh();
    }
    return result;
  }, [connect, refresh]);

  const handleConfigureApp = useCallback((id: ConnectorId) => {
    if (id === 'email') {
      setEmailModalVisible(true);
      return;
    }
    if (id === 'douyin') {
      setDouyinModalVisible(true);
      return;
    }
    setOauthModalConnectorId(id);
  }, []);

  const handleDisconnect = useCallback(
    async (id: ConnectorId) => {
      await disconnect(id);
      Message.success(t('settings.appConnections.disconnectSuccess', { defaultValue: 'Disconnected' }));
    },
    [disconnect, t]
  );

  const handleOAuthSaved = useCallback(
    async (id: ConnectorId) => {
      await refresh();
      if (id === 'feishu') {
        const result = await connect('feishu');
        if (result.success) {
          Message.success(t('settings.appConnections.connectSuccess', { defaultValue: 'Connected' }));
          return;
        }
        Message.error(result.error ?? t('common.failed', { defaultValue: 'Failed' }));
      }
    },
    [connect, refresh, t]
  );

  const handleRunSync = useCallback(async () => {
    const result = await runDemoSync();
    if (result.success) {
      Message.success(result.message);
      return;
    }
    Message.warning(result.message);
  }, [runDemoSync]);

  return (
    <div className='px-16px py-16px md:px-32px' data-testid='app-connections-tab'>
      <div className='mb-16px'>
        <Typography.Title heading={6} className='!mt-0 !mb-4px'>
          {t('settings.appConnections.title', { defaultValue: 'App connections' })}
        </Typography.Title>
        <Typography.Paragraph className='!mb-8px text-12px text-t-secondary'>
          {t('settings.appConnections.desc', {
            defaultValue: 'Connect apps via browser sign-in or email authorization. Tokens stay on this device.',
          })}
        </Typography.Paragraph>
        <Button type='outline' size='small' loading={actionId === 'sync'} onClick={() => void handleRunSync()}>
          {t('settings.appConnections.runDemoSync', { defaultValue: 'Run demo sync (Taobao → Feishu)' })}
        </Button>
      </div>

      <ChromeBrowserControlCard />

      {loading ? (
        <Typography.Text type='secondary'>{t('common.loading', { defaultValue: 'Please wait...' })}</Typography.Text>
      ) : (
        <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-12px'>
          {connectors.map((item) => (
            <ConnectorCard
              key={item.id}
              item={item}
              busy={actionId === item.id}
              onConnect={(id) => void handleConnect(id)}
              onDisconnect={(id) => void handleDisconnect(id)}
              onConfigureApp={handleConfigureApp}
            />
          ))}
        </div>
      )}

      <ConnectorOAuthAppModal
        connectorId={oauthModalConnectorId}
        visible={oauthModalConnectorId !== null}
        onClose={() => setOauthModalConnectorId(null)}
        onSaved={(id) => void handleOAuthSaved(id)}
      />

      <EmailConnectModal
        visible={emailModalVisible}
        busy={actionId === 'email'}
        onClose={() => setEmailModalVisible(false)}
        onPickNetease={() => setNeteaseModalVisible(true)}
        onConnect={handleEmailConnect}
      />

      <NeteaseConnectModal
        visible={neteaseModalVisible}
        busy={actionId === 'email'}
        onClose={() => setNeteaseModalVisible(false)}
        onConnect={handleNeteaseConnect}
      />

      <DouyinConnectModal
        visible={douyinModalVisible}
        busy={actionId === 'douyin'}
        onClose={() => setDouyinModalVisible(false)}
        onConnect={handleDouyinConnect}
      />
    </div>
  );
};

export default AppConnectionsTab;
