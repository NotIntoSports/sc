/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import type { AgentMetadata } from '@/renderer/utils/model/agentTypes';
import AionModal from '@/renderer/components/base/AionModal';
import { useAgents } from '@/renderer/hooks/agent/useAgents';
import { useHermesRuntime } from '@/renderer/hooks/settings/hermes/useHermesRuntime';
import { Button, Modal, Typography } from '@arco-design/web-react';
import { Home, Plus } from '@icon-park/react';
import React, { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { mutate } from 'swr';
import AgentCard from './AgentCard';
import { AgentHubModal } from './AgentHubModal';
import AgentApiConfigModal from './AgentApiConfigModal';
import InlineAgentEditor, { type CustomAgentDraft } from './InlineAgentEditor';
import HermesAgentInstallCard from './HermesAgentInstallCard';
import { getAgentKey } from '@/renderer/pages/guid/hooks/agentSelectionUtils';
import { resolveAgentApiConfigKind, type AgentApiConfigKind } from '@/renderer/utils/agent/agentApiConfigKind';
import { isHermesManagedAgent, resolveHubExtensionName } from '@/renderer/utils/agent/resolveScManagedAgent';
import { DETECTED_AGENTS_SWR_KEY } from '@/renderer/utils/model/agentTypes';

const LocalAgents: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [hubModalVisible, setHubModalVisible] = useState(false);

  // Single fetch for all agents; both detected and custom lists are derived from it.
  const { agents: allAgents, revalidate: mutateAgents } = useAgents();
  const { status: hermesStatus, refresh: refreshHermes } = useHermesRuntime();

  const detectedAgents = allAgents.filter((a) => a.agent_type !== 'remote' && a.agent_source !== 'custom');

  const customAgents: AgentMetadata[] = allAgents.filter((a) => a.agent_source === 'custom');

  const [editorVisible, setEditorVisible] = useState(false);
  const [editingAgent, setEditingAgent] = useState<AgentMetadata | null>(null);
  const [apiConfigAgent, setApiConfigAgent] = useState<{ name: string; kind: AgentApiConfigKind } | null>(null);

  const handleSaveCustomAgent = useCallback(
    async (draft: CustomAgentDraft) => {
      const body = {
        name: draft.name,
        command: draft.command,
        icon: draft.icon,
        args: draft.args,
        env: draft.env,
        advanced: draft.advanced,
      };
      try {
        if (editingAgent) {
          await ipcBridge.acpConversation.updateCustomAgent.invoke({ id: editingAgent.id, ...body });
        } else {
          await ipcBridge.acpConversation.createCustomAgent.invoke(body);
        }
        await mutateAgents();
        setEditorVisible(false);
        setEditingAgent(null);
      } catch (err) {
        // Surface backend rejection (e.g. cli_not_found / acp_init_failed) without crashing.
        console.error('save custom agent failed:', err);
      }
    },
    [editingAgent, mutateAgents]
  );

  const handleDeleteCustomAgent = useCallback(
    async (agentId: string) => {
      try {
        await ipcBridge.acpConversation.deleteCustomAgent.invoke({ id: agentId });
        await mutateAgents();
      } catch (err) {
        console.error('delete custom agent failed:', err);
      }
    },
    [mutateAgents]
  );

  const handleToggleCustomAgent = useCallback(
    async (agentId: string, enabled: boolean) => {
      try {
        await ipcBridge.acpConversation.setAgentEnabled.invoke({ id: agentId, enabled });
        await mutateAgents();
      } catch (err) {
        console.error('toggle custom agent failed:', err);
      }
    },
    [mutateAgents]
  );

  // Aion CLI first among detected agents; Hermes slot after install comes from merged agent list.
  const aionrsAgent = detectedAgents?.find((a) => a.agent_type === 'aionrs' || a.backend === 'aionrs');
  const hermesAgent = detectedAgents?.find((a) => a.backend === 'hermes');
  const hideCatalogHermes =
    Boolean(hermesStatus?.managed && !hermesStatus.managed.healthy) || hermesStatus?.resolvedSource === 'absent';
  const otherDetected =
    detectedAgents?.filter((a) => a.agent_type !== 'aionrs' && a.backend !== 'aionrs' && a.backend !== 'hermes') ?? [];

  const openApiConfig = useCallback((agent: AgentMetadata) => {
    setApiConfigAgent({
      name: agent.name,
      kind: resolveAgentApiConfigKind(agent),
    });
  }, []);

  const goToChatWithAgent = useCallback(
    (agent: AgentMetadata) => {
      navigate('/guid', { state: { selectedAgentKey: getAgentKey(agent) } });
    },
    [navigate]
  );

  const canUninstallAgent = useCallback(
    (agent: AgentMetadata): boolean => {
      if (isHermesManagedAgent(agent) && hermesStatus?.managed) {
        return true;
      }
      if (agent.agent_source === 'extension' && resolveHubExtensionName(agent)) {
        return true;
      }
      return false;
    },
    [hermesStatus?.resolvedSource]
  );

  const handleUninstallAgent = useCallback(
    (agent: AgentMetadata) => {
      Modal.confirm({
        title: t('settings.agentManagement.uninstallConfirmTitle', {
          defaultValue: 'Uninstall {{name}}?',
          name: agent.name,
        }),
        content: t('settings.agentManagement.uninstallConfirmDesc', {
          defaultValue: 'This removes the sc-managed install. Local CLI agents are not affected.',
        }),
        okButtonProps: { status: 'warning' },
        onOk: async () => {
          if (isHermesManagedAgent(agent)) {
            await ipcBridge.runtime.uninstallHermes.invoke({ removeData: true });
            await refreshHermes();
            await mutateAgents();
            await mutate(DETECTED_AGENTS_SWR_KEY);
            return;
          }
          const hubName = resolveHubExtensionName(agent);
          if (hubName) {
            await ipcBridge.hub.uninstall.invoke({ name: hubName });
            await mutateAgents();
          }
        },
      });
    },
    [mutateAgents, refreshHermes, t]
  );

  const renderDetectedCard = useCallback(
    (agent: AgentMetadata) => (
      <AgentCard
        key={agent.backend || agent.agent_type || agent.id}
        type='detected'
        agent={agent}
        onGoToChat={() => goToChatWithAgent(agent)}
        onConfigureApi={() => openApiConfig(agent)}
        onUninstall={canUninstallAgent(agent) ? () => handleUninstallAgent(agent) : undefined}
      />
    ),
    [canUninstallAgent, goToChatWithAgent, handleUninstallAgent, openApiConfig]
  );

  const openCustomAgentEditor = useCallback(() => {
    setEditingAgent(null);
    setEditorVisible(true);
  }, []);

  return (
    <div className='flex flex-col gap-8px py-16px'>
      <div className='px-16px text-12px text-t-secondary'>
        <span>{t('settings.agentManagement.localAgentsDescription')} </span>
        <Button
          type='text'
          size='mini'
          className='!h-auto !p-0 !align-baseline !text-12px !font-normal !text-primary-6 hover:!text-primary-7 hover:!underline underline-offset-2'
          onClick={openCustomAgentEditor}
        >
          {t('settings.agentManagement.detectCustomAgent')}
        </Button>
      </div>

      <div className='px-16px mt-8px'>
        <div className='flex flex-col gap-14px rounded-16px border border-solid border-[rgba(var(--primary-6),0.18)] bg-[rgba(var(--primary-6),0.06)] p-16px md:flex-row md:items-center md:justify-between'>
          <div className='flex items-center gap-12px'>
            <div className='flex h-40px w-40px items-center justify-center leading-none rounded-12px border border-solid border-[rgba(var(--primary-6),0.12)] bg-[rgba(var(--primary-6),0.10)] text-primary-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'>
              <Home theme='outline' size='20' strokeWidth={2} className='block' />
            </div>
            <div className='min-w-0'>
              <Typography.Text className='mb-4px block text-15px font-medium text-t-primary'>
                {t('settings.agentManagement.installFromMarket')}
              </Typography.Text>
              <Typography.Text className='block text-12px leading-18px text-t-secondary'>
                {t('settings.agentManagement.discoverMoreAgents')}
              </Typography.Text>
            </div>
          </div>

          <Button
            type='primary'
            size='small'
            icon={<Plus size='14' />}
            className='!rounded-10px md:!min-w-144px'
            onClick={() => setHubModalVisible(true)}
          >
            {t('settings.agentManagement.installFromMarket')}
          </Button>
        </div>
      </div>

      {/* Detected Agents section */}
      <div className='px-16px mt-8px'>
        <Typography.Text className='text-12px font-medium text-t-secondary mb-4px block'>
          {t('settings.agentManagement.detected')}
        </Typography.Text>
      </div>
      <div className='grid grid-cols-2 gap-10px px-16px md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'>
        <HermesAgentInstallCard />
        {aionrsAgent && renderDetectedCard(aionrsAgent)}
        {hermesAgent && !hideCatalogHermes && renderDetectedCard(hermesAgent)}
        {otherDetected.map((agent) => renderDetectedCard(agent))}
      </div>
      {(!detectedAgents || detectedAgents.length === 0) && (
        <Typography.Text type='secondary' className='block px-16px py-16px text-center text-12px'>
          {t('settings.agentManagement.localAgentsEmpty')}
        </Typography.Text>
      )}

      {/* Custom Agents section */}
      {(editorVisible || (customAgents && customAgents.length > 0)) && (
        <div className='px-16px mt-16px'>
          <Typography.Text className='text-12px font-medium text-t-secondary mb-4px block'>
            {t('settings.agentManagement.customAgents', { defaultValue: 'Custom Agents' })}
          </Typography.Text>
        </div>
      )}

      <AionModal
        visible={editorVisible}
        onCancel={() => {
          setEditorVisible(false);
          setEditingAgent(null);
        }}
        header={{
          title: editingAgent
            ? t('settings.agentManagement.editCustomAgent')
            : t('settings.agentManagement.detectCustomAgent'),
          showClose: true,
        }}
        footer={null}
        style={{ maxWidth: '92vw', borderRadius: 16 }}
        contentStyle={{
          background: 'var(--dialog-fill-0)',
          borderRadius: 16,
          padding: '20px 24px 16px',
          overflow: 'auto',
        }}
      >
        {/* Conditional mount + key unmounts the editor on close so the
            next `创建自定义 Agent` click always starts from a blank form.
            The inner useEffect([agent]) only resets when the `agent`
            reference changes; two consecutive `null` values would not
            retrigger it. */}
        {editorVisible && (
          <InlineAgentEditor
            key={editingAgent?.id ?? 'new'}
            agent={editingAgent}
            onSave={(agent) => void handleSaveCustomAgent(agent)}
            onCancel={() => {
              setEditorVisible(false);
              setEditingAgent(null);
            }}
          />
        )}
      </AionModal>

      <div className='flex flex-col gap-4px px-0'>
        {customAgents?.map((agent) => (
          <AgentCard
            key={agent.id}
            type='custom'
            agent={agent}
            onGoToChat={() => goToChatWithAgent(agent)}
            onEdit={() => {
              setEditingAgent(agent);
              setEditorVisible(true);
            }}
            onDelete={() => void handleDeleteCustomAgent(agent.id)}
            onToggle={(enabled) => void handleToggleCustomAgent(agent.id, enabled)}
          />
        ))}
      </div>

      {hubModalVisible && <AgentHubModal visible={hubModalVisible} onCancel={() => setHubModalVisible(false)} />}

      <AgentApiConfigModal
        visible={Boolean(apiConfigAgent)}
        kind={apiConfigAgent?.kind ?? 'cli_login'}
        agentName={apiConfigAgent?.name ?? ''}
        onClose={() => setApiConfigAgent(null)}
      />
    </div>
  );
};

export default LocalAgents;
