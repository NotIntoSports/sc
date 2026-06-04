/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import { Button, Message, Typography } from '@arco-design/web-react';
import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

const ChromeBrowserControlCard: React.FC = () => {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [ready, setReady] = useState(false);
  const [endpoint, setEndpoint] = useState('http://127.0.0.1:9222');

  const refreshStatus = useCallback(async () => {
    setChecking(true);
    try {
      const status = await ipcBridge.browser.getCdpStatus.invoke();
      setReady(status.ready);
      setEndpoint(status.endpoint);
    } catch {
      setReady(false);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const handleEnsureChrome = async () => {
    setLoading(true);
    try {
      const result = await ipcBridge.browser.ensureChrome.invoke();
      if (result.success) {
        Message.success(result.message);
        setReady(true);
        setEndpoint(result.endpoint);
      } else {
        Message.warning(result.message);
      }
    } catch (error) {
      Message.error(error instanceof Error ? error.message : String(error));
    } finally {
      setLoading(false);
    }
  };

  const openToolsTab = () => {
    window.location.hash = '#/settings/capabilities?tab=tools';
  };

  return (
    <div
      className='mb-16px p-16px bg-2 rd-16px border border-[var(--color-border-2)]'
      data-testid='chrome-browser-control-card'
    >
      <Typography.Title heading={6} className='!mt-0 !mb-4px'>
        {t('settings.browserControl.title', { defaultValue: 'Google Chrome 控制' })}
      </Typography.Title>
      <Typography.Paragraph className='!mb-12px text-12px text-t-secondary'>
        {t('settings.browserControl.desc', {
          defaultValue:
            '为 Hermes 启用 MCP 浏览器自动化：先在此启动 Chrome 远程调试（端口 9222），对话中即可用 chrome-devtools 打开网页、抓取数据（如抖音评论）。',
        })}
      </Typography.Paragraph>
      <div className='flex flex-wrap items-center gap-8px text-12px text-t-secondary mb-12px'>
        <span>
          {checking
            ? t('common.loading', { defaultValue: 'Please wait...' })
            : ready
              ? t('settings.browserControl.statusReady', { defaultValue: 'CDP 已就绪' })
              : t('settings.browserControl.statusOffline', { defaultValue: 'CDP 未开启' })}
        </span>
        <span className='font-mono text-11px opacity-80'>{endpoint}</span>
      </div>
      <div className='flex flex-wrap gap-8px'>
        <Button type='primary' size='small' loading={loading} onClick={() => void handleEnsureChrome()}>
          {t('settings.browserControl.ensureChrome', { defaultValue: '启动 Chrome 远程调试' })}
        </Button>
        <Button type='outline' size='small' loading={checking} onClick={() => void refreshStatus()}>
          {t('settings.browserControl.refresh', { defaultValue: '刷新状态' })}
        </Button>
        <Button type='text' size='small' onClick={openToolsTab}>
          {t('settings.browserControl.openMcpTools', { defaultValue: '查看 MCP 工具' })}
        </Button>
      </div>
    </div>
  );
};

export default ChromeBrowserControlCard;
