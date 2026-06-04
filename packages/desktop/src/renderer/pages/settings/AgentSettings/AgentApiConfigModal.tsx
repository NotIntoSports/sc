/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import { GOOGLE_AUTH_PROVIDER_ID } from '@/common/config/constants';
import type { IProvider } from '@/common/config/storage';
import { Button, Input, Message, Modal, Space, Typography } from '@arco-design/web-react';
import { LinkOne } from '@icon-park/react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { mutate } from 'swr';
import { PROVIDERS_SWR_KEY, useProvidersQuery } from '@/renderer/hooks/agent/useModelProviderList';
import type { AgentApiConfigKind } from '@/renderer/utils/agent/agentApiConfigKind';
import { syncScProvidersToAgentsQuietly } from '@/renderer/utils/agent/syncScProvidersToAgents';

type AgentApiConfigModalProps = {
  visible: boolean;
  kind: AgentApiConfigKind;
  agentName: string;
  onClose: () => void;
};

const needsApiKey = (provider: IProvider): boolean => {
  if (provider.platform === 'gemini' || provider.platform === 'gemini-vertex-ai') return false;
  if (provider.platform === 'bedrock') return false;
  if (provider.id === GOOGLE_AUTH_PROVIDER_ID) return false;
  return !provider.api_key?.trim();
};

const AgentApiConfigModal: React.FC<AgentApiConfigModalProps> = ({ visible, kind, agentName, onClose }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: providers = [] } = useProvidersQuery();
  const [editing, setEditing] = useState<IProvider | null>(null);
  const [draftKey, setDraftKey] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible && kind === 'sc_providers') {
      syncScProvidersToAgentsQuietly();
    }
  }, [visible, kind]);

  const missingKeyProviders = useMemo(
    () => providers.filter((p) => p.enabled !== false && needsApiKey(p)),
    [providers]
  );

  const handleSaveKey = useCallback(async () => {
    if (!editing) return;
    const trimmed = draftKey.trim();
    if (!trimmed) {
      Message.warning(t('settings.apiKeyQuick.emptyKey', { defaultValue: 'Please enter an API key.' }));
      return;
    }
    setSaving(true);
    try {
      await ipcBridge.mode.updateProvider.invoke({ id: editing.id, api_key: trimmed });
      await mutate(PROVIDERS_SWR_KEY);
      syncScProvidersToAgentsQuietly();
      Message.success(t('settings.apiKeyQuick.saveSuccess', { defaultValue: 'API key saved.' }));
      setEditing(null);
      setDraftKey('');
    } catch (err) {
      Message.error(String(err));
    } finally {
      setSaving(false);
    }
  }, [draftKey, editing, t]);

  const title = t('settings.agentApiConfig.modalTitle', {
    defaultValue: 'Configure AI — {{name}}',
    name: agentName,
  });

  return (
    <>
      <Modal visible={visible && !editing} title={title} onCancel={onClose} footer={null} style={{ maxWidth: 520 }}>
        {kind === 'sc_providers' && (
          <Space direction='vertical' className='w-full' size={12}>
            <Typography.Paragraph className='!mb-0 text-12px text-t-secondary'>
              {t('settings.agentApiConfig.scProvidersDesc', {
                defaultValue:
                  '{{name}} uses sc model providers. Keys sync automatically to Hermes and OpenClaw — configure once here.',
                name: agentName,
              })}
            </Typography.Paragraph>
            {missingKeyProviders.length === 0 ? (
              <Typography.Text className='text-12px text-[rgb(var(--success-6))]'>
                {t('settings.apiKeyQuick.allConfigured', { defaultValue: 'All providers have API keys configured.' })}
              </Typography.Text>
            ) : (
              <div className='flex flex-col gap-8px'>
                {missingKeyProviders.slice(0, 8).map((provider) => (
                  <div
                    key={provider.id}
                    className='flex flex-wrap items-center justify-between gap-8px rounded-10px border border-solid border-[var(--color-border-1)] px-12px py-10px'
                  >
                    <Typography.Text className='text-13px font-medium'>{provider.name}</Typography.Text>
                    <Button type='primary' size='mini' onClick={() => setEditing(provider)}>
                      {t('settings.apiKeyQuick.configure', { defaultValue: 'Configure' })}
                    </Button>
                  </div>
                ))}
              </div>
            )}
            <Button type='text' size='small' icon={<LinkOne size={14} />} onClick={() => navigate('/settings/model')}>
              {t('settings.apiKeyQuick.openModels', { defaultValue: 'Full model settings' })}
            </Button>
          </Space>
        )}

        {kind === 'cli_login' && (
          <Space direction='vertical' className='w-full' size={12}>
            <Typography.Paragraph className='!mb-0 text-12px text-t-secondary'>
              {t('settings.agentApiConfig.cliLoginDesc', {
                defaultValue:
                  '{{name}} authenticates through its own CLI (e.g. claude login, cursor auth). Run the vendor login in your terminal, or use Aion CLI / Hermes to chat with sc-configured models.',
                name: agentName,
              })}
            </Typography.Paragraph>
            <Typography.Text className='text-12px text-t-secondary'>
              {t('settings.agentApiConfig.cliLoginHint', {
                defaultValue: 'Tip: configure sc model keys for Aion CLI — it shares the same Skills and MCP setup.',
              })}
            </Typography.Text>
            <Button type='text' size='small' icon={<LinkOne size={14} />} onClick={() => navigate('/settings/model')}>
              {t('settings.apiKeyQuick.openModels', { defaultValue: 'Full model settings' })}
            </Button>
          </Space>
        )}
      </Modal>

      <Modal
        visible={Boolean(editing)}
        title={t('settings.apiKeyQuick.modalTitle', {
          defaultValue: 'Configure API key — {{name}}',
          name: editing?.name ?? '',
        })}
        onCancel={() => {
          setEditing(null);
          setDraftKey('');
        }}
        onOk={() => void handleSaveKey()}
        confirmLoading={saving}
        okText={t('common.save', { defaultValue: 'Save' })}
        cancelText={t('common.cancel', { defaultValue: 'Cancel' })}
      >
        <Space direction='vertical' className='w-full'>
          <Typography.Text className='text-12px text-t-secondary'>
            {t('settings.apiKeyQuick.modalHint', {
              defaultValue: 'Paste one or more keys (comma-separated). Stored locally on this device.',
            })}
          </Typography.Text>
          <Input.TextArea
            rows={4}
            value={draftKey}
            onChange={setDraftKey}
            placeholder={t('settings.apiKeyPlaceholder')}
          />
        </Space>
      </Modal>
    </>
  );
};

export default AgentApiConfigModal;
