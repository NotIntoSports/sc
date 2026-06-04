/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback } from 'react';
import { Form, Input, Link, Message, Modal, Typography } from '@arco-design/web-react';
import { LinkOne } from '@icon-park/react';
import { useTranslation } from 'react-i18next';
import { NETEASE_MAIL_AUTH_HELP_URL, resolveNeteaseMailAuthSetupUrl } from '@/common/config/scNeteaseProviders';
import { openExternalUrl } from '@/renderer/utils/platform';

const NETEASE_I18N = 'settings.appConnections.oauthApp.netease';

type NeteaseConnectModalProps = {
  visible: boolean;
  busy: boolean;
  onClose: () => void;
  onConnect: (input: {
    neteaseEmail: string;
    neteaseAuthCode: string;
  }) => Promise<{ success: boolean; error?: string }>;
};

const LINK_CLASS = 'inline-flex items-center gap-4px text-13px';

const NeteaseConnectModal: React.FC<NeteaseConnectModalProps> = ({ visible, busy, onClose, onConnect }) => {
  const { t } = useTranslation();
  const [form] = Form.useForm();
  const neteaseEmail = Form.useWatch('neteaseEmail', form) as string | undefined;

  const openExternal = useCallback(
    (url: string) => {
      void openExternalUrl(url).catch(() => {
        Message.error(t('messages.openLinkFailed', { defaultValue: 'Failed to open link' }));
      });
    },
    [t]
  );

  const handleOpenNeteaseSetup = useCallback(() => {
    openExternal(resolveNeteaseMailAuthSetupUrl(neteaseEmail?.trim()));
  }, [neteaseEmail, openExternal]);

  const handleOpenNeteaseHelp = useCallback(() => {
    openExternal(NETEASE_MAIL_AUTH_HELP_URL);
  }, [openExternal]);

  const handleOk = async () => {
    let values: { neteaseEmail?: string; neteaseAuthCode?: string };
    try {
      values = (await form.validate()) as { neteaseEmail?: string; neteaseAuthCode?: string };
    } catch {
      return;
    }

    Message.info(t('settings.appConnections.oauthOpeningBrowser', { defaultValue: 'Opening browser to sign in…' }));
    openExternal(resolveNeteaseMailAuthSetupUrl(values.neteaseEmail?.trim()));

    const result = await onConnect({
      neteaseEmail: values.neteaseEmail?.trim() ?? '',
      neteaseAuthCode: values.neteaseAuthCode?.trim() ?? '',
    });
    if (result.success) {
      Message.success(t('settings.appConnections.connectSuccess', { defaultValue: 'Connected' }));
      onClose();
      return;
    }
    if (result.error === 'NETEASE_CREDENTIALS_REQUIRED') {
      Message.warning(t(`${NETEASE_I18N}.credentialsRequired`));
      return;
    }
    if (result.error === 'NETEASE_UNSAFE_LOGIN' || result.error === 'NETEASE_AUTH_CODE_REQUIRED') {
      Message.warning(t(`${NETEASE_I18N}.unsafeLoginHint`));
      return;
    }
    if (result.error === 'NETEASE_INVALID_CREDENTIALS') {
      Message.error(
        t(`${NETEASE_I18N}.invalidCredentials`, {
          defaultValue: 'Invalid email or authorization code. Please check and try again.',
        })
      );
      return;
    }
    Message.error(result.error ?? t(`${NETEASE_I18N}.connectFailed`));
  };

  return (
    <Modal
      visible={visible}
      title={t(`${NETEASE_I18N}.modalTitle`)}
      okText={t('settings.appConnections.connect', { defaultValue: 'Connect' })}
      cancelText={t('common.cancel', { defaultValue: 'Cancel' })}
      confirmLoading={busy}
      onOk={() => void handleOk()}
      onCancel={onClose}
      unmountOnExit
      style={{ width: 520 }}
      data-testid='netease-connect-modal'
    >
      <Typography.Paragraph className='!mb-12px text-12px text-t-secondary'>
        {t(`${NETEASE_I18N}.modalDesc`)}
      </Typography.Paragraph>
      <div className='rounded-8px border border-solid border-[var(--color-border-2)] bg-[var(--color-fill-1)] p-12px text-12px text-t-secondary leading-relaxed space-y-8px mb-12px'>
        <p className='m-0'>{t(`${NETEASE_I18N}.stepAuthorize`)}</p>
        <p className='m-0'>{t(`${NETEASE_I18N}.stepAuthCode`)}</p>
        <div className='flex flex-col gap-6px items-start pt-4px'>
          <Link
            className={LINK_CLASS}
            icon={<LinkOne theme='outline' size={14} />}
            data-testid='open-netease-auth-setup'
            onClick={(event) => {
              event.preventDefault();
              handleOpenNeteaseSetup();
            }}
          >
            {t(`${NETEASE_I18N}.openNeteaseAuthSetup`)}
          </Link>
          <Link
            className={LINK_CLASS}
            icon={<LinkOne theme='outline' size={14} />}
            data-testid='open-netease-auth-help'
            onClick={(event) => {
              event.preventDefault();
              handleOpenNeteaseHelp();
            }}
          >
            {t(`${NETEASE_I18N}.openNeteaseAuthHelp`)}
          </Link>
        </div>
      </div>
      <Form form={form} layout='vertical'>
        <Form.Item
          label={t(`${NETEASE_I18N}.email`)}
          field='neteaseEmail'
          rules={[{ required: true, message: t(`${NETEASE_I18N}.emailRequired`) }]}
        >
          <Input placeholder='name@163.com' data-testid='netease-email-input' />
        </Form.Item>
        <Form.Item
          label={t(`${NETEASE_I18N}.authCode`)}
          field='neteaseAuthCode'
          rules={[{ required: true, message: t(`${NETEASE_I18N}.authCodeRequired`) }]}
        >
          <Input.Password
            placeholder={t(`${NETEASE_I18N}.authCodePlaceholder`)}
            data-testid='netease-auth-code-input'
            autoComplete='new-password'
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default NeteaseConnectModal;
