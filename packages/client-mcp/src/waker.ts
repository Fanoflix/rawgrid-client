export interface Waiter {
  wake: (prompt: string) => void;
  dismiss: () => void;
}

export interface Attention {
  seq: number;
  prompt: string;
}

export interface WakerOptions {
  delayMs: number;
  onChange: () => void;
}

export function createWaker({ delayMs, onChange }: WakerOptions) {
  let waiter: Waiter | null = null;
  let attention: Attention | null = null;
  let lastWokenSeq = Number.NEGATIVE_INFINITY;
  let hasEverWaited = false;
  let armedAt: string | null = null;
  let timer: NodeJS.Timeout | null = null;

  function isDue() {
    return waiter !== null && attention !== null && attention.seq > lastWokenSeq;
  }

  function wakeIfDue() {
    timer = null;
    if (!isDue() || !waiter || !attention) return;
    const woken = waiter;
    const { seq, prompt } = attention;
    waiter = null;
    lastWokenSeq = seq;
    woken.wake(prompt);
    onChange();
  }

  function schedule() {
    if (timer) clearTimeout(timer);
    timer = isDue() ? setTimeout(wakeIfDue, delayMs) : null;
  }

  return {
    canWake: () => hasEverWaited,
    waitingSince: () => (waiter ? armedAt : null),
    arm(armed: Waiter) {
      waiter?.dismiss();
      waiter = armed;
      hasEverWaited = true;
      armedAt = new Date().toISOString();
      onChange();
      schedule();
    },
    drop(dropped: Waiter) {
      if (waiter !== dropped) return;
      waiter = null;
      onChange();
      schedule();
    },
    setAttention(wanted: Attention | null) {
      attention = wanted;
      schedule();
    },
    startTab() {
      attention = null;
      lastWokenSeq = Number.NEGATIVE_INFINITY;
      schedule();
    },
    close() {
      if (timer) clearTimeout(timer);
      waiter?.dismiss();
      waiter = null;
    },
  };
}
