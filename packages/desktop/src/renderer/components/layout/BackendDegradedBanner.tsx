/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Alert } from '@arco-design/web-react';
import { useTranslation } from 'react-i18next';

const BackendDegradedBanner: React.FC = () => {
  const { t } = useTranslation();
  const [dismissed, setDismissed] = useState(false);

  if (dismissed || !window.__backendStartupFailed) {
    return null;
  }

  return (
    <div className='shrink-0 px-12px pt-8px' data-testid='backend-degraded-banner'>
      <Alert
        type='warning'
        closable
        onClose={() => setDismissed(true)}
        title={t('common.backendDegraded.title')}
        content={t('common.backendDegraded.desc')}
      />
    </div>
  );
};

export default BackendDegradedBanner;
