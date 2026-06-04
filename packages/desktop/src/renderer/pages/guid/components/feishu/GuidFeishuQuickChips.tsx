/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Button, Message, Typography } from '@arco-design/web-react';
import { useTranslation } from 'react-i18next';

type GuidFeishuQuickChipsProps = {
  connected: boolean;
  loading: boolean;
  onApplyPrompt: (text: string) => void;
};

const FEISHU_WEATHER_PROMPT = '请查昨天南京的气温（最高温、最低温），整理成表格后发到飞书。';

const FEISHU_GENERIC_PROMPT = '请把我需要的数据整理成表格，建飞书多维表格并把链接发到飞书。';

export const GuidFeishuQuickChips: React.FC<GuidFeishuQuickChipsProps> = ({ connected, loading, onApplyPrompt }) => {
  const { t } = useTranslation();

  const openConnections = () => {
    window.location.hash = '#/settings/capabilities?tab=connections';
  };

  if (loading) {
    return null;
  }

  return (
    <div className='mb-8px flex flex-col gap-8px'>
      {!connected ? (
        <div className='flex flex-wrap items-center gap-8px rd-12px bg-warning-1 px-12px py-8px'>
          <Typography.Text className='text-12px'>
            {t('guid.feishu.notConnected', {
              defaultValue: '飞书尚未连接。请先在「能力扩展 → 应用授权」里连接飞书，再发任务。',
            })}
          </Typography.Text>
          <Button size='mini' type='primary' onClick={openConnections}>
            {t('guid.feishu.goConnect', { defaultValue: '去连接' })}
          </Button>
        </div>
      ) : null}
      <div className='flex flex-wrap gap-8px'>
        <Button
          size='small'
          type='outline'
          disabled={!connected}
          onClick={() => {
            if (!connected) {
              Message.warning(t('guid.feishu.connectFirst', { defaultValue: '请先连接飞书' }));
              return;
            }
            onApplyPrompt(FEISHU_WEATHER_PROMPT);
          }}
        >
          {t('guid.feishu.chipWeather', { defaultValue: '飞书：气温做表并发送' })}
        </Button>
        <Button
          size='small'
          type='outline'
          disabled={!connected}
          onClick={() => {
            if (!connected) {
              Message.warning(t('guid.feishu.connectFirst', { defaultValue: '请先连接飞书' }));
              return;
            }
            onApplyPrompt(FEISHU_GENERIC_PROMPT);
          }}
        >
          {t('guid.feishu.chipGeneric', { defaultValue: '飞书：建表并发送' })}
        </Button>
      </div>
    </div>
  );
};
