/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import type { FeaturedGitHubSkill, GitHubSkillRef, GitHubSkillSearchHit } from '@/common/types/githubSkills';
import { Button, Input, Message, Space, Spin, Tag, Typography } from '@arco-design/web-react';
import { Download, GithubOne, Refresh, Search, Star } from '@icon-park/react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isElectronDesktop, openExternalUrl } from '@/renderer/utils/platform';
import { useInstalledGitHubSkills } from './useInstalledGitHubSkills';

type MarketSkill = FeaturedGitHubSkill | (GitHubSkillSearchHit & { name: string; description: string });

const toRef = (skill: MarketSkill): GitHubSkillRef => ({
  owner: skill.owner,
  repo: skill.repo,
  skillPath: 'skillPath' in skill && skill.skillPath ? skill.skillPath : 'path' in skill ? skill.path : undefined,
  branch: 'branch' in skill ? skill.branch : undefined,
});

type GitHubSkillsMarketProps = {
  onImported?: () => void;
  featuredLoader: () => Promise<FeaturedGitHubSkill[]>;
  /** Called before reloading featured list (e.g. bust server-side cache). */
  beforeRefreshFeatured?: () => Promise<void>;
  titleKey?: string;
  descKey?: string;
};

const GitHubSkillsMarket: React.FC<GitHubSkillsMarketProps> = ({
  onImported,
  featuredLoader,
  beforeRefreshFeatured,
  titleKey = 'settings.skillsHub.githubMarket.title',
  descKey = 'settings.skillsHub.githubMarket.desc',
}) => {
  const { t } = useTranslation();
  const [featured, setFeatured] = useState<FeaturedGitHubSkill[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<MarketSkill[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [loadingFeatured, setLoadingFeatured] = useState(false);
  const [searching, setSearching] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const { refresh: refreshInstalled, isInstalled } = useInstalledGitHubSkills();

  const isDesktop = isElectronDesktop();

  const loadFeatured = useCallback(async () => {
    if (!isDesktop) return;
    setLoadingFeatured(true);
    try {
      const list = await featuredLoader();
      setFeatured(list);
    } catch (err) {
      console.error(err);
      Message.error(
        t('settings.skillsHub.githubMarket.loadError', { defaultValue: 'Failed to load featured skills.' })
      );
    } finally {
      setLoadingFeatured(false);
    }
  }, [featuredLoader, isDesktop, t]);

  useEffect(() => {
    void loadFeatured();
  }, [loadFeatured]);

  const handleSearch = useCallback(async () => {
    if (!isDesktop) return;
    const q = searchQuery.trim();
    if (!q) {
      setHasSearched(false);
      setSearchResults([]);
      return;
    }
    setSearching(true);
    setHasSearched(true);
    try {
      const hits = await ipcBridge.githubSkills.search.invoke({ query: q });
      setSearchResults(
        hits.map((hit) => ({
          ...hit,
          name: hit.path.split('/').filter(Boolean).pop() || hit.repo,
          description: hit.description ?? hit.path,
        }))
      );
      if (hits.length === 0) {
        Message.info(t('settings.skillsHub.githubMarket.noResults', { defaultValue: 'No GitHub skills found.' }));
      }
    } catch (err) {
      setSearchResults([]);
      Message.error(String(err));
    } finally {
      setSearching(false);
    }
  }, [isDesktop, searchQuery, t]);

  const importSkill = useCallback(
    async (skill: MarketSkill, mode: 'install' | 'update') => {
      if (!isDesktop) return;
      const ref = toRef(skill);
      const id = skill.id;
      setBusyId(id);
      try {
        const result =
          mode === 'update'
            ? await ipcBridge.githubSkills.update.invoke(ref)
            : await ipcBridge.githubSkills.install.invoke(ref);
        if (!result.success || !result.skillPath) {
          Message.error(result.error ?? t('settings.skillsHub.importError'));
          return;
        }
        await ipcBridge.fs.importSkillWithSymlink.invoke({ skill_path: result.skillPath });
        Message.success(
          t('settings.skillsHub.githubMarket.importSuccess', {
            defaultValue: 'Skill "{{name}}" imported from GitHub.',
            name: result.skillName ?? ref.repo,
          })
        );
        await refreshInstalled();
        onImported?.();
      } catch (err) {
        Message.error(String(err));
      } finally {
        setBusyId(null);
      }
    },
    [isDesktop, onImported, refreshInstalled, t]
  );

  const displayList: MarketSkill[] = useMemo(() => {
    if (hasSearched) return searchResults;
    return featured;
  }, [featured, hasSearched, searchResults]);

  if (!isDesktop) {
    return (
      <Typography.Text className='text-12px text-t-secondary'>
        {t('settings.skillsHub.githubMarket.desktopOnly', {
          defaultValue: 'GitHub skill market is available in the desktop app.',
        })}
      </Typography.Text>
    );
  }

  return (
    <div data-testid='github-skills-market-section' className='py-8px'>
      <div className='mb-16px flex flex-col gap-12px lg:flex-row lg:items-center lg:justify-between'>
        <div className='flex items-center gap-10px'>
          <GithubOne theme='filled' size={20} fill='var(--color-text-1)' />
          <span className='text-15px text-t-primary font-bold tracking-tight'>
            {t(titleKey, { defaultValue: 'GitHub Skills Market' })}
          </span>
          {!hasSearched && (
            <Tag size='small' color='arcoblue'>
              {t('settings.skillsHub.githubMarket.hotTag', { defaultValue: 'Popular' })}
            </Tag>
          )}
        </div>
        <Space wrap>
          <Input
            data-testid='input-search-github-skills'
            prefix={<Search size={14} />}
            placeholder={t('settings.skillsHub.githubMarket.searchPlaceholder', {
              defaultValue: 'Search GitHub for SKILL.md…',
            })}
            value={searchQuery}
            onChange={(value) => {
              setSearchQuery(value);
              if (!value.trim()) {
                setHasSearched(false);
                setSearchResults([]);
              }
            }}
            onPressEnter={() => void handleSearch()}
            style={{ width: 280 }}
            allowClear
          />
          <Button loading={searching} onClick={() => void handleSearch()}>
            {t('common.search', { defaultValue: 'Search' })}
          </Button>
          <Button
            icon={<Refresh size={14} />}
            onClick={() => {
              setHasSearched(false);
              setSearchResults([]);
              setSearchQuery('');
              void (async () => {
                await beforeRefreshFeatured?.();
                await loadFeatured();
              })();
            }}
          >
            {t('common.refresh', { defaultValue: 'Refresh' })}
          </Button>
        </Space>
      </div>

      <Typography.Paragraph className='!mb-16px text-12px text-t-secondary'>
        {t(descKey, {
          defaultValue:
            'Browse curated community skills or search GitHub repositories containing SKILL.md. Pull and update with one click.',
        })}
      </Typography.Paragraph>

      {loadingFeatured && !hasSearched ? (
        <div className='flex justify-center py-32px'>
          <Spin />
        </div>
      ) : displayList.length === 0 ? (
        <div className='rounded-12px border border-dashed border-[var(--color-border-2)] py-32px text-center text-13px text-t-secondary'>
          {hasSearched
            ? t('settings.skillsHub.githubMarket.noResults', { defaultValue: 'No GitHub skills found.' })
            : t('settings.skillsHub.noSkills', { defaultValue: 'No skills found.' })}
        </div>
      ) : (
        <div className='grid grid-cols-1 gap-10px md:grid-cols-2 xl:grid-cols-3'>
          {displayList.map((skill) => {
            const id = skill.id;
            const ref = toRef(skill);
            const repoLabel = `${ref.owner}/${ref.repo}`;
            const isBusy = busyId === id;
            const installed = isInstalled(ref);

            return (
              <div
                key={id}
                data-testid={`github-skill-card-${id.replace(/[/:]/g, '-')}`}
                className='flex flex-col rounded-12px border border-solid border-[var(--color-border-2)] bg-[var(--color-bg-2)] p-14px'
              >
                <div className='mb-8px flex items-start justify-between gap-8px'>
                  <Typography.Text className='text-14px font-semibold line-clamp-2'>{skill.name}</Typography.Text>
                  {typeof skill.stars === 'number' && skill.stars > 0 ? (
                    <span className='flex shrink-0 items-center gap-2px text-11px text-t-secondary'>
                      <Star theme='filled' size={12} />
                      {skill.stars}
                    </span>
                  ) : null}
                </div>
                <Typography.Text className='mb-6px block text-11px text-primary-6'>{repoLabel}</Typography.Text>
                <Typography.Paragraph className='!mb-12px flex-1 text-12px text-t-secondary line-clamp-3'>
                  {skill.description}
                </Typography.Paragraph>
                <Space wrap>
                  <Button
                    type='primary'
                    size='mini'
                    icon={<Download size={14} />}
                    loading={isBusy}
                    disabled={installed}
                    onClick={() => void importSkill(skill, 'install')}
                  >
                    {installed
                      ? t('settings.skillsHub.githubMarket.pulled', { defaultValue: 'Pulled' })
                      : t('settings.skillsHub.githubMarket.pull', { defaultValue: 'Pull' })}
                  </Button>
                  <Button
                    size='mini'
                    loading={isBusy}
                    disabled={!installed}
                    onClick={() => void importSkill(skill, 'update')}
                  >
                    {t('settings.skillsHub.githubMarket.update', { defaultValue: 'Update' })}
                  </Button>
                  <Button
                    type='text'
                    size='mini'
                    onClick={() =>
                      void openExternalUrl(
                        'htmlUrl' in skill && skill.htmlUrl ? skill.htmlUrl : `https://github.com/${repoLabel}`
                      ).catch(console.error)
                    }
                  >
                    GitHub
                  </Button>
                </Space>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default GitHubSkillsMarket;
