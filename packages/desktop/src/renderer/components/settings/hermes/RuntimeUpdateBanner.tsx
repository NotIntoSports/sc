/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Button, Message } from '@arco-design/web-react';
import { useTranslation } from 'react-i18next';
import { ipcBridge } from '@/common';
import { useHermesRuntime } from '@/renderer/hooks/settings/hermes/useHermesRuntime';

const RuntimeUpdateBanner: React.FC = () => {
  const { t } = useTranslation();
  const { status, refresh } = useHermesRuntime();
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);

  const pending = status?.pendingUpdate;
  const show = !dismissed && status?.resolvedSource === 'managed' && pending?.updateAvailable;

  useEffect(() => {
    if (pending?.updateAvailable) {
      setDismissed(false);
    }
  }, [pending?.latest]);

  const handleUpdate = useCallback(async () => {
    setBusy(true);
    try {
      const result = await ipcBridge.runtime.applyHermesUpdate.invoke({ backup: true });
      if (result.success) {
        Message.success(t('settings.runtimeManagement.updateSuccess', { defaultValue: 'Updated successfully.' }));
        setDismissed(true);
      } else {
        Message.error(result.error ?? 'Update failed');
      }
      await refresh();
    } finally {
      setBusy(false);
    }
  }, [refresh, t]);

  if (!show || !pending) {
    return null;
  }

  return (
    <div className='flex items-center justify-between gap-12px px-12px py-8px bg-[rgba(var(--primary-6),0.08)] border-b border-solid border-[var(--color-border-2)]'>
      <span className='text-13px'>
        {t('settings.runtimeManagement.bannerUpdate', {
          defaultValue: 'Hermes can be updated to {{latest}}',
          latest: pending.latest,
        })}
      </span>
      <span className='flex gap-8px shrink-0'>
        <Button size='small' type='text' onClick={() => setDismissed(true)}>
          {t('settings.runtimeManagement.later', { defaultValue: 'Later' })}
        </Button>
        <Button size='small' type='primary' loading={busy} onClick={() => void handleUpdate()}>
          {t('settings.runtimeManagement.updateAndRestart', { defaultValue: 'Update' })}
        </Button>
      </span>
    </div>
  );
};

export default RuntimeUpdateBanner;
