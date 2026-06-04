/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * CapabilitiesSettings — Combined page for Skills Hub and MCP/Tools.
 *
 * This page merges the previously separate "Skills Hub" (skill packs) and
 * "Tools" (MCP servers + speech-to-text) pages into a single "Capabilities"
 * entry, accessible via /settings/capabilities.
 *
 * Old routes (/settings/skills-hub and /settings/tools) are redirected here
 * with a ?tab= query parameter to select the appropriate tab.
 */

import { Tabs } from '@arco-design/web-react';
import classNames from 'classnames';
import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLayoutContext } from '@renderer/hooks/context/LayoutContext';
import SkillsHubSettings from './SkillsHubSettings';
import ToolsModalContent from '@/renderer/components/settings/SettingsModal/contents/ToolsModalContent';
import PluginHubMarket from './components/pluginHub/PluginHubMarket';
import AppConnectionsTab from './components/appConnections/AppConnectionsTab';
import SettingsPageWrapper from './components/SettingsPageWrapper';

type CapabilitiesTab = 'skills' | 'tools' | 'plugins' | 'connections';

type CapabilitiesSettingsProps = {
  layout?: 'settings' | 'standalone';
};

const isCapabilitiesTab = (value: string | null): value is CapabilitiesTab =>
  value === 'skills' || value === 'tools' || value === 'plugins' || value === 'connections';

const CapabilitiesSettings: React.FC<CapabilitiesSettingsProps> = ({ layout = 'settings' }) => {
  const { t } = useTranslation();
  const pageLayout = useLayoutContext();
  const isMobile = pageLayout?.isMobile ?? false;
  const [searchParams, setSearchParams] = useSearchParams();
  const fallbackTab: CapabilitiesTab = layout === 'standalone' ? 'connections' : 'skills';
  // Initialize from URL synchronously to avoid a flash of the default tab.
  const [activeTab, setActiveTab] = useState<CapabilitiesTab>(() => {
    const tabParam = searchParams.get('tab');
    return isCapabilitiesTab(tabParam) ? tabParam : fallbackTab;
  });

  // Re-sync if the URL changes externally (e.g. browser back/forward).
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (isCapabilitiesTab(tabParam) && tabParam !== activeTab) {
      setActiveTab(tabParam);
    }
  }, [searchParams, activeTab]);

  const handleTabChange = (key: string) => {
    if (isCapabilitiesTab(key)) {
      setActiveTab(key);
      // Preserve any other query params the embedded content may rely on.
      const next = new URLSearchParams(searchParams);
      next.set('tab', key);
      setSearchParams(next, { replace: true });
    }
  };

  const tabs = (
    <Tabs
      activeTab={activeTab}
      onChange={handleTabChange}
      type='line'
      className='flex flex-col flex-1 min-h-0 [&>.arco-tabs-content]:pt-0'
    >
      <Tabs.TabPane key='skills' title={t('settings.capabilitiesTab.skills', { defaultValue: 'Skills' })}>
        <SkillsHubSettings withWrapper={false} />
      </Tabs.TabPane>
      <Tabs.TabPane key='tools' title={t('settings.capabilitiesTab.tools', { defaultValue: 'MCP & Voice' })}>
        <ToolsModalContent />
      </Tabs.TabPane>
      <Tabs.TabPane key='plugins' title={t('settings.capabilitiesTab.plugins', { defaultValue: 'Plugins' })}>
        <PluginHubMarket />
      </Tabs.TabPane>
      <Tabs.TabPane
        key='connections'
        title={t('settings.capabilitiesTab.connections', { defaultValue: 'App connections' })}
        data-testid='capabilities-tab-connections'
      >
        <AppConnectionsTab />
      </Tabs.TabPane>
    </Tabs>
  );

  if (layout === 'standalone') {
    return (
      <div
        className={classNames(
          'w-full min-h-full box-border overflow-y-auto',
          isMobile ? 'px-16px py-14px' : 'px-12px py-24px md:px-40px md:py-32px'
        )}
      >
        <div className='mx-auto flex w-full max-w-1200px flex-col gap-16px'>
          <h1
            className={classNames(
              'm-0 font-bold text-t-primary',
              isMobile ? 'text-24px leading-[1.2]' : 'text-28px leading-[1.15]'
            )}
          >
            {t('settings.capabilities', { defaultValue: 'Capabilities' })}
          </h1>
          {tabs}
        </div>
      </div>
    );
  }

  return <SettingsPageWrapper contentClassName='max-w-1200px'>{tabs}</SettingsPageWrapper>;
};

export default CapabilitiesSettings;
