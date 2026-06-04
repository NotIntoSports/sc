/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import { Button, Tag, Typography } from '@arco-design/web-react';
import { IconDownload, IconRefresh } from '@arco-design/web-react/icon';
import { Plus, Toolkit } from '@icon-park/react';
import { useTranslation } from 'react-i18next';
import type { AccioPluginCategoryGroup, AccioPluginMarketItem } from '@/common/types/accioPlugins';
import { useAccioPlugins } from '@/renderer/hooks/agent/useAccioPlugins';

const CATEGORY_LABELS: Record<AccioPluginCategoryGroup, string> = {
  communication: 'settings.pluginHub.accioCategoryCommunication',
  ecommerce: 'settings.pluginHub.accioCategoryEcommerce',
};

const CATEGORY_ORDER: AccioPluginCategoryGroup[] = ['communication', 'ecommerce'];

type AccioPluginActionProps = {
  plugin: AccioPluginMarketItem;
  onInstall: (code: string) => void;
  onUninstall: (code: string) => void;
};

const AccioPluginAction: React.FC<AccioPluginActionProps> = ({ plugin, onInstall, onUninstall }) => {
  const { t } = useTranslation();

  const cliBadge =
    plugin.cliNeedsFix && plugin.status === 'installed' ? (
      <Tag color='orangered' className='!rounded-8px !px-8px'>
        <span className='inline-flex items-center gap-4px'>
          <Toolkit theme='outline' size={12} />
          {t('settings.pluginHub.cliNeedsFix', { defaultValue: 'CLI needs setup' })}
        </span>
      </Tag>
    ) : null;

  switch (plugin.status) {
    case 'not_installed':
    case 'install_failed':
      if (plugin.cliNeedsFix && plugin.status === 'not_installed') {
        return cliBadge;
      }
      return (
        <Button
          type='primary'
          size='small'
          icon={plugin.status === 'install_failed' ? <IconRefresh /> : <IconDownload />}
          className='!min-w-72px !rounded-9px'
          onClick={() => void onInstall(plugin.pluginCode)}
        >
          {plugin.status === 'install_failed'
            ? t('common.retry', { defaultValue: 'Retry' })
            : t('settings.pluginHub.add', { defaultValue: 'Add' })}
        </Button>
      );
    case 'installing':
      return (
        <Button type='primary' size='small' loading disabled className='!min-w-72px !rounded-9px'>
          {t('settings.agentManagement.marketInstalling', { defaultValue: 'Installing...' })}
        </Button>
      );
    case 'installed':
      return (
        <div className='flex shrink-0 items-center gap-8px'>
          {cliBadge}
          <Button
            size='small'
            status='warning'
            className='!min-w-72px !rounded-9px'
            onClick={() => void onUninstall(plugin.pluginCode)}
          >
            {t('settings.agentManagement.marketUninstall', { defaultValue: 'Uninstall' })}
          </Button>
        </div>
      );
    default:
      return null;
  }
};

const AccioPluginsSection: React.FC = () => {
  const { t } = useTranslation();
  const { plugins, loading, error, accioAvailable, install, uninstall } = useAccioPlugins();

  const grouped = useMemo(() => {
    const map = new Map<AccioPluginCategoryGroup, AccioPluginMarketItem[]>();
    for (const group of CATEGORY_ORDER) {
      map.set(group, []);
    }
    for (const plugin of plugins) {
      const list = map.get(plugin.categoryGroup) ?? [];
      list.push(plugin);
      map.set(plugin.categoryGroup, list);
    }
    return map;
  }, [plugins]);

  return (
    <div className='mb-28px' data-testid='accio-plugins-section'>
      <div className='mb-12px'>
        <Typography.Text className='block text-13px font-medium text-t-primary'>
          {t('settings.pluginHub.accioTitle', { defaultValue: 'Accio 精选' })}
        </Typography.Text>
        <Typography.Paragraph className='!mb-0 text-12px text-t-secondary'>
          {t('settings.pluginHub.accioDesc', {
            defaultValue:
              'Popular Accio Work plugins. Skills are imported into sc; full OAuth/MCP connectors may still need Accio or manual MCP setup.',
          })}
          {accioAvailable
            ? ` ${t('settings.pluginHub.accioLocalHint', { defaultValue: 'Accio local data detected — full plugin packs can be copied when installed there.' })}`
            : ''}
        </Typography.Paragraph>
      </div>

      {loading ? (
        <Typography.Text type='secondary'>{t('common.loading', { defaultValue: 'Please wait...' })}</Typography.Text>
      ) : error ? (
        <Typography.Text type='secondary'>{error}</Typography.Text>
      ) : (
        CATEGORY_ORDER.map((group) => {
          const items = grouped.get(group) ?? [];
          if (items.length === 0) return null;
          return (
            <div key={group} className='mb-20px'>
              <Typography.Text className='mb-10px block text-13px font-medium text-t-primary'>
                {t(CATEGORY_LABELS[group], {
                  defaultValue:
                    group === 'communication' ? 'Communication & collaboration' : 'E-commerce & marketplaces',
                })}
              </Typography.Text>
              <div className='flex flex-col gap-8px'>
                {items.map((plugin) => (
                  <div
                    key={plugin.pluginCode}
                    data-testid={`accio-plugin-${plugin.pluginCode}`}
                    className='flex items-center gap-12px rounded-12px border border-solid border-[var(--color-border-2)] bg-[var(--color-bg-2)] px-14px py-12px'
                  >
                    <div className='flex h-40px w-40px shrink-0 items-center justify-center rounded-10px bg-fill-2'>
                      {plugin.iconUrl ? (
                        <img src={plugin.iconUrl} alt='' className='h-28px w-28px object-contain' />
                      ) : (
                        <Plus theme='outline' size={18} className='text-t-secondary' />
                      )}
                    </div>
                    <div className='min-w-0 flex-1'>
                      <Typography.Text className='block text-14px font-medium'>{plugin.displayName}</Typography.Text>
                      <Typography.Text className='block text-12px text-t-secondary line-clamp-2'>
                        {plugin.summary}
                      </Typography.Text>
                      {plugin.status === 'installed' && plugin.installedSkillCount ? (
                        <Typography.Text className='mt-4px block text-11px text-primary-6'>
                          {t('settings.pluginHub.skillsImported', {
                            defaultValue: '{{count}} skills imported',
                            count: plugin.installedSkillCount,
                          })}
                        </Typography.Text>
                      ) : null}
                      {plugin.status === 'install_failed' && plugin.installError ? (
                        <Typography.Text className='mt-4px block text-11px text-danger-6 line-clamp-2'>
                          {plugin.installError}
                        </Typography.Text>
                      ) : null}
                    </div>
                    <AccioPluginAction
                      plugin={plugin}
                      onInstall={(code) => void install(code)}
                      onUninstall={uninstall}
                    />
                  </div>
                ))}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};

export default AccioPluginsSection;
