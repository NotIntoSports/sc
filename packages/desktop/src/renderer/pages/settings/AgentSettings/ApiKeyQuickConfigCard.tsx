/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import { GOOGLE_AUTH_PROVIDER_ID } from '@/common/config/constants';
import type { IProvider } from '@/common/config/storage';
import { Button, Input, Message, Modal, Space, Typography } from '@arco-design/web-react';
import { Key, LinkOne } from '@icon-park/react';
import React, { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { PROVIDERS_SWR_KEY, useProvidersQuery } from '@/renderer/hooks/agent/useModelProviderList';
import { syncScProvidersToAgentsQuietly } from '@/renderer/utils/agent/syncScProvidersToAgents';
import { mutate } from 'swr';

const needsApiKey = (provider: IProvider): boolean => {
  if (provider.platform === 'gemini' || provider.platform === 'gemini-vertex-ai') return false;
  if (provider.platform === 'bedrock') return false;
  if (provider.id === GOOGLE_AUTH_PROVIDER_ID) return false;
  return !provider.api_key?.trim();
};

const ApiKeyQuickConfigCard: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: providers = [], isLoading } = useProvidersQuery();
  const [editing, setEditing] = useState<IProvider | null>(null);
  const [draftKey, setDraftKey] = useState('');
  const [saving, setSaving] = useState(false);

  const missingKeyProviders = useMemo(
    () => providers.filter((p) => p.enabled !== false && needsApiKey(p)),
    [providers]
  );

  const configuredCount = providers.filter((p) => p.enabled !== false && !needsApiKey(p)).length;

  const openEditor = useCallback((provider: IProvider) => {
    setEditing(provider);
    setDraftKey(provider.api_key ?? '');
  }, []);

  const handleSave = useCallback(async () => {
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

  if (isLoading) return null;

  return (
    <div className='mx-16px mb-16px rounded-12px border border-solid border-[var(--color-border-2)] bg-[var(--color-bg-2)] p-16px'>
      <div className='mb-12px flex flex-wrap items-start justify-between gap-12px'>
        <div className='flex items-start gap-10px min-w-0'>
          <div className='flex h-36px w-36px shrink-0 items-center justify-center rounded-10px bg-[rgba(var(--primary-6),0.08)] text-primary-6'>
            <Key theme='outline' size={18} />
          </div>
          <div className='min-w-0'>
            <Typography.Title heading={6} className='!mt-0 !mb-4px'>
              {t('settings.apiKeyQuick.title', { defaultValue: 'Quick API key setup' })}
            </Typography.Title>
            <Typography.Paragraph className='!mb-0 text-12px text-t-secondary'>
              {t('settings.apiKeyQuick.desc', {
                defaultValue: 'Configure model provider keys here without leaving Agents settings.',
              })}
            </Typography.Paragraph>
          </div>
        </div>
        <Button
          type='text'
          size='small'
          icon={<LinkOne theme='outline' size={14} />}
          onClick={() => navigate('/settings/model')}
        >
          {t('settings.apiKeyQuick.openModels', { defaultValue: 'Full model settings' })}
        </Button>
      </div>

      <Typography.Text className='mb-12px block text-12px text-t-secondary'>
        {t('settings.apiKeyQuick.summary', {
          defaultValue: '{{configured}} configured · {{missing}} need keys',
          configured: configuredCount,
          missing: missingKeyProviders.length,
        })}
      </Typography.Text>

      {missingKeyProviders.length === 0 ? (
        <Typography.Text className='text-12px text-[rgb(var(--success-6))]'>
          {t('settings.apiKeyQuick.allConfigured', { defaultValue: 'All providers have API keys configured.' })}
        </Typography.Text>
      ) : (
        <div className='flex flex-col gap-8px'>
          {missingKeyProviders.slice(0, 6).map((provider) => (
            <div
              key={provider.id}
              className='flex flex-wrap items-center justify-between gap-8px rounded-10px border border-solid border-[var(--color-border-1)] px-12px py-10px'
            >
              <div className='min-w-0'>
                <Typography.Text className='block text-13px font-medium'>{provider.name}</Typography.Text>
                <Typography.Text className='block truncate text-11px text-t-secondary'>
                  {provider.base_url}
                </Typography.Text>
              </div>
              <Button type='primary' size='mini' onClick={() => openEditor(provider)}>
                {t('settings.apiKeyQuick.configure', { defaultValue: 'Configure' })}
              </Button>
            </div>
          ))}
        </div>
      )}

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
        onOk={() => void handleSave()}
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
    </div>
  );
};

export default ApiKeyQuickConfigCard;
