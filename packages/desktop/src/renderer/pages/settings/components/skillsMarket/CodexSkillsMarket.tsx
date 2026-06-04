/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ipcBridge } from '@/common';
import GitHubSkillsMarket from './GitHubSkillsMarket';

type CodexSkillsMarketProps = {
  onImported?: () => void;
};

const CodexSkillsMarket: React.FC<CodexSkillsMarketProps> = ({ onImported }) => (
  <GitHubSkillsMarket
    onImported={onImported}
    beforeRefreshFeatured={() => ipcBridge.githubSkills.clearCodexFeaturedCache.invoke()}
    featuredLoader={() => ipcBridge.githubSkills.getCodexFeatured.invoke()}
    titleKey='settings.skillsHub.codexMarket.title'
    descKey='settings.skillsHub.codexMarket.desc'
  />
);

export default CodexSkillsMarket;
