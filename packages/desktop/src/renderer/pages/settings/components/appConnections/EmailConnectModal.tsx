/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Message, Modal, Radio, Typography } from '@arco-design/web-react';
import { useTranslation } from 'react-i18next';
import type { EmailProvider } from '@/common/types/integrations';

const EMAIL_I18N = 'settings.appConnections.oauthApp.email';

type EmailConnectModalProps = {
  visible: boolean;
  busy: boolean;
  onClose: () => void;
  onPickNetease: () => void;
  onConnect: (input: { emailProvider: EmailProvider }) => Promise<{ success: boolean; error?: string }>;
};

const EmailConnectModal: React.FC<EmailConnectModalProps> = ({ visible, busy, onClose, onPickNetease, onConnect }) => {
  const { t } = useTranslation();
  const [provider, setProvider] = useState<EmailProvider>('gmail');

  const handleOk = async () => {
    if (provider === 'netease') {
      onClose();
      onPickNetease();
      return;
    }

    Message.info(t('settings.appConnections.oauthOpeningBrowser', { defaultValue: 'Opening browser to sign in…' }));
    const result = await onConnect({ emailProvider: 'gmail' });
    if (result.success) {
      Message.success(t('settings.appConnections.connectSuccess', { defaultValue: 'Connected' }));
      onClose();
      return;
    }
    if (result.error === 'GMAIL_OAUTH_NOT_CONFIGURED') {
      Message.error(t(`${EMAIL_I18N}.gmailNotConfigured`));
      return;
    }
    Message.error(result.error ?? t('common.failed', { defaultValue: 'Failed' }));
  };

  return (
    <Modal
      visible={visible}
      title={t(`${EMAIL_I18N}.modalTitle`)}
      okText={t('settings.appConnections.connect', { defaultValue: 'Connect' })}
      cancelText={t('common.cancel', { defaultValue: 'Cancel' })}
      confirmLoading={busy}
      onOk={() => void handleOk()}
      onCancel={onClose}
      unmountOnExit
      style={{ width: 520 }}
      data-testid='email-connect-modal'
    >
      <Typography.Paragraph className='!mb-12px text-12px text-t-secondary'>
        {t(`${EMAIL_I18N}.modalDesc`)}
      </Typography.Paragraph>

      <div className='mb-12px'>
        <Typography.Text className='text-13px font-medium text-t-primary block mb-8px'>
          {t(`${EMAIL_I18N}.providerLabel`)}
        </Typography.Text>
        <Radio.Group value={provider} onChange={setProvider} data-testid='email-provider-select'>
          <Radio value='gmail'>{t(`${EMAIL_I18N}.providerGmail`)}</Radio>
          <Radio value='netease'>{t(`${EMAIL_I18N}.providerNetease`)}</Radio>
        </Radio.Group>
      </div>

      <div className='rounded-8px border border-solid border-[var(--color-border-2)] bg-[var(--color-fill-1)] p-12px text-12px text-t-secondary leading-relaxed'>
        {provider === 'gmail' ? t(`${EMAIL_I18N}.gmailHint`) : t('settings.appConnections.oauthApp.netease.cardHint')}
      </div>
    </Modal>
  );
};

export default EmailConnectModal;
