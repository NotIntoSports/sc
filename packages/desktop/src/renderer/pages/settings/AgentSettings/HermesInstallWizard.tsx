/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Modal, Progress, Typography } from '@arco-design/web-react';
import { useTranslation } from 'react-i18next';
import { ipcBridge } from '@/common';
import {
  labelForHermesInstallStage,
  parseHermesInstallUiStage,
  progressForHermesInstallStage,
  type HermesInstallUiStage,
} from './hermesInstallStages';

type Props = {
  visible: boolean;
  onClose: () => void;
  onDone: () => void;
};

const HermesInstallWizard: React.FC<Props> = ({ visible, onClose, onDone }) => {
  const { t } = useTranslation();
  const [logs, setLogs] = useState<string[]>([]);
  const [installing, setInstalling] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState<HermesInstallUiStage | undefined>();
  const [error, setError] = useState<string | undefined>();

  useEffect(() => {
    if (!visible) return;
    const unsub = ipcBridge.runtime.hermesInstallLog.on(({ line }) => {
      setLogs((prev) => [...prev.slice(-200), line]);
      const parsedStage = parseHermesInstallUiStage(line);
      if (parsedStage) {
        setStage(parsedStage);
        setProgress(progressForHermesInstallStage(parsedStage));
      } else {
        setProgress((p) => Math.min(95, p + 1));
      }
    });
    return () => {
      unsub?.();
    };
  }, [visible]);

  const runInstall = useCallback(async () => {
    setInstalling(true);
    setLogs([]);
    setError(undefined);
    setStage(undefined);
    setProgress(5);
    try {
      const result = await ipcBridge.runtime.installHermes.invoke();
      if (result.logTail?.length) {
        setLogs((prev) => [...prev, ...result.logTail]);
      }
      if (result.success) {
        setStage('done');
        setProgress(100);
        onDone();
        onClose();
      } else {
        setError(result.error ?? 'Install failed');
      }
    } catch (e) {
      setError(String(e));
    } finally {
      setInstalling(false);
    }
  }, [onClose, onDone]);

  const startedRef = useRef(false);
  useEffect(() => {
    if (!visible) {
      startedRef.current = false;
      return;
    }
    if (startedRef.current) return;
    startedRef.current = true;
    void runInstall();
  }, [visible, runInstall]);

  const stageLabel = stage ? labelForHermesInstallStage(stage, t) : labelForHermesInstallStage('python', t);

  return (
    <Modal
      visible={visible}
      title={t('settings.runtimeManagement.installTitle', { defaultValue: 'Install Hermes to sc' })}
      footer={
        <Button onClick={onClose} disabled={installing}>
          {t('common.close', { defaultValue: 'Close' })}
        </Button>
      }
      onCancel={onClose}
      autoFocus={false}
      style={{ width: 560 }}
    >
      <Typography.Text className='block mb-8px text-12px text-t-secondary'>{stageLabel}</Typography.Text>
      <Progress percent={progress} className='mb-12px' />
      {error && (
        <Typography.Text type='error' className='block mb-8px'>
          {error}
        </Typography.Text>
      )}
      <div className='max-h-240px overflow-auto rounded-8px bg-[var(--color-fill-2)] p-8px font-mono text-11px'>
        {logs.length === 0 ? (
          <Typography.Text type='secondary'>
            {t('settings.runtimeManagement.installStarting', { defaultValue: 'Starting install…' })}
          </Typography.Text>
        ) : (
          logs.map((line, i) => <div key={`${i}-${line.slice(0, 12)}`}>{line}</div>)
        )}
      </div>
    </Modal>
  );
};

export default HermesInstallWizard;
