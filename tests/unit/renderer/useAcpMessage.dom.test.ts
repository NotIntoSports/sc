/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAcpMessage } from '@/renderer/pages/conversation/platforms/acp/useAcpMessage';
import { getConversationOrNull } from '@/renderer/pages/conversation/utils/conversationCache';
import type { IResponseMessage } from '@/common/adapter/ipcBridge';

const {
  addOrUpdateMessageMock,
  responseStreamOnMock,
  responseStreamHandlerRef,
  turnCompletedOnMock,
  turnCompletedHandlerRef,
} = vi.hoisted(() => ({
  addOrUpdateMessageMock: vi.fn(),
  responseStreamOnMock: vi.fn(),
  responseStreamHandlerRef: {
    current: undefined as ((message: IResponseMessage) => void) | undefined,
  },
  turnCompletedOnMock: vi.fn(),
  turnCompletedHandlerRef: {
    current: undefined as ((event: import('@/common/adapter/ipcBridge').IConversationTurnCompletedEvent) => void) | undefined,
  },
}));

vi.mock('@/renderer/pages/conversation/Messages/hooks', () => ({
  useAddOrUpdateMessage: () => addOrUpdateMessageMock,
}));

vi.mock('@/renderer/pages/conversation/utils/conversationCache', () => ({
  getConversationOrNull: vi.fn(),
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    acpConversation: {
      responseStream: {
        on: responseStreamOnMock.mockImplementation((handler: (message: IResponseMessage) => void) => {
          responseStreamHandlerRef.current = handler;
          return vi.fn();
        }),
      },
    },
    conversation: {
      warmup: {
        invoke: vi.fn().mockResolvedValue(undefined),
      },
      getSlashCommands: {
        invoke: vi.fn().mockResolvedValue([]),
      },
      turnCompleted: {
        on: turnCompletedOnMock.mockImplementation(
          (handler: (event: import('@/common/adapter/ipcBridge').IConversationTurnCompletedEvent) => void) => {
            turnCompletedHandlerRef.current = handler;
            return vi.fn();
          }
        ),
      },
    },
  },
}));

