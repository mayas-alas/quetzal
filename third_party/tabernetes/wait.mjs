// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Farid Zakaria
// Copyright (C) 2026 GNX contributors
// Port of the bounded waitRunning loop from tabernetes:
// https://github.com/fzakaria/tabernetes/blob/778a61139e0da9aea42e2c20199d6dd487391bd9/internal/agent/pods.go#L481-L507
import { setTimeout as delay } from "node:timers/promises";

export async function waitUntil(check, { timeout, interval, signal }) {
  const deadline = AbortSignal.timeout(timeout);
  const waiting = signal ? AbortSignal.any([signal, deadline]) : deadline;
  while (!waiting.aborted) {
    const ready = await check(waiting);
    if (ready && !waiting.aborted) return ready;
    try {
      await delay(interval, undefined, { signal: waiting });
    } catch (error) {
      if (!waiting.aborted) throw error;
    }
  }
  if (signal?.aborted) throw signal.reason;
  return null;
}
