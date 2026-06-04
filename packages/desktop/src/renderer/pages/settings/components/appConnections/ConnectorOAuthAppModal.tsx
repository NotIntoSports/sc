/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Form, Input, Message, Modal } from '@arco-design/web-react';
import { useTranslation } from 'react-i18next';
import { ipcBridge } from '@/common';
import type { ConnectorId } from '@/common/types/integrations';
import ConnectorOAuthSetupSteps from './ConnectorOAuthSetupSteps';

type ConnectorOAuthAppModalProps = {
  connectorId: ConnectorId | null;
  visible: boolean;
  onClose: () => void;
  onSaved: (connectorId: ConnectorId) => void | Promise<void>;
};

const ConnectorOAuthAppModal: React.FC<ConnectorOAuthAppModalProps> = ({ connectorId, visible, onClose, onSaved }) => {
  const { t } = useTranslation();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadConfig = useCallback(async () => {
    if (!connectorId) {
      return;
    }
    setLoading(true);
    try {
      const view = await ipcBridge.integrations.getOAuthAppConfig.invoke({ connectorId });
      form.setFieldsValue({
        clientId: view.clientId ?? '',
        clientSecret: '',
      });
    } finally {
      setLoading(false);
    }
  }, [connectorId, form]);

  useEffect(() => {
    if (visible && connectorId) {
      void loadConfig();
    } else {
      form.resetFields();
    }
  }, [visible, connectorId, loadConfig, form]);

  const handleSave = async () => {
    if (!connectorId) {
      return;
    }
    let values: { clientId?: string; clientSecret?: string };
    try {
      values = (await form.validate()) as { clientId?: string; clientSecret?: string };
    } catch {
      return;
    }

    const existing = await ipcBridge.integrations.getOAuthAppConfig.invoke({ connectorId });
    const clientSecret = values.clientSecret?.trim() ?? '';
    if (!clientSecret && !existing.hasClientSecret) {
      Message.warning(t('settings.appConnections.oauthApp.secretRequired'));
      return;
    }

    setSaving(true);
    try {
      const result = await ipcBridge.integrations.saveOAuthAppConfig.invoke({
        connectorId,
        clientId: values.clientId?.trim() ?? '',
        clientSecret,
      });
      if (!result.success) {
        Message.error(t('settings.appConnections.oauthApp.saveFailed'));
        return;
      }
      Message.success(t('settings.appConnections.oauthApp.saveSuccess'));
      await onSaved(connectorId);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const clientIdLabel = (() => {
    if (!connectorId) {
      return t('settings.appConnections.oauthApp.clientId');
    }
    return t(`settings.appConnections.oauthApp.clientId.${connectorId}`, {
      defaultValue: t('settings.appConnections.oauthApp.clientId'),
    });
  })();

  const clientSecretLabel = (() => {
    if (!connectorId) {
      return t('settings.appConnections.oauthApp.clientSecret');
    }
    return t(`settings.appConnections.oauthApp.clientSecret.${connectorId}`, {
      defaultValue: t('settings.appConnections.oauthApp.clientSecret'),
    });
  })();

  const modalSubtitle = connectorId
    ? t(`settings.appConnections.oauthApp.modalSubtitle.${connectorId}`, {
        defaultValue: t('settings.appConnections.oauthApp.modalSubtitle'),
      })
    : '';

  return (
    <Modal
      visible={visible}
      title={
        connectorId
          ? t('settings.appConnections.oauthApp.modalTitleShort', {
              name: t(`settings.appConnections.connectors.${connectorId}.name`, { defaultValue: connectorId }),
            })
          : ''
      }
      okText={t('common.save', { defaultValue: 'Save' })}
      cancelText={t('common.cancel', { defaultValue: 'Cancel' })}
      confirmLoading={saving}
      onOk={() => void handleSave()}
      onCancel={onClose}
      unmountOnExit
      style={{ width: 520 }}
      data-testid='connector-oauth-app-modal'
    >
      <p className='text-12px text-t-secondary mb-12px'>{modalSubtitle}</p>
      {connectorId ? <ConnectorOAuthSetupSteps connectorId={connectorId} /> : null}
      <Form form={form} layout='vertical' disabled={loading}>
        <Form.Item
          label={clientIdLabel}
          field='clientId'
          rules={[{ required: true, message: t('settings.appConnections.oauthApp.clientIdRequired') }]}
        >
          <Input data-testid='oauth-app-client-id' />
        </Form.Item>
        <Form.Item label={clientSecretLabel} field='clientSecret'>
          <Input.Password
            data-testid='oauth-app-client-secret'
            placeholder={t('settings.appConnections.oauthApp.secretPlaceholder')}
            autoComplete='new-password'
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default ConnectorOAuthAppModal;
