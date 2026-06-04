/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import { Button, Form, Input, Message, Modal, Typography } from '@arco-design/web-react';
import { Download, FolderOpen, Plus, Refresh, Search } from '@icon-park/react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

type ExternalSkill = { name: string; description: string; path: string };
type ExternalSource = {
  name: string;
  path: string;
  source: string;
  skills: ExternalSkill[];
};

const normalizeTestId = (name: string): string => name.replace(/[:/\s<>"'|?*]/g, '-');

type ExternalSkillsSectionProps = {
  onImported?: () => void;
};

const ExternalSkillsSection: React.FC<ExternalSkillsSectionProps> = ({ onImported }) => {
  const { t } = useTranslation();
  const [sources, setSources] = useState<ExternalSource[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeSource, setActiveSource] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [addPathOpen, setAddPathOpen] = useState(false);
  const [form] = Form.useForm();

  const loadSources = useCallback(async () => {
    setLoading(true);
    try {
      const list = await ipcBridge.fs.detectAndCountExternalSkills.invoke();
      setSources(list);
      if (list.length > 0 && !list.some((s) => s.source === activeSource)) {
        setActiveSource(list[0].source);
      }
    } catch (err) {
      console.error(err);
      Message.error(
        t('settings.skillsHub.external.loadError', { defaultValue: 'Failed to scan CLI skill directories.' })
      );
    } finally {
      setLoading(false);
    }
  }, [activeSource, t]);

  useEffect(() => {
    void loadSources();
  }, [loadSources]);

  const currentSource = useMemo(
    () => sources.find((s) => s.source === activeSource) ?? sources[0],
    [activeSource, sources]
  );

  const filteredSkills = useMemo(() => {
    const skills = currentSource?.skills ?? [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return skills;
    return skills.filter(
      (s) => s.name.toLowerCase().includes(q) || (s.description && s.description.toLowerCase().includes(q))
    );
  }, [currentSource, searchQuery]);

  const importOne = useCallback(
    async (skillPath: string) => {
      try {
        await ipcBridge.fs.importSkillWithSymlink.invoke({ skill_path: skillPath });
        Message.success(t('settings.skillsHub.importSuccess', { defaultValue: 'Skill imported successfully' }));
        onImported?.();
      } catch (err) {
        Message.error(String(err));
      }
    },
    [onImported, t]
  );

  const importAll = useCallback(async () => {
    if (!currentSource?.skills.length) return;
    let count = 0;
    for (const skill of currentSource.skills) {
      try {
        await ipcBridge.fs.importSkillWithSymlink.invoke({ skill_path: skill.path });
        count += 1;
      } catch {
        // continue batch
      }
    }
    Message.success(
      t('settings.skillsHub.external.importAllSuccess', {
        defaultValue: '{{count}} skills imported',
        count,
      })
    );
    onImported?.();
  }, [currentSource, onImported, t]);

  const handleAddPath = async () => {
    try {
      const values = await form.validate();
      await ipcBridge.fs.addCustomExternalPath.invoke({ name: values.name, path: values.path });
      Message.success(t('settings.skillsHub.external.pathAdded', { defaultValue: 'Custom skill path added.' }));
      setAddPathOpen(false);
      form.resetFields();
      await loadSources();
    } catch (err) {
      if (err) Message.error(String(err));
    }
  };

  return (
    <div data-testid='external-skills-section' className='py-8px'>
      <div className='mb-16px flex flex-wrap items-center justify-between gap-12px'>
        <div>
          <Typography.Title heading={6} className='!mt-0 !mb-4px'>
            {t('settings.skillsHub.external.title', { defaultValue: 'CLI Skills Market' })}
          </Typography.Title>
          <Typography.Text className='text-12px text-t-secondary'>
            {t('settings.skillsHub.external.desc', {
              defaultValue: 'Scan skills from Claude Code, Codex, Gemini CLI, OpenCode and custom folders.',
            })}
          </Typography.Text>
        </div>
        <div className='flex flex-wrap items-center gap-8px'>
          <Button
            data-testid='external-skills-refresh-button'
            icon={<Refresh size={14} className={loading ? 'animate-spin' : ''} />}
            onClick={() => void loadSources()}
          >
            {t('common.refresh', { defaultValue: 'Refresh' })}
          </Button>
          <Button data-testid='add-custom-path-button' icon={<Plus size={14} />} onClick={() => setAddPathOpen(true)}>
            {t('settings.skillsHub.addCustomPath', { defaultValue: 'Add custom path' })}
          </Button>
        </div>
      </div>

      {sources.length > 0 && (
        <div className='mb-12px flex flex-wrap gap-8px'>
          {sources.map((source) => (
            <button
              key={source.source}
              type='button'
              data-testid={`external-source-tab-${source.source}`}
              className={`rounded-8px border border-solid px-12px py-6px text-12px transition-colors ${
                currentSource?.source === source.source
                  ? 'border-primary-6 bg-[rgba(var(--primary-6),0.08)] text-primary-6'
                  : 'border-[var(--color-border-2)] text-t-secondary hover:border-[var(--color-border-3)]'
              }`}
              onClick={() => setActiveSource(source.source)}
            >
              {source.name} ({source.skills.length})
            </button>
          ))}
        </div>
      )}

      <div className='mb-12px flex flex-wrap items-center gap-12px'>
        <Input
          data-testid='external-skills-search-input'
          prefix={<Search size={14} />}
          placeholder={t('settings.skillsHub.searchPlaceholder', { defaultValue: 'Search skills...' })}
          value={searchQuery}
          onChange={setSearchQuery}
          style={{ width: 260 }}
          allowClear
        />
        {currentSource && currentSource.skills.length > 0 && (
          <Button data-testid='btn-import-all' type='primary' size='small' onClick={() => void importAll()}>
            {t('settings.skillsHub.external.importAll', { defaultValue: 'Import all' })}
          </Button>
        )}
      </div>

      {!currentSource || currentSource.skills.length === 0 ? (
        <div className='rounded-12px border border-dashed border-[var(--color-border-2)] py-32px text-center text-13px text-t-secondary'>
          {loading
            ? t('common.loading', { defaultValue: 'Please wait...' })
            : t('settings.skillsHub.external.empty', {
                defaultValue: 'No external CLI skills found. Install Codex/Claude CLI skills or add a custom path.',
              })}
        </div>
      ) : (
        <div className='grid grid-cols-1 gap-8px md:grid-cols-2'>
          {filteredSkills.map((skill) => (
            <div
              key={skill.path}
              data-testid={`external-skill-card-${normalizeTestId(skill.name)}`}
              className='flex items-start justify-between gap-12px rounded-12px border border-solid border-[var(--color-border-2)] bg-[var(--color-bg-2)] p-12px'
            >
              <div className='min-w-0 flex-1'>
                <Typography.Text className='block text-13px font-medium'>{skill.name}</Typography.Text>
                {skill.description && (
                  <Typography.Paragraph className='!mb-0 text-12px text-t-secondary line-clamp-2'>
                    {skill.description}
                  </Typography.Paragraph>
                )}
                <Typography.Text className='mt-4px block truncate text-11px text-t-tertiary font-mono'>
                  {skill.path}
                </Typography.Text>
              </div>
              <Button
                data-testid={`import-skill-button-${normalizeTestId(skill.name)}`}
                type='outline'
                size='mini'
                icon={<Download size={14} />}
                onClick={() => void importOne(skill.path)}
              >
                {t('settings.skillsHub.external.import', { defaultValue: 'Import' })}
              </Button>
            </div>
          ))}
        </div>
      )}

      <Modal
        visible={addPathOpen}
        title={t('settings.skillsHub.addCustomPath', { defaultValue: 'Add custom skill path' })}
        onCancel={() => setAddPathOpen(false)}
        onOk={() => void handleAddPath()}
        okText={t('common.confirm', { defaultValue: 'Confirm' })}
        cancelText={t('common.cancel', { defaultValue: 'Cancel' })}
      >
        <Form form={form} layout='vertical'>
          <Form.Item
            label={t('settings.skillsHub.customPathNamePlaceholder', { defaultValue: 'Name' })}
            field='name'
            rules={[{ required: true }]}
          >
            <Input placeholder={t('settings.skillsHub.customPathNamePlaceholder')} />
          </Form.Item>
          <Form.Item
            label={t('settings.skillsHub.customPathLabel', { defaultValue: 'Directory path' })}
            field='path'
            rules={[{ required: true }]}
          >
            <Input prefix={<FolderOpen size={14} />} placeholder={t('settings.skillsHub.customPathPlaceholder')} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default ExternalSkillsSection;
