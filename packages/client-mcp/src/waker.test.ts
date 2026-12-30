import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createWaker, type Waiter } from "./waker.js";

const DELAY_MS = 1500;

function fakeWaiter() {
  return { wake: vi.fn<Waiter["wake"]>(), dismiss: vi.fn<Waiter["dismiss"]>() };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("createWaker", () => {
  it("wakes a waiting chat once when a comment needs an answer", () => {
    const waker = createWaker({ delayMs: DELAY_MS, onChange: () => undefined });
    const waiter = fakeWaiter();
    waker.arm(waiter);
    waker.setAttention({ seq: 5, prompt: "answer t1" });
    expect(waiter.wake).not.toHaveBeenCalled();
    vi.advanceTimersByTime(DELAY_MS);
    expect(waiter.wake).toHaveBeenCalledExactlyOnceWith("answer t1");
    expect(waker.waitingSince()).toBeNull();
    expect(waker.canWake()).toBe(true);
  });

  it("stays quiet when the agent read the comment by itself in time", () => {
    const waker = createWaker({ delayMs: DELAY_MS, onChange: () => undefined });
    const waiter = fakeWaiter();
    waker.arm(waiter);
    waker.setAttention({ seq: 5, prompt: "answer t1" });
    vi.advanceTimersByTime(DELAY_MS - 1);
    waker.setAttention(null);
    vi.advanceTimersByTime(DELAY_MS);
    expect(waiter.wake).not.toHaveBeenCalled();
  });

  it("wakes as soon as a busy chat finishes its turn", () => {
    const waker = createWaker({ delayMs: DELAY_MS, onChange: () => undefined });
    waker.setAttention({ seq: 5, prompt: "answer t1" });
    vi.advanceTimersByTime(DELAY_MS * 10);
    const waiter = fakeWaiter();
    waker.arm(waiter);
    vi.advanceTimersByTime(DELAY_MS);
    expect(waiter.wake).toHaveBeenCalledOnce();
  });

  it("never wakes twice for the same comment, so an agent that ignores it can't loop", () => {
    const waker = createWaker({ delayMs: DELAY_MS, onChange: () => undefined });
    waker.setAttention({ seq: 5, prompt: "answer t1" });
    waker.arm(fakeWaiter());
    vi.advanceTimersByTime(DELAY_MS);
    const second = fakeWaiter();
    waker.arm(second);
    vi.advanceTimersByTime(DELAY_MS * 10);
    expect(second.wake).not.toHaveBeenCalled();
    waker.setAttention({ seq: 6, prompt: "answer t2" });
    vi.advanceTimersByTime(DELAY_MS);
    expect(second.wake).toHaveBeenCalledExactlyOnceWith("answer t2");
  });

  it("starts counting again for a newly connected tab", () => {
    const waker = createWaker({ delayMs: DELAY_MS, onChange: () => undefined });
    waker.arm(fakeWaiter());
    waker.setAttention({ seq: 900, prompt: "first tab" });
    vi.advanceTimersByTime(DELAY_MS);
    const waiter = fakeWaiter();
    waker.arm(waiter);
    waker.startTab();
    waker.setAttention({ seq: 10, prompt: "older tab" });
    vi.advanceTimersByTime(DELAY_MS);
    expect(waiter.wake).toHaveBeenCalledExactlyOnceWith("older tab");
  });

  it("keeps only the newest waiter", () => {
    const waker = createWaker({ delayMs: DELAY_MS, onChange: () => undefined });
    const first = fakeWaiter();
    const second = fakeWaiter();
    waker.arm(first);
    waker.arm(second);
    expect(first.dismiss).toHaveBeenCalledOnce();
    waker.drop(first);
    expect(waker.waitingSince()).not.toBeNull();
    waker.close();
    expect(second.dismiss).toHaveBeenCalledOnce();
  });
});
