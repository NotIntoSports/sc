/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback } from 'react';
import { Message, Typography } from '@arco-design/web-react';
import { Copy } from '@icon-park/react';
import { useTranslation } from 'react-i18next';
import { getConnectorOAuthSetup } from '@/common/config/connectorOAuthSetup';
import type { ConnectorId } from '@/common/types/integrations';
import { openExternalUrl } from '@/renderer/utils/platform';
import { copyText } from '@/renderer/utils/ui/clipboard';

const LINK_CLASS = 'inline-flex items-center gap-4px !text-[rgb(var(--primary-6))] !font-medium cursor-pointer';

type ConnectorOAuthSetupStepsProps = {
  connectorId: ConnectorId;
};

const ConnectorOAuthSetupSteps: React.FC<ConnectorOAuthSetupStepsProps> = ({ connectorId }) => {
  const { t } = useTranslation();
  const setup = getConnectorOAuthSetup(connectorId);

  const handleCopyPermissions = useCallback(async () => {
    if (!setup?.permissionClipboard) {
      return;
    }
    try {
      await copyText(setup.permissionClipboard);
      Message.success(t('settings.appConnections.oauthApp.copyPermissionSuccess'));
    } catch {
      Message.error(t('common.copyFailed', { defaultValue: 'Copy failed' }));
    }
  }, [setup?.permissionClipboard, t]);

  const handleOpenConsole = useCallback(() => {
    if (!setup?.consoleUrl) {
      return;
    }
    void openExternalUrl(setup.consoleUrl).catch(() => {
      Message.error(t('messages.openLinkFailed', { defaultValue: 'Failed to open link' }));
    });
  }, [setup?.consoleUrl, t]);

  if (!setup) {
    return null;
  }

  const steps: string[] = [];
  for (let i = 1; i <= setup.stepCount; i += 1) {
    const key = `settings.appConnections.oauthApp.steps.${connectorId}.${i}`;
    steps.push(t(key, { defaultValue: '' }));
  }

  const stepsTitle = t(`settings.appConnections.oauthApp.stepsTitle.${connectorId}`, {
    defaultValue: t('settings.appConnections.oauthApp.stepsTitle'),
  });

  return (
    <div
      className='mb-16px rounded-8px border border-solid border-[var(--color-border-2)] bg-[var(--color-fill-1)] p-12px'
      data-testid={`connector-setup-steps-${connectorId}`}
    >
      <div className='flex items-center justify-between gap-8px mb-10px'>
        <Typography.Text className='text-13px font-medium text-t-primary'>{stepsTitle}</Typography.Text>
        <span
          role='button'
          tabIndex={0}
          className={LINK_CLASS}
          data-testid='open-oauth-console'
          onClick={handleOpenConsole}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              handleOpenConsole();
            }
          }}
        >
          {t(`settings.appConnections.oauthApp.openConsole.${connectorId}`, {
            defaultValue: t('settings.appConnections.oauthApp.openConsole'),
          })}
        </span>
      </div>
      <ol className='m-0 pl-18px text-12px text-t-secondary leading-relaxed space-y-8px'>
        {steps.map((text, index) => {
          const stepNumber = index + 1;
          const showCopy = stepNumber === setup.permissionCopyStep;
          if (!text) {
            return null;
          }
          return (
            <li key={stepNumber} className='list-decimal'>
              <span>{text}</span>
              {showCopy ? (
                <div className='mt-4px pl-0'>
                  <span
                    role='button'
                    tabIndex={0}
                    className={LINK_CLASS}
                    data-testid='copy-oauth-permission-list'
                    onClick={() => void handleCopyPermissions()}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        void handleCopyPermissions();
                      }
                    }}
                  >
                    <Copy theme='outline' size={14} />
                    {t('settings.appConnections.oauthApp.copyPermissionList')}
                  </span>
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
};

export default ConnectorOAuthSetupSteps;
