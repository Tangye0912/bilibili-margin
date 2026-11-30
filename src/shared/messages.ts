/**
 * 页面 → 后台 service worker 的运行时消息（唯一权威）。
 *
 * 新增一种消息：在各领域的 shared/* 里加类型，并入 MarginMessage 联合，再把 margin 字面量登记进 MESSAGE_KINDS。
 * 并入了联合但忘了登记会在编译期报错（EveryKindListed）；sw.ts 的处理函数只认 MESSAGE_KINDS。
 */
import type { FpMessage } from './activity';
import type { AppMessage } from './app-feed';
import type { SponsorMessage } from './sponsor';
import type { HistoryMessage } from './privacy';
import type { WeatherLocationMessage } from './weather-location';

export const MESSAGE_KINDS = [
  'app', 'fp', 'sponsor', 'privacy', 'weather-location',
  'claim-update-reminder', 'open-video-tab', 'open-release-check', 'open-release-page',
] as const;
export type MessageKind = typeof MESSAGE_KINDS[number];

export type OpenVideoTabMessage = { margin: 'open-video-tab'; bvid: string };
export type ClaimUpdateReminderMessage = { margin: 'claim-update-reminder' };
export type OpenReleaseCheckMessage = { margin: 'open-release-check' };
export type OpenReleasePageMessage = { margin: 'open-release-page'; url?: unknown };

export type MarginMessage =
  | FpMessage | AppMessage | SponsorMessage | HistoryMessage | WeatherLocationMessage
  | OpenVideoTabMessage | ClaimUpdateReminderMessage | OpenReleaseCheckMessage | OpenReleasePageMessage;

/** 编译期断言：联合里每种消息的 margin 都登记在 MESSAGE_KINDS 里 */
type EveryKindListed = Exclude<MarginMessage['margin'], MessageKind> extends never ? true : never;
const _everyKindListed: EveryKindListed = true;
void _everyKindListed;

/** 后台回复的统一形状；claim-update-reminder 历史上回裸状态对象，见 sw.ts */
export interface OkReply<T = unknown> { ok: true; data?: T; [k: string]: unknown }
export interface FailReply { ok: false; error?: string }
export type Reply<T = unknown> = OkReply<T> | FailReply;
/** 调用方不关心具体形状时的默认回复类型：能读 ok，其余字段当 unknown */
export interface LooseReply { ok?: boolean; [key: string]: unknown }

export const isMessageKind = (kind: unknown): kind is MessageKind =>
  typeof kind === 'string' && (MESSAGE_KINDS as readonly string[]).includes(kind);

/**
 * 发消息给后台并等回复。超过 timeoutMs 没有回复就 reject：扩展刚更新时旧页面里的 chrome.runtime 会失效，
 * sendMessage 可能永远不回调；心跳这类本来就不等回复的调用不要用它。
 */
export async function sendToBackground<T = LooseReply>(m: MarginMessage, timeoutMs = 8_000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      chrome.runtime.sendMessage(m),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('后台响应超时')), timeoutMs); }),
    ]) as T;
  } finally { if (timer !== undefined) clearTimeout(timer); }
}
