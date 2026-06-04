/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Avatar, Button, Switch, Typography } from '@arco-design/web-react';
import { Delete, EditTwo, Key, Robot } from '@icon-park/react';
import { useTranslation } from 'react-i18next';
import { resolveAgentLogo } from '@/renderer/utils/model/agentLogo';
import { resolveExtensionAssetUrl } from '@/renderer/utils/platform';

type DetectedAgent = {
  agent_type: string;
  backend?: string;
  icon?: string;
  name: string;
  custom_agent_id?: string;
  isExtension?: boolean;
  avatar?: string;
};

type CustomAgentCardData = {
  id: string;
  name: string;
  icon?: string;
  command?: string;
  args?: string[];
  enabled: boolean;
};

type AgentCardProps =
  | {
      type: 'detected';
      agent: DetectedAgent;
      onGoToChat: () => void;
      onConfigureApi?: () => void;
      onUninstall?: () => void;
    }
  | {
      type: 'notInstalled';
      agent: DetectedAgent;
      onInstall: () => void;
      installLabel?: string;
    }
  | {
      type: 'custom';
      agent: CustomAgentCardData;
      onGoToChat: () => void;
      onEdit: () => void;
      onDelete: () => void;
      onToggle: (enabled: boolean) => void;
    };

const cardShellClassName =
  'group flex min-h-[154px] flex-col rounded-12px border border-solid border-[var(--color-border-2)] bg-[var(--color-bg-2)] p-12px transition-colors hover:border-[var(--color-border-3)]';

const AgentCard: React.FC<AgentCardProps> = (props) => {
  const { t } = useTranslation();
  const goToChatButtonClassName = '!w-full !justify-center !rounded-10px !text-12px';

  if (props.type === 'detected' || props.type === 'notInstalled') {
    const { agent } = props;
    const extensionAvatar = resolveExtensionAssetUrl(agent.isExtension ? agent.avatar : undefined);
    const logo =
      extensionAvatar ||
      resolveAgentLogo({
        icon: agent.icon,
        backend: agent.backend || agent.agent_type,
        custom_agent_id: agent.custom_agent_id,
        isExtension: agent.isExtension,
      });

    const isNotInstalled = props.type === 'notInstalled';

    const onConfigureApi = props.type === 'detected' ? props.onConfigureApi : undefined;
    const onUninstall = props.type === 'detected' ? props.onUninstall : undefined;

    return (
      <div className={`${cardShellClassName} relative`}>
        {onUninstall ? (
          <Button
            type='text'
            size='mini'
            icon={<Delete theme='outline' size={14} />}
            status='danger'
            className='!absolute !left-6px !top-6px !h-24px !w-24px !p-0 opacity-0 transition-opacity group-hover:opacity-100'
            onClick={onUninstall}
            title={t('settings.agentManagement.marketUninstall', { defaultValue: 'Uninstall' })}
          />
        ) : null}
        {onConfigureApi ? (
          <Button
            type='text'
            size='mini'
            icon={<Key theme='outline' size={14} />}
            className='!absolute !right-6px !top-6px !h-24px !w-24px !p-0 opacity-0 transition-opacity group-hover:opacity-100'
            onClick={onConfigureApi}
            title={t('settings.agentManagement.configureApi', { defaultValue: 'Configure AI API' })}
          />
        ) : null}
        <div className='mb-10px flex justify-center'>
          <Avatar size={40} shape='square' style={{ flexShrink: 0, backgroundColor: 'transparent' }}>
            {logo ? <img src={logo} alt={agent.name} className='h-full w-full object-contain' /> : '🤖'}
          </Avatar>
        </div>

        <div className='mb-10px flex-1 text-center'>
          <Typography.Text className='block text-13px font-medium leading-18px line-clamp-2'>
            {agent.name}
          </Typography.Text>
          <Typography.Text
            className={`mt-4px block text-11px text-t-secondary ${isNotInstalled ? 'group-hover:hidden' : ''}`}
          >
            {isNotInstalled
              ? t('settings.agentManagement.notInstalled', { defaultValue: 'Not installed' })
              : t('settings.agentManagement.detected')}
          </Typography.Text>
        </div>

        {isNotInstalled ? (
          <Button
            type='primary'
            size='small'
            className={`${goToChatButtonClassName} hidden group-hover:!inline-flex`}
            onClick={props.onInstall}
          >
            {props.installLabel ??
              t('settings.runtimeManagement.installManaged', { defaultValue: 'One-click install to sc (recommended)' })}
          </Button>
        ) : (
          <div className='flex w-full flex-col gap-6px'>
            <Button size='small' type='secondary' onClick={props.onGoToChat} className={goToChatButtonClassName}>
              {t('settings.agentManagement.goToChat')}
            </Button>
            {onConfigureApi ? (
              <Button
                size='small'
                type='outline'
                className={`${goToChatButtonClassName} hidden group-hover:!inline-flex`}
                onClick={onConfigureApi}
              >
                {t('settings.agentManagement.configureApi', { defaultValue: 'Configure AI API' })}
              </Button>
            ) : null}
            {onUninstall ? (
              <Button
                size='small'
                status='warning'
                className={`${goToChatButtonClassName} hidden group-hover:!inline-flex`}
                onClick={onUninstall}
              >
                {t('settings.agentManagement.marketUninstall', { defaultValue: 'Uninstall' })}
              </Button>
            ) : null}
          </div>
        )}
      </div>
    );
  }

  const { agent, onGoToChat, onEdit, onDelete, onToggle } = props;

  return (
    <div className='flex items-center justify-between px-16px py-10px rd-8px bg-aou-1 hover:bg-aou-2'>
      <div className='flex items-center gap-12px min-w-0 flex-1'>
        <Avatar
          size={32}
          shape='square'
          style={{ flexShrink: 0, backgroundColor: agent.icon ? 'var(--color-fill-2)' : 'transparent', fontSize: 18 }}
        >
          {agent.icon || <Robot theme='outline' size='20' />}
        </Avatar>
        <div className='min-w-0 flex-1'>
          <Typography.Text className='font-medium text-14px'>{agent.name || 'Custom Agent'}</Typography.Text>
          <div className='text-12px text-t-secondary truncate'>
            {agent.command}
            {agent.args && agent.args.length > 0 ? ` ${agent.args.join(' ')}` : ''}
          </div>
        </div>
      </div>
      <div className='flex items-center gap-8px'>
        <Switch size='small' checked={agent.enabled !== false} onChange={onToggle} />
        <Button size='small' type='text' onClick={onGoToChat} disabled={agent.enabled === false}>
          {t('settings.agentManagement.goToChat')}
        </Button>
        <Button size='small' type='text' icon={<EditTwo theme='outline' size='14' />} onClick={onEdit} />
        <Button
          size='small'
          type='text'
          status='danger'
          icon={<Delete theme='outline' size='14' />}
          onClick={onDelete}
        />
      </div>
    </div>
  );
};

export default AgentCard;
