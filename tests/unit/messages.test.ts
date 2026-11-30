import { afterEach, describe, expect, it, vi } from 'vitest';
import { isMessageKind, MESSAGE_KINDS, sendToBackground } from '../../src/shared/messages';

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('messages：后台只认登记过的消息种类', () => {
  it('MESSAGE_KINDS 与 isMessageKind', () => {
    expect(new Set(MESSAGE_KINDS).size).toBe(MESSAGE_KINDS.length);
    for (const k of MESSAGE_KINDS) expect(isMessageKind(k)).toBe(true);
    expect(isMessageKind('nope')).toBe(false);
    expect(isMessageKind(undefined)).toBe(false);
    expect(isMessageKind(42)).toBe(false);
  });
});

describe('messages：sendToBackground', () => {
  it('原样发出消息并返回回复', async () => {
    const sendMessage = vi.fn(async () => ({ ok: true, segments: [] }));
    vi.stubGlobal('chrome', { runtime: { sendMessage } });
    const reply = await sendToBackground<{ ok: boolean; segments: number[] }>({ margin: 'sponsor', bvid: 'BV1xx411c7mD' });
    expect(sendMessage).toHaveBeenCalledWith({ margin: 'sponsor', bvid: 'BV1xx411c7mD' });
    expect(reply).toEqual({ ok: true, segments: [] });
  });

  it('后台不回调时按超时 reject，而不是永远挂着', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('chrome', { runtime: { sendMessage: vi.fn(() => new Promise(() => {})) } });
    const pending = sendToBackground({ margin: 'claim-update-reminder' }, 5_000);
    const assertion = expect(pending).rejects.toThrow('后台响应超时');
    await vi.advanceTimersByTimeAsync(5_000);
    await assertion;
  });
});
