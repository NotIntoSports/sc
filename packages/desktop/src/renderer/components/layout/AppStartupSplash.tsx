/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Spin, Typography } from '@arco-design/web-react';
import { useTranslation } from 'react-i18next';

const AppStartupSplash: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div
      className='min-h-screen flex flex-col items-center justify-center gap-16px bg-bg-1 text-t-primary'
      data-testid='app-startup-splash'
    >
      <Spin size={32} />
      <Typography.Text className='text-14px text-t-secondary'>
        {t('common.appStartup.loading', { defaultValue: 'Loading…' })}
      </Typography.Text>
    </div>
  );
};

export default AppStartupSplash;
