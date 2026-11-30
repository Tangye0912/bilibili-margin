import { h, icon, ICONS } from '../dom';
import { containModalFocus } from './modal-focus';

export interface Sheet {
  el: HTMLElement;
  body: HTMLElement;
  open(): void;
  close(): void;
  isOpen(): boolean;
}

/** 模态层打开 / 关闭时在层上派发（冒泡）的事件名 */
export const SHEET_EVENT = 'margin:sheet';
/** 这个容器里有没有打开着的模态层（app / shell / watch 据此切换 .sheeted：大面板用实底、背景保持动态） */
export const sheetOpen = (app: HTMLElement): boolean => !!app.querySelector('.sheet-layer[data-open="true"]');

/** 模态层的关闭按钮：图标 + 无障碍名 */
export function closeButton(): HTMLButtonElement {
  return h('button', { type: 'button', class: 'sheet-x', title: '关闭', 'aria-label': '关闭' }, icon(ICONS.close));
}

export interface SheetLayer {
  /** .sheet-layer：关着时整层 inert */
  el: HTMLElement;
  open(): void;
  close(): void;
  isOpen(): boolean;
}

/**
 * 模态层骨架：遮罩 + 面板，关着时 inert（不进 Tab 顺序、读屏跳过），打开时把焦点困在面板里，
 * Escape / 点遮罩 / 点关闭按钮都会关闭。内容（头部、正文、搜索、标签页）由调用方拼好传进来。
 */
export function createSheetLayer(opts: {
  title: string;
  layerClass?: string;
  panelClass?: string;
  panelStyle?: string;
  /** 面板头部；需要放关闭按钮时用函数形式拿 createSheetLayer 建好的那个 */
  head: Node | ((closeBtn: HTMLButtonElement) => Node);
  body: HTMLElement;
  /** 打开后、触发 margin:sheet 事件之前：调用方的内部复位（搜索框、滚动位置…） */
  afterOpen?: () => void;
  /** 关闭时、释放焦点之前：调用方的内部清理 */
  beforeClose?: () => void;
  onOpen?: () => void;
  onClose?: () => void;
}): SheetLayer {
  const closeBtn = closeButton();
  const head = typeof opts.head === 'function' ? opts.head(closeBtn) : opts.head;
  const panel = h('aside', {
    class: ['sheet', opts.panelClass].filter(Boolean).join(' '), role: 'dialog', 'aria-modal': 'true', 'aria-label': opts.title, tabindex: -1, style: opts.panelStyle,
  }, head, opts.body);
  const scrim = h('div', { class: 'scrim' });
  const el = h('div', { class: ['sheet-layer', opts.layerClass].filter(Boolean).join(' '), 'data-open': 'false' }, scrim, panel);
  el.inert = true;
  let releaseFocus: (() => void) | null = null;

  const api: SheetLayer = {
    el,
    open() {
      if (api.isOpen()) return;
      el.dataset.open = 'true';
      el.inert = false;
      releaseFocus = containModalFocus(el, panel, () => api.close());
      opts.afterOpen?.();
      opts.onOpen?.();
      el.dispatchEvent(new CustomEvent(SHEET_EVENT, { bubbles: true }));
    },
    close() {
      if (!api.isOpen()) return;
      opts.beforeClose?.();
      el.dataset.open = 'false';
      el.inert = true;
      el.dispatchEvent(new CustomEvent(SHEET_EVENT, { bubbles: true }));
      releaseFocus?.(); releaseFocus = null;
      opts.onClose?.();
    },
    isOpen: () => el.dataset.open === 'true',
  };
  scrim.addEventListener('click', api.close);
  closeBtn.addEventListener('click', api.close);
  return api;
}

/** 从右侧滑入的玻璃抽屉（参考 21st「Sheet」的交互，原生写法） */
export function createSheet(opts: { title: string; eyebrow: string; width?: number; onOpen?: () => void; onClose?: () => void }): Sheet {
  const body = h('div', { class: 'sheet-body' });
  const layer = createSheetLayer({
    title: opts.title,
    panelStyle: `--w:${opts.width ?? 420}px`,
    head: (closeBtn) => h('header', { class: 'sheet-head' }, h('div', {}, h('div', { class: 'eyebrow' }, h('span', { class: 'en' }, opts.eyebrow)), h('h2', {}, opts.title)), closeBtn),
    body,
    onOpen: opts.onOpen,
    onClose: opts.onClose,
  });
  return { el: layer.el, body, open: layer.open, close: layer.close, isOpen: layer.isOpen };
}
