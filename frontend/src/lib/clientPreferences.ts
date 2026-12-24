/**
 * Tùy chọn giao diện & chia sẻ lưu cục bộ trên trình duyệt (localStorage).
 */

const CURSOR_EFFECT_KEY = 'docunest_cursor_effect';
export const CURSOR_EFFECT_EVENT = 'docunest:cursor-effect-change';

const DEFAULT_SHARE_PERMISSION_KEY = 'docunest_default_share_permission';

export function getCursorEffectEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(CURSOR_EFFECT_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setCursorEffectEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CURSOR_EFFECT_KEY, enabled ? 'on' : 'off');
  } catch {
    // Bỏ qua nếu localStorage bị khóa
  }
  window.dispatchEvent(new CustomEvent(CURSOR_EFFECT_EVENT, { detail: enabled }));
}

export function getDefaultSharePermission(): 'viewer' | 'learner' {
  if (typeof window === 'undefined') return 'learner';
  try {
    const val = window.localStorage.getItem(DEFAULT_SHARE_PERMISSION_KEY);
    return val === 'viewer' ? 'viewer' : 'learner';
  } catch {
    return 'learner';
  }
}

export function setDefaultSharePermission(perm: 'viewer' | 'learner'): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEFAULT_SHARE_PERMISSION_KEY, perm);
  } catch {
    // Bỏ qua nếu localStorage bị khóa
  }
}
