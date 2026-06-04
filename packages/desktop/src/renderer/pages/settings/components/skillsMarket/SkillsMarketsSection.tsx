/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import { Tabs, Typography } from '@arco-design/web-react';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import CodexSkillsMarket from './CodexSkillsMarket';
import ExternalSkillsSection from './ExternalSkillsSection';
import GitHubSkillsMarket from './GitHubSkillsMarket';

type SkillsMarketsSectionProps = {
  onImported?: () => void;
};

const SkillsMarketsSection: React.FC<SkillsMarketsSectionProps> = ({ onImported }) => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('cli');

  return (
    <div
      data-testid='skills-markets-section'
      className='px-[16px] md:px-[32px] py-32px bg-base rd-16px md:rd-24px shadow-sm border border-b-base'
    >
      <Typography.Title heading={6} className='!mt-0 !mb-4px'>
        {t('settings.skillsHub.marketsTitle', { defaultValue: 'Skills Market' })}
      </Typography.Title>
      <Typography.Paragraph className='!mb-16px text-12px text-t-secondary'>
        {t('settings.skillsHub.marketsDesc', {
          defaultValue: 'Browse CLI, Codex, and GitHub skill sources. Import once, use across all agents.',
        })}
      </Typography.Paragraph>

      <Tabs activeTab={activeTab} onChange={setActiveTab} type='rounded'>
        <Tabs.TabPane key='cli' title={t('settings.skillsHub.marketsTab.cli', { defaultValue: 'CLI / Local' })}>
          <ExternalSkillsSection onImported={onImported} />
        </Tabs.TabPane>
        <Tabs.TabPane key='codex' title={t('settings.skillsHub.marketsTab.codex', { defaultValue: 'Codex' })}>
          <CodexSkillsMarket onImported={onImported} />
        </Tabs.TabPane>
        <Tabs.TabPane key='github' title={t('settings.skillsHub.marketsTab.github', { defaultValue: 'GitHub' })}>
          <GitHubSkillsMarket
            onImported={onImported}
            featuredLoader={() => ipcBridge.githubSkills.getFeatured.invoke()}
          />
        </Tabs.TabPane>
      </Tabs>
    </div>
  );
};

export default SkillsMarketsSection;