describe('useAcpMessage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    responseStreamHandlerRef.current = undefined;
    turnCompletedHandlerRef.current = undefined;
  });

  it('completes hydration when the conversation lookup fails', async () => {
    vi.mocked(getConversationOrNull).mockRejectedValue(new TypeError('Failed to fetch'));

    const { result } = renderHook(() => useAcpMessage('conv-1'));

    await waitFor(() => {
      expect(result.current.hasHydratedRunningState).toBe(true);
    });

    expect(result.current.running).toBe(false);
    expect(result.current.aiProcessing).toBe(false);
  });

  it('emits a synthetic thinking done update on finish when the stream never sends one', async () => {
    vi.mocked(getConversationOrNull).mockResolvedValue(null);

    const now = Date.now();
    renderHook(() => useAcpMessage('conv-1'));

    expect(responseStreamHandlerRef.current).toBeTypeOf('function');

    responseStreamHandlerRef.current?.({
      type: 'request_trace',
      data: {
        timestamp: now - 4200,
        backend: 'claude',
        model_id: 'model-1',
      },
      msg_id: 'msg-1',
      conversation_id: 'conv-1',
    });

    responseStreamHandlerRef.current?.({
      type: 'thinking',
      data: {
        content: 'alpha',
        status: 'thinking',
      },
      msg_id: 'msg-1',
      conversation_id: 'conv-1',
    });

    responseStreamHandlerRef.current?.({
      type: 'finish',
      data: null,
      msg_id: 'msg-1',
      conversation_id: 'conv-1',
    });

    expect(addOrUpdateMessageMock).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'thinking',
        msg_id: 'msg-1',
        conversation_id: 'conv-1',
        content: expect.objectContaining({
          status: 'done',
          duration: expect.any(Number),
        }),
      })
    );
  });

  it('clears running state on turn.completed when finish stream event is missing', async () => {
    vi.mocked(getConversationOrNull).mockResolvedValue(null);

    const { result } = renderHook(() => useAcpMessage('conv-1'));

    await waitFor(() => {
      expect(result.current.hasHydratedRunningState).toBe(true);
    });

    responseStreamHandlerRef.current?.({
      type: 'start',
      data: null,
      msg_id: 'msg-1',
      conversation_id: 'conv-1',
    });

    responseStreamHandlerRef.current?.({
      type: 'text',
      data: 'done',
      msg_id: 'msg-2',
      conversation_id: 'conv-1',
    });

    await waitFor(() => {
      expect(result.current.running).toBe(true);
    });

    turnCompletedHandlerRef.current?.({
      session_id: 'conv-1',
      status: 'finished',
      state: 'ai_waiting_input',
      detail: '',
      can_send_message: true,
      runtime: {
        has_task: false,
        is_processing: false,
        pending_confirmations: 0,
        db_status: 'finished',
      },
      workspace: '',
      model: { platform: '', name: '', use_model: '' },
      last_message: { content: null, created_at: Date.now() },
    });

    await waitFor(() => {
      expect(result.current.running).toBe(false);
      expect(result.current.aiProcessing).toBe(false);
    });
  });

  it('clears processing on turn.completed when backend reports stale is_processing', async () => {
    vi.mocked(getConversationOrNull).mockResolvedValue(null);

    const { result } = renderHook(() => useAcpMessage('conv-1'));

    await waitFor(() => {
      expect(result.current.hasHydratedRunningState).toBe(true);
    });

    act(() => {
      result.current.setAiProcessing(true);
    });

    await waitFor(() => {
      expect(result.current.aiProcessing).toBe(true);
    });

    turnCompletedHandlerRef.current?.({
      session_id: 'conv-1',
      status: 'finished',
      state: 'ai_waiting_input',
      detail: '',
      can_send_message: true,
      runtime: {
        has_task: false,
        is_processing: true,
        pending_confirmations: 0,
        db_status: 'finished',
      },
      workspace: '',
      model: { platform: '', name: '', use_model: '' },
      last_message: { content: null, created_at: Date.now() },
    });

    await waitFor(() => {
      expect(result.current.running).toBe(false);
      expect(result.current.aiProcessing).toBe(false);
    });
  });

  it('finalizes after idle timeout when processing starts without stream events', async () => {
    vi.mocked(getConversationOrNull).mockResolvedValue(null);

    const { result } = renderHook(() => useAcpMessage('conv-1'));

    await waitFor(() => {
      expect(result.current.hasHydratedRunningState).toBe(true);
    });

    vi.useFakeTimers();
    try {
      act(() => {
        result.current.setAiProcessing(true);
      });
      expect(result.current.aiProcessing).toBe(true);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(15_000);
      });

      expect(result.current.aiProcessing).toBe(false);
      expect(result.current.running).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('completes thinking as soon as the first non-thinking message arrives', async () => {
    vi.mocked(getConversationOrNull).mockResolvedValue(null);

    renderHook(() => useAcpMessage('conv-1'));

    responseStreamHandlerRef.current?.({
      type: 'thinking',
      data: {
        content: 'alpha',
        status: 'thinking',
      },
      msg_id: 'msg-1',
      conversation_id: 'conv-1',
      created_at: 1_000,
    });

    responseStreamHandlerRef.current?.({
      type: 'text',
      data: 'beta',
      msg_id: 'msg-1',
      conversation_id: 'conv-1',
      created_at: 4_200,
    });

    expect(addOrUpdateMessageMock).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        type: 'thinking',
        msg_id: 'msg-1',
        content: expect.objectContaining({
          status: 'thinking',
        }),
      })
    );
    expect(addOrUpdateMessageMock).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        type: 'thinking',
        msg_id: 'msg-1',
        content: expect.objectContaining({
          status: 'done',
          duration: 3200,
        }),
      })
    );
    expect(addOrUpdateMessageMock).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({
        type: 'text',
        msg_id: 'msg-1',
      })
    );
  });
});
