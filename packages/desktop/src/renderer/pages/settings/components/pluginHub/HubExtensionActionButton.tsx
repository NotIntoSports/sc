/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Button, Tooltip } from '@arco-design/web-react';
import { IconDownload, IconRefresh } from '@arco-design/web-react/icon';
import { useTranslation } from 'react-i18next';
import type { IHubAgentItem } from '@/common/types/agent/hub';

type HubExtensionActionButtonProps = {
  item: IHubAgentItem;
  onInstall: (name: string) => void;
  onUninstall: (name: string) => void;
  onRetry: (name: string) => void;
  onUpdate: (name: string) => void;
  installLabel?: string;
  className?: string;
};

const HubExtensionActionButton: React.FC<HubExtensionActionButtonProps> = ({
  item,
  onInstall,
  onUninstall,
  onRetry,
  onUpdate,
  installLabel,
  className = '!min-w-80px !rounded-9px !px-10px',
}) => {
  const { t } = useTranslation();

  switch (item.status) {
    case 'not_installed':
      return (
        <Button
          type='primary'
          size='small'
          icon={<IconDownload />}
          className={className}
          onClick={() => onInstall(item.name)}
        >
          {installLabel ?? t('settings.agentManagement.marketInstall', { defaultValue: 'Install' })}
        </Button>
      );
    case 'installing':
    case 'uninstalling':
      return (
        <Button type='primary' size='small' loading disabled className={className}>
          {t('settings.agentManagement.marketInstalling', { defaultValue: 'Installing...' })}
        </Button>
      );
    case 'installed':
      return item.bundled ? (
        <Button size='small' type='secondary' disabled className={className}>
          {t('settings.installed', { defaultValue: 'Installed' })}
        </Button>
      ) : (
        <Button size='small' status='warning' className={className} onClick={() => onUninstall(item.name)}>
          {t('settings.agentManagement.marketUninstall', { defaultValue: 'Uninstall' })}
        </Button>
      );
    case 'install_failed':
      return (
        <Tooltip content={item.installError || t('common.failed', { defaultValue: 'Failed' })}>
          <Button
            status='danger'
            size='small'
            icon={<IconRefresh />}
            className={className}
            onClick={() => onRetry(item.name)}
          >
            {t('common.retry', { defaultValue: 'Retry' })}
          </Button>
        </Tooltip>
      );
    case 'update_available':
      return (
        <Button
          type='primary'
          size='small'
          icon={<IconDownload />}
          className={className}
          onClick={() => onUpdate(item.name)}
        >
          {t('settings.agentManagement.marketUpdate', { defaultValue: 'Update' })}
        </Button>
      );
    default:
      return null;
  }
};

export default HubExtensionActionButton;
