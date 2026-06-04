/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useState } from 'react';
import { Button, Message, Select, Space, Typography } from '@arco-design/web-react';
import { useTranslation } from 'react-i18next';
import { ipcBridge } from '@/common';
import type { RuntimeSourceOverride } from '@/common/runtime/types';
import { useHermesRuntime } from '@/renderer/hooks/settings/hermes/useHermesRuntime';
import HermesInstallWizard from './HermesInstallWizard';

const sourceLabel = (source: string, t: (k: string, o?: { defaultValue?: string }) => string) => {
  switch (source) {
    case 'local':
      return t('settings.runtimeManagement.sourceLocal', { defaultValue: 'Local' });
    case 'managed':
      return t('settings.runtimeManagement.sourceManaged', { defaultValue: 'Managed' });
    case 'absent':
      return t('settings.runtimeManagement.sourceAbsent', { defaultValue: 'Not installed' });
    default:
      return source;
  }
};

const HermesRuntimeCard: React.FC = () => {
  const { t } = useTranslation();
  const { status, refresh, setSourceOverride, isLoading } = useHermesRuntime();
  const [installOpen, setInstallOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const overrideOptions = [
    { label: t('settings.runtimeManagement.sourceAuto', { defaultValue: 'Auto (default policy)' }), value: 'auto' },
    { label: t('settings.runtimeManagement.sourceForceLocal', { defaultValue: 'Force local' }), value: 'local' },
    { label: t('settings.runtimeManagement.sourceForceManaged', { defaultValue: 'Force managed' }), value: 'managed' },
  ];

  const handleCheckUpdate = useCallback(async () => {
    setBusy(true);
    try {
      const info = await ipcBridge.runtime.checkHermesUpdate.invoke();
      if (info?.updateAvailable) {
        Message.info(
          t('settings.runtimeManagement.updateAvailable', {
            defaultValue: 'Update available: {{latest}} (current {{current}})',
            latest: info.latest,
            current: info.current,
          })
        );
      } else {
        Message.success(t('settings.runtimeManagement.upToDate', { defaultValue: 'Hermes is up to date.' }));
      }
      await refresh();
    } catch (e) {
      Message.error(String(e));
    } finally {
      setBusy(false);
    }
  }, [refresh, t]);

  const handleApplyUpdate = useCallback(async () => {
    setBusy(true);
    try {
      const result = await ipcBridge.runtime.applyHermesUpdate.invoke({ backup: true });
      if (result.success) {
        Message.success(t('settings.runtimeManagement.updateSuccess', { defaultValue: 'Updated successfully.' }));
      } else {
        Message.error(result.error ?? t('settings.runtimeManagement.updateFailed', { defaultValue: 'Update failed.' }));
      }
      await refresh();
    } finally {
      setBusy(false);
    }
  }, [refresh, t]);

  const handleUninstall = useCallback(async () => {
    setBusy(true);
    try {
      await ipcBridge.runtime.uninstallHermes.invoke({ removeData: false });
      Message.success(
        t('settings.runtimeManagement.uninstallKeptData', { defaultValue: 'Managed runtime removed; data kept.' })
      );
      await refresh();
    } finally {
      setBusy(false);
    }
  }, [refresh, t]);

  const handleReinstall = useCallback(async () => {
    setBusy(true);
    try {
      if (status?.managed) {
        await ipcBridge.runtime.uninstallHermes.invoke({ removeData: false });
      }
      setInstallOpen(true);
    } finally {
      setBusy(false);
    }
  }, [status?.managed]);

  if (isLoading && !status) {
    return null;
  }

  const resolved = status?.resolvedSource ?? 'absent';
  const version = status?.resolvedVersion ?? '—';
  const latest = status?.pendingUpdate?.latest;
  const hasUpdate = Boolean(status?.pendingUpdate?.updateAvailable);

  return (
    <div className='mx-16px mb-16px rounded-12px border border-solid border-[var(--color-border-2)] bg-[var(--color-bg-2)] p-16px'>
      <Typography.Title heading={6} className='!mt-0 !mb-8px'>
        {t('settings.runtimeManagement.hermesTitle', { defaultValue: 'Hermes Agent runtime' })}
      </Typography.Title>
      <Typography.Paragraph className='!mb-12px text-12px text-t-secondary'>
        {t('settings.runtimeManagement.hermesDesc', {
          defaultValue:
            'Use your locally installed Hermes, or install a managed copy under %LocalAppData%\\AionUi\\runtimes\\hermes (isolated from ~/.hermes).',
        })}
      </Typography.Paragraph>

      <div className='flex flex-wrap items-center gap-8px mb-12px text-13px'>
        <span>
          {t('settings.runtimeManagement.activeSource', { defaultValue: 'Active' })}:{' '}
          <strong>{sourceLabel(resolved, t)}</strong>
        </span>
        <span>·</span>
        <span>
          {t('settings.runtimeManagement.version', { defaultValue: 'Version' })}: {version}
          {hasUpdate && latest ? ` → ${latest}` : ''}
        </span>
        {status?.managed?.browserToolsReady !== undefined && (
          <>
            <span>·</span>
            <span>
              {t('settings.runtimeManagement.browserTools', { defaultValue: 'Browser tools' })}:{' '}
              <strong>
                {status.managed.browserToolsReady
                  ? t('settings.runtimeManagement.browserToolsReady', { defaultValue: 'Ready' })
                  : t('settings.runtimeManagement.browserToolsMissing', { defaultValue: 'Not installed' })}
              </strong>
            </span>
          </>
        )}
      </div>

      <Space wrap className='mb-12px'>
        <Select
          style={{ width: 200 }}
          options={overrideOptions}
          placeholder={t('settings.runtimeManagement.sourcePreference', { defaultValue: 'Source' })}
          onChange={(v) => void setSourceOverride(v as RuntimeSourceOverride)}
        />
        {resolved === 'absent' && (
          <Button type='primary' onClick={() => setInstallOpen(true)}>
            {t('settings.runtimeManagement.installManaged', { defaultValue: 'Install to AionUi (recommended)' })}
          </Button>
        )}
        <Button
          loading={busy}
          onClick={() => void ipcBridge.runtime.redetectLocalHermes.invoke().then(() => refresh())}
        >
          {t('settings.runtimeManagement.redetectLocal', { defaultValue: 'Re-detect local' })}
        </Button>
        {status?.managed && (
          <>
            <Button loading={busy} onClick={() => void handleCheckUpdate()}>
              {t('settings.runtimeManagement.checkUpdate', { defaultValue: 'Check update' })}
            </Button>
            {hasUpdate && (
              <Button type='primary' loading={busy} onClick={() => void handleApplyUpdate()}>
                {t('settings.runtimeManagement.applyUpdate', { defaultValue: 'Update managed copy' })}
              </Button>
            )}
            <Button onClick={() => void ipcBridge.runtime.openHermesDataDir.invoke()}>
              {t('settings.runtimeManagement.openDataDir', { defaultValue: 'Open data directory' })}
            </Button>
            <Button loading={busy} onClick={() => void handleReinstall()}>
              {t('settings.runtimeManagement.reinstallManaged', { defaultValue: 'Reinstall managed' })}
            </Button>
            <Button status='warning' loading={busy} onClick={() => void handleUninstall()}>
              {t('settings.runtimeManagement.uninstallManaged', { defaultValue: 'Uninstall managed' })}
            </Button>
          </>
        )}
      </Space>

      <Typography.Text className='block text-11px text-t-secondary'>
        {t('settings.runtimeManagement.windowsShellHint', {
          defaultValue:
            'Windows uses PowerShell/cmd for terminal tools — WSL is not required. Managed install also bootstraps Hermes browser tools (Node + Chromium, large download). GUI desktop control is not included.',
        })}
      </Typography.Text>

      <HermesInstallWizard visible={installOpen} onClose={() => setInstallOpen(false)} onDone={() => refresh()} />
    </div>
  );
};

export default HermesRuntimeCard;
