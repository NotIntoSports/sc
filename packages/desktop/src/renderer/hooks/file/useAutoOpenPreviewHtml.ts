/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import type { ConversationContextValue } from '@/renderer/hooks/context/ConversationContext';
import { addEventListener } from '@/renderer/utils/emitter';
import { useCallback, useEffect, useRef } from 'react';

const WORKSPACE_REFRESH_EVENTS = [
  'acp.workspace.refresh',
  'aionrs.workspace.refresh',
  'codex.workspace.refresh',
  'openclaw-gateway.workspace.refresh',
  'nanobot.workspace.refresh',
  'remote.workspace.refresh',
] as const;

const OPEN_DELAY_MS = 800;
const POLL_INTERVAL_MS = 3000;

/** Relative paths (under conversation workspace) that trigger auto-open in the system browser. */
const PREVIEW_CANDIDATE_REL_PATHS = ['courtyard-demo/preview.html', 'preview.html'] as const;

/** Basenames that should open in the system default app (browser for .html). */
export function isAutoOpenPreviewHtmlPath(filePath: string): boolean {
  const base = filePath.split(/[\\/]/).pop() ?? '';
  return base.toLowerCase() === 'preview.html';
}

export function joinWorkspacePath(workspace: string, relativePath: string): string {
  const base = workspace.replace(/[/\\]+$/, '');
  const tail = relativePath.replace(/^[/\\]+/, '');
  return `${base}/${tail}`;
}

export function buildPreviewCandidatePaths(workspace: string): string[] {
  return PREVIEW_CANDIDATE_REL_PATHS.map((rel) => joinWorkspacePath(workspace, rel));
}

const normalizePath = (value: string): string => {
  const normalized = value.replaceAll('\\', '/');
  if (normalized === '/private/var') return '/var';
  if (normalized.startsWith('/private/var/')) return normalized.slice('/private'.length);
  if (normalized === '/private/tmp') return '/tmp';
  if (normalized.startsWith('/private/tmp/')) return normalized.slice('/private'.length);
  return normalized;
};

/**
 * Opens newly created `preview.html` deliverables in the system default browser.
 * Uses workspace file watch + polling so agent file writes trigger open without manual refresh.
 */
export const useAutoOpenPreviewHtml = (
  conversation: Pick<ConversationContextValue, 'conversation_id' | 'workspace'> | null
) => {
  const knownPreviewFilesRef = useRef<Set<string>>(new Set());
  const openTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const workspace = conversation?.workspace?.trim() ? conversation.workspace : undefined;
  const normalizedWorkspace = workspace ? normalizePath(workspace) : undefined;

  const clearPendingOpenTimers = useCallback(() => {
    for (const timer of openTimersRef.current.values()) {
      clearTimeout(timer);
    }
    openTimersRef.current.clear();
  }, []);

  const openPreviewHtml = useCallback((file_path: string) => {
    const normalizedFilePath = normalizePath(file_path);
    if (openTimersRef.current.has(normalizedFilePath)) return;

    const timer = setTimeout(() => {
      openTimersRef.current.delete(normalizedFilePath);
      void ipcBridge.shell.openFile.invoke(file_path).catch(() => {});
    }, OPEN_DELAY_MS);

    openTimersRef.current.set(normalizedFilePath, timer);
  }, []);

  const considerPreviewFile = useCallback(
    (file_path: string) => {
      if (!isAutoOpenPreviewHtmlPath(file_path)) return;
      const normalized = normalizePath(file_path);
      if (knownPreviewFilesRef.current.has(normalized)) return;
      knownPreviewFilesRef.current.add(normalized);
      openPreviewHtml(file_path);
    },
    [openPreviewHtml]
  );

  const scanWorkspaceForNewPreviewHtml = useCallback(async () => {
    if (!workspace) return;

    for (const candidatePath of buildPreviewCandidatePaths(workspace)) {
      const normalized = normalizePath(candidatePath);
      if (knownPreviewFilesRef.current.has(normalized)) continue;

      const exists = await ipcBridge.fs.readFile
        .invoke({ path: candidatePath })
        .then((content) => content !== null && content !== undefined)
        .catch(() => false);

      if (!exists) continue;
      knownPreviewFilesRef.current.add(normalized);
      openPreviewHtml(candidatePath);
    }
  }, [openPreviewHtml, workspace]);

  useEffect(() => {
    knownPreviewFilesRef.current = new Set();
    clearPendingOpenTimers();

    if (!workspace) return;

    void (async () => {
      for (const candidatePath of buildPreviewCandidatePaths(workspace)) {
        const normalized = normalizePath(candidatePath);
        const exists = await ipcBridge.fs.readFile
          .invoke({ path: candidatePath })
          .then((content) => content !== null && content !== undefined)
          .catch(() => false);
        if (exists) knownPreviewFilesRef.current.add(normalized);
      }
    })();

    return () => {
      clearPendingOpenTimers();
      knownPreviewFilesRef.current.clear();
    };
  }, [clearPendingOpenTimers, conversation?.conversation_id, workspace]);

  useEffect(() => {
    if (!workspace || !normalizedWorkspace) return;

    const handler = () => {
      void scanWorkspaceForNewPreviewHtml();
    };

    const refreshUnsubscribes = WORKSPACE_REFRESH_EVENTS.map((event) => addEventListener(event, handler));

    const pollTimer = setInterval(() => {
      void scanWorkspaceForNewPreviewHtml();
    }, POLL_INTERVAL_MS);

    void ipcBridge.workspaceOfficeWatch.start.invoke({ workspace }).catch(() => {});

    const unsubscribeFileAdded = ipcBridge.workspaceOfficeWatch.fileAdded.on((event) => {
      try {
        if (normalizePath(event.workspace) !== normalizedWorkspace) return;
        considerPreviewFile(event.file_path);
      } catch (error) {
        console.error('[useAutoOpenPreviewHtml] failed to process fileAdded event', error, event);
      }
    });

    return () => {
      for (const unsubscribe of refreshUnsubscribes) {
        unsubscribe();
      }
      clearInterval(pollTimer);
      unsubscribeFileAdded();
      void ipcBridge.workspaceOfficeWatch.stop.invoke({ workspace }).catch(() => {});
    };
  }, [considerPreviewFile, normalizedWorkspace, scanWorkspaceForNewPreviewHtml, workspace]);
};
