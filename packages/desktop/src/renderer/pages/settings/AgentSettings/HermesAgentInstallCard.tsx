/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { mutate } from 'swr';
import { useHermesRuntime } from '@/renderer/hooks/settings/hermes/useHermesRuntime';
import { DETECTED_AGENTS_SWR_KEY } from '@/renderer/utils/model/agentTypes';
import AgentCard from './AgentCard';
import HermesInstallWizard from './HermesInstallWizard';

const HermesAgentInstallCard: React.FC = () => {
  const { t } = useTranslation();
  const { status, refresh, isLoading } = useHermesRuntime();
  const [installOpen, setInstallOpen] = useState(false);

  if (isLoading || !status) return null;

  const managedNeedsSetup = !status.managed?.healthy;
  const usingExternalLocal = status.resolvedSource === 'local';
  if (!managedNeedsSetup || usingExternalLocal) return null;

  const needsRepair = Boolean(status.managed);

  return (
    <>
      <AgentCard
        type='notInstalled'
        agent={{
          agent_type: 'hermes',
          backend: 'hermes',
          name: t('settings.agentManagement.hermesAgentName', { defaultValue: 'Hermes Agent' }),
        }}
        onInstall={() => setInstallOpen(true)}
        installLabel={
          needsRepair
            ? t('settings.runtimeManagement.repairManaged', {
                defaultValue: 'Repair sc managed install',
              })
            : t('settings.runtimeManagement.installManaged', {
                defaultValue: 'One-click install to sc (recommended)',
              })
        }
      />
      <HermesInstallWizard
        visible={installOpen}
        onClose={() => setInstallOpen(false)}
        onDone={() => {
          void refresh();
          void mutate(DETECTED_AGENTS_SWR_KEY);
        }}
      />
    </>
  );
};

export default HermesAgentInstallCard;
