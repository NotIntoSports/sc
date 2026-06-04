/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Button, Message, Typography } from '@arco-design/web-react';
import { LinkBreak, LinkOne } from '@icon-park/react';
import { useTranslation } from 'react-i18next';
import type { ConnectorId, ConnectorListItem } from '@/common/types/integrations';
import { getConnectorLogo } from '@/renderer/utils/integrations/connectorLogos';

type ConnectorCardProps = {
  item: ConnectorListItem;
  busy: boolean;
  onConnect: (id: ConnectorId) => void;
  onDisconnect: (id: ConnectorId) => void;
  onConfigureApp: (id: ConnectorId) => void;
};

const ConnectorLogo: React.FC<{ id: ConnectorId; name: string }> = ({ id, name }) => {
  const logo = getConnectorLogo(id);

  return (
    <div className='flex h-40px w-40px shrink-0 items-center justify-center overflow-hidden rounded-10px border border-solid border-[var(--color-border-2)] bg-[var(--color-bg-1)]'>
      {logo ? (
        <img src={logo} alt='' className='h-30px w-30px object-contain' draggable={false} aria-label={name} />
      ) : (
        <LinkOne theme='outline' size={20} className='text-primary-6' />
      )}
    </div>
  );
};

const ConnectorCard: React.FC<ConnectorCardProps> = ({ item, busy, onConnect, onDisconnect, onConfigureApp }) => {
  const { t } = useTranslation();
  const connected = item.connection.status === 'connected';
  const displayName = t(item.displayNameKey, { defaultValue: item.id });

  const statusLabel = (() => {
    if (item.availability === 'not_open') {
      return t('settings.appConnections.statusNotOpen', { defaultValue: 'Not available yet' });
    }
    if (item.availability === 'coming_soon') {
      return t('settings.appConnections.statusComingSoon', { defaultValue: 'Coming soon' });
    }
    if (connected) {
      return t('settings.appConnections.statusConnected', { defaultValue: 'Connected' });
    }
    return t('settings.appConnections.statusDisconnected', { defaultValue: 'Not connected' });
  })();

  const handlePrimary = () => {
    if (item.availability === 'not_open') {
      Message.info(
        t('settings.appConnections.customNotOpenToast', { defaultValue: 'Custom connectors are not open yet.' })
      );
      return;
    }
    if (item.availability === 'coming_soon') {
      Message.info(t('settings.appConnections.comingSoonToast', { defaultValue: 'This platform is coming soon.' }));
      return;
    }
    if (connected) {
      onDisconnect(item.id);
      return;
    }
    onConnect(item.id);
  };

  const primaryLabel = (() => {
    if (item.availability !== 'available') {
      return t('settings.appConnections.actionUnavailable', { defaultValue: 'Unavailable' });
    }
    if (connected) {
      return t('settings.appConnections.disconnect', { defaultValue: 'Disconnect' });
    }
    return t('settings.appConnections.connect', { defaultValue: 'Connect' });
  })();

  return (
    <div
      data-testid={`connector-card-${item.id}`}
      className='flex flex-col gap-10px rounded-12px border border-solid border-[var(--color-border-2)] bg-[var(--color-bg-2)] p-14px min-h-160px'
    >
      <div className='flex items-start gap-10px'>
        <ConnectorLogo id={item.id} name={displayName} />
        <div className='min-w-0 flex-1'>
          <Typography.Text className='block text-14px font-medium text-t-primary'>{displayName}</Typography.Text>
          <Typography.Paragraph className='!mb-0 text-12px text-t-secondary line-clamp-2'>
            {t(item.descriptionKey, { defaultValue: '' })}
          </Typography.Paragraph>
        </div>
      </div>

      <div className='flex items-center gap-6px text-12px'>
        <span
          className={`inline-block h-8px w-8px rounded-full ${
            connected ? 'bg-[rgb(var(--success-6))]' : 'bg-[var(--color-fill-4)]'
          }`}
        />
        <span className='text-t-secondary'>{statusLabel}</span>
      </div>

      {connected && item.connection.accountLabel ? (
        <Typography.Text className='text-12px text-t-tertiary truncate'>{item.connection.accountLabel}</Typography.Text>
      ) : null}

      {item.availability === 'available' && !connected && item.id === 'douyin' ? (
        <Typography.Text className='text-12px text-t-secondary'>
          {t('settings.appConnections.oauthApp.douyin.cardHint')}
        </Typography.Text>
      ) : null}

      {item.availability === 'available' && !connected && item.id === 'email' ? (
        <Typography.Text className='text-12px text-t-secondary'>
          {t('settings.appConnections.oauthApp.email.cardHint')}
        </Typography.Text>
      ) : null}

      {item.availability === 'available' && item.id !== 'email' && !item.oauthAppConfigured && !connected ? (
        <Typography.Text className='text-12px text-[rgb(var(--warning-6))]'>
          {t(`settings.appConnections.oauthApp.cardHint.${item.id}`, {
            defaultValue: t('settings.appConnections.oauthApp.configureFirst', {
              defaultValue: 'Configure your open-platform app first',
            }),
          })}
        </Typography.Text>
      ) : null}

      <div className='mt-auto flex flex-col gap-8px'>
        {item.availability === 'available' && item.id !== 'email' && item.id !== 'douyin' ? (
          <Button
            type='outline'
            size='small'
            long
            disabled={busy}
            data-testid={`connector-configure-app-${item.id}`}
            onClick={() => onConfigureApp(item.id)}
          >
            {t('settings.appConnections.oauthApp.configure', { defaultValue: 'Configure app' })}
          </Button>
        ) : null}
        <Button
          type={connected ? 'secondary' : 'primary'}
          size='small'
          long
          loading={busy}
          disabled={item.availability !== 'available' && !connected}
          icon={connected ? <LinkBreak theme='outline' size={14} /> : <LinkOne theme='outline' size={14} />}
          data-testid={`connector-connect-${item.id}`}
          onClick={handlePrimary}
        >
          {primaryLabel}
        </Button>
      </div>
    </div>
  );
};

export default ConnectorCard;
