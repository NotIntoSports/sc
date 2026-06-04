import { describe, expect, it } from 'vitest';
import {
  buildPreviewCandidatePaths,
  isAutoOpenPreviewHtmlPath,
  joinWorkspacePath,
} from '@/renderer/hooks/file/useAutoOpenPreviewHtml';

describe('isAutoOpenPreviewHtmlPath', () => {
  it('matches preview.html at any depth', () => {
    expect(isAutoOpenPreviewHtmlPath('courtyard-demo/preview.html')).toBe(true);
    expect(isAutoOpenPreviewHtmlPath('C:\\workspace\\courtyard-demo\\preview.html')).toBe(true);
  });

  it('ignores other html files', () => {
    expect(isAutoOpenPreviewHtmlPath('index.html')).toBe(false);
    expect(isAutoOpenPreviewHtmlPath('preview.htm')).toBe(false);
  });
});

describe('joinWorkspacePath', () => {
  it('builds candidate preview paths under workspace', () => {
    const ws = 'C:/tmp/hermes-temp-abc';
    expect(buildPreviewCandidatePaths(ws)).toEqual([
      'C:/tmp/hermes-temp-abc/courtyard-demo/preview.html',
      'C:/tmp/hermes-temp-abc/preview.html',
    ]);
    expect(joinWorkspacePath(ws, 'courtyard-demo/preview.html')).toBe(
      'C:/tmp/hermes-temp-abc/courtyard-demo/preview.html'
    );
  });
});
