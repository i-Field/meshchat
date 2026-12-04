type ImpactStyle = 'light' | 'medium' | 'heavy' | 'rigid' | 'soft';
type NotificationType = 'error' | 'success' | 'warning';

interface TgHapticFeedback {
  impactOccurred?: (style: ImpactStyle) => void;
  notificationOccurred?: (type: NotificationType) => void;
  selectionChanged?: () => void;
}

function getTgHaptics(): TgHapticFeedback | null {
  if (typeof window === 'undefined') return null;
  return (
    (window as unknown as { Telegram?: { WebApp?: { HapticFeedback?: TgHapticFeedback } } })
      .Telegram?.WebApp?.HapticFeedback ?? null
  );
}

function vibrate(pattern: number | number[]): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // ignore browser restrictions
  }
}

let lastHapticAt = 0;
let lastSemanticAt = 0;

function canTrigger(isSemantic: boolean): boolean {
  const now = Date.now();
  if (!isSemantic && now - lastSemanticAt < 80) return false;
  if (now - lastHapticAt < 24) return false;
  lastHapticAt = now;
  if (isSemantic) lastSemanticAt = now;
  return true;
}

export function hapticTap(): void {
  if (!canTrigger(false)) return;
  const tg = getTgHaptics();
  if (tg?.impactOccurred) {
    tg.impactOccurred('light');
    return;
  }
  vibrate(8);
}

export function hapticSelect(): void {
  if (!canTrigger(true)) return;
  const tg = getTgHaptics();
  if (tg?.selectionChanged) {
    tg.selectionChanged();
    return;
  }
  if (tg?.impactOccurred) {
    tg.impactOccurred('light');
    return;
  }
  vibrate(6);
}

export function hapticMedium(): void {
  if (!canTrigger(true)) return;
  const tg = getTgHaptics();
  if (tg?.impactOccurred) {
    tg.impactOccurred('medium');
    return;
  }
  vibrate(14);
}

export function hapticHeavy(): void {
  if (!canTrigger(true)) return;
  const tg = getTgHaptics();
  if (tg?.impactOccurred) {
    tg.impactOccurred('heavy');
    return;
  }
  vibrate(24);
}

export function hapticSuccess(): void {
  if (!canTrigger(true)) return;
  const tg = getTgHaptics();
  if (tg?.notificationOccurred) {
    tg.notificationOccurred('success');
    return;
  }
  vibrate([12, 28, 18]);
}

export function hapticWarning(): void {
  if (!canTrigger(true)) return;
  const tg = getTgHaptics();
  if (tg?.notificationOccurred) {
    tg.notificationOccurred('warning');
    return;
  }
  vibrate([28, 36, 28]);
}

export function hapticError(): void {
  if (!canTrigger(true)) return;
  const tg = getTgHaptics();
  if (tg?.notificationOccurred) {
    tg.notificationOccurred('error');
    return;
  }
  vibrate([36, 28, 36, 28, 52]);
}

export function installGlobalButtonHaptics(): () => void {
  if (typeof document === 'undefined') return () => {};

  const onClickCapture = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    const interactive = target.closest(
      'button, [role="button"], select, a[href]'
    ) as HTMLElement | null;
    if (!interactive) return;
    if (interactive.getAttribute('data-haptic') === 'off') return;
    if ((interactive as HTMLButtonElement).disabled) return;
    if (interactive.getAttribute('aria-disabled') === 'true') return;
    hapticTap();
  };

  document.addEventListener('click', onClickCapture, { capture: true, passive: true });
  return () => {
    document.removeEventListener('click', onClickCapture, { capture: true });
  };
}
