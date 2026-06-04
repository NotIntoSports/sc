/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Message, Modal, Typography } from '@arco-design/web-react';
import { useTranslation } from 'react-i18next';

const DOUYIN_I18N = 'settings.appConnections.oauthApp.douyin';

type DouyinConnectModalProps = {
  visible: boolean;
  busy: boolean;
  onClose: () => void;
  onConnect: () => Promise<{ success: boolean; error?: string }>;
};

const DouyinConnectModal: React.FC<DouyinConnectModalProps> = ({ visible, busy, onClose, onConnect }) => {
  const { t } = useTranslation();

  const handleOk = async () => {
    Message.info(t('settings.appConnections.oauthOpeningBrowser', { defaultValue: 'Opening browser to sign in…' }));
    const result = await onConnect();
    if (result.success) {
      Message.success(t('settings.appConnections.connectSuccess', { defaultValue: 'Connected' }));
      onClose();
      return;
    }
    if (result.error === 'DOUYIN_OAUTH_NOT_CONFIGURED') {
      Message.error(t(`${DOUYIN_I18N}.notConfigured`));
      return;
    }
    Message.error(result.error ?? t(`${DOUYIN_I18N}.connectFailed`));
  };

  return (
    <Modal
      visible={visible}
      title={t(`${DOUYIN_I18N}.modalTitle`)}
      okText={t('settings.appConnections.connect', { defaultValue: 'Connect' })}
      cancelText={t('common.cancel', { defaultValue: 'Cancel' })}
      confirmLoading={busy}
      onOk={() => void handleOk()}
      onCancel={onClose}
      unmountOnExit
      style={{ width: 520 }}
      data-testid='douyin-connect-modal'
    >
      <Typography.Paragraph className='!mb-12px text-12px text-t-secondary'>
        {t(`${DOUYIN_I18N}.modalDesc`)}
      </Typography.Paragraph>
      <div className='rounded-8px border border-solid border-[var(--color-border-2)] bg-[var(--color-fill-1)] p-12px text-12px text-t-secondary leading-relaxed space-y-8px'>
        <p className='m-0'>{t(`${DOUYIN_I18N}.stepAuthorize`)}</p>
        <p className='m-0'>{t(`${DOUYIN_I18N}.stepCapabilities`)}</p>
      </div>
    </Modal>
  );
};

export default DouyinConnectModal;
