/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useMemo } from 'react';
import { Button, Link, Typography } from '@arco-design/web-react';
import { Plus } from '@icon-park/react';
import { useTranslation } from 'react-i18next';
import { useHubExtensions } from '@/renderer/hooks/agent/useHubExtensions';
import { groupExtensionsByTag, isPluginHubExtension } from '@/renderer/utils/hub/hubExtensionFilters';
import { openExternalUrl, resolveExtensionAssetUrl } from '@/renderer/utils/platform';
import HubExtensionActionButton from './HubExtensionActionButton';
import AccioPluginsSection from './AccioPluginsSection';

const AION_HUB_REPO_URL = 'https://github.com/iOfficeAI/AionHub';

const TAG_LABELS: Record<string, string> = {
  general: 'settings.pluginHub.categoryGeneral',
  productivity: 'settings.pluginHub.categoryProductivity',
  communication: 'settings.pluginHub.categoryCommunication',
  ecommerce: 'settings.pluginHub.categoryEcommerce',
  social: 'settings.pluginHub.categorySocial',
};

const PluginHubMarket: React.FC = () => {
  const { t } = useTranslation();
  const filter = useCallback((ext: Parameters<typeof isPluginHubExtension>[0]) => isPluginHubExtension(ext), []);
  const { extensions, loading, error, install, uninstall, retryInstall, update } = useHubExtensions({ filter });

  const grouped = useMemo(() => groupExtensionsByTag(extensions), [extensions]);

  const openAionHubRepo = () => {
    void openExternalUrl(AION_HUB_REPO_URL).catch(console.error);
  };

  return (
    <div className='px-16px py-16px md:px-32px' data-testid='plugin-hub-market'>
      <div className='mb-16px flex flex-wrap items-start justify-between gap-12px'>
        <div className='min-w-0'>
          <Typography.Title heading={6} className='!mt-0 !mb-4px'>
            {t('settings.pluginHub.title', { defaultValue: 'Plugin Market' })}
          </Typography.Title>
          <Typography.Paragraph className='!mb-0 text-12px text-t-secondary'>
            {t('settings.pluginHub.desc', {
              defaultValue:
                'Install MCP tools, channel connectors, and skill packs. Accio curated plugins and AionHub extensions appear below.',
            })}
          </Typography.Paragraph>
        </div>
        <Button type='text' size='small' onClick={openAionHubRepo}>
          {t('settings.pluginHub.openHub', { defaultValue: 'Browse AionHub on GitHub' })}
        </Button>
      </div>

      <AccioPluginsSection />

      <Typography.Text className='mb-12px block text-13px font-medium text-t-primary'>
        {t('settings.pluginHub.aionHubTitle', { defaultValue: 'AionHub' })}
      </Typography.Text>

      {loading ? (
        <Typography.Text type='secondary'>{t('common.loading', { defaultValue: 'Please wait...' })}</Typography.Text>
      ) : error ? (
        <Typography.Text type='secondary'>{error}</Typography.Text>
      ) : extensions.length === 0 ? (
        <Typography.Text type='secondary'>
          {t('settings.pluginHub.empty', {
            defaultValue: 'No plugins in the market yet. Contribute extensions to AionHub on GitHub.',
          })}
        </Typography.Text>
      ) : (
        [...grouped.entries()].map(([tag, items]) => (
          <div key={tag} className='mb-24px'>
            <Typography.Text className='mb-10px block text-13px font-medium text-t-primary'>
              {t(TAG_LABELS[tag] ?? TAG_LABELS.general, { defaultValue: tag })}
            </Typography.Text>
            <div className='flex flex-col gap-8px'>
              {items.map((plugin) => {
                const iconUrl = resolveExtensionAssetUrl(plugin.icon);
                return (
                  <div
                    key={plugin.name}
                    data-testid={`plugin-hub-item-${plugin.name}`}
                    className='flex items-center gap-12px rounded-12px border border-solid border-[var(--color-border-2)] bg-[var(--color-bg-2)] px-14px py-12px'
                  >
                    <div className='flex h-40px w-40px shrink-0 items-center justify-center rounded-10px bg-fill-2'>
                      {iconUrl ? (
                        <img src={iconUrl} alt='' className='h-28px w-28px object-contain' />
                      ) : (
                        <Plus theme='outline' size={18} className='text-t-secondary' />
                      )}
                    </div>
                    <div className='min-w-0 flex-1'>
                      <Typography.Text className='block text-14px font-medium'>{plugin.display_name}</Typography.Text>
                      <Typography.Text className='block text-12px text-t-secondary line-clamp-2'>
                        {plugin.description}
                      </Typography.Text>
                      {plugin.contributes?.mcpServers?.length ? (
                        <Typography.Text className='mt-4px block text-11px text-primary-6'>
                          MCP × {plugin.contributes.mcpServers.length}
                          {plugin.contributes.channelPlugins?.length
                            ? ` · ${t('settings.pluginHub.channel', { defaultValue: 'Channel' })} × ${plugin.contributes.channelPlugins.length}`
                            : ''}
                        </Typography.Text>
                      ) : null}
                    </div>
                    <HubExtensionActionButton
                      item={plugin}
                      onInstall={(name) => void install(name)}
                      onUninstall={(name) => void uninstall(name)}
                      onRetry={(name) => void retryInstall(name)}
                      onUpdate={(name) => void update(name)}
                      installLabel={t('settings.pluginHub.add', { defaultValue: 'Add' })}
                      className='!min-w-72px !rounded-9px'
                    />
                  </div>
                );
              })}
            </div>
          </div>
        ))
      )}

      <div className='mt-8px text-12px text-t-secondary'>
        {t('settings.pluginHub.footerHint', { defaultValue: 'Want more plugins like Accio?' })}{' '}
        <Link onClick={openAionHubRepo}>
          {t('settings.pluginHub.contribute', { defaultValue: 'Submit to AionHub' })}
        </Link>
      </div>
    </div>
  );
};

export default PluginHubMarket;
