// SPDX-License-Identifier: LicenseRef-GNX-No-Public-License
// Copyright (C) 2026 GNX contributors
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { createGnx } from "@mayas-alas/gnx/runtime";
import { createAvailabilityGraph } from "@mayas-alas/gnx/graph";

const runtime = createGnx({ distroDir: process.env.GNX_DISTRO_DIR });
const session = await runtime.start("debian");
const graph = createAvailabilityGraph(runtime);
const input = { profile: "debian", session: session.id };
try {
  const { output } = await graph.invoke(input);
  assert.equal(output.availability, "ready");
  assert.equal(output.url, session.url);
  const response = await fetch(output.url);
  assert.ok(response.ok);
  assert.match(await response.text(), /gnx-debian-ready/);
  const machine = await session.vm.exec("/bin/uname", ["-m"]);
  assert.equal(machine.exitCode, 0);
  assert.equal(machine.stdout.trim(), "aarch64");
  console.log(`GNX Debian: ${machine.stdout.trim()}, link verified through LangGraph`);
} finally {
  await session.stop();
}
assert.equal((await graph.invoke(input)).output.availability, "unknown-session");
await assert.rejects(fetch(session.url));

// Use the installed CLI and prove the new shell can see the service that
// the host's verified link resolves to.
const cli = fileURLToPath(new URL("gnx.js", import.meta.resolve("@mayas-alas/gnx")));
const child = spawn(process.execPath, [cli, "start", "debian", "--shell"], { timeout: 60_000 });
const closed = once(child, "close");
child.stdin.on("error", () => {});
child.stderr.pipe(process.stderr, { end: false });
const lines = createInterface({ input: child.stdout });
const stream = lines[Symbol.asyncIterator]();
async function waitFor(pattern) {
  for (let line = await stream.next(); !line.done; line = await stream.next()) {
    const match = line.value.match(pattern);
    if (match) return match;
  }
  assert.fail(`GNX --shell closed before ${pattern}`);
}
try {
  const [, url] = await waitFor(/(http:\/\/127\.0\.0\.1:\d+\/)/);
  assert.match(await (await fetch(url)).text(), /gnx-debian-ready/);
  child.stdin.write("test -t 0 && curl -fsS http://127.0.0.1:8080/ | grep -q gnx-debian-ready && printf '%s%s\\n' gnx-shell- verified\n");
  await waitFor(/^gnx-shell-verified$/);
  child.stdin.end("exit 7\n");
  assert.deepEqual(await closed, [7, null]);
  await assert.rejects(fetch(url));
  console.log("GNX --shell: PTY and HTTP service shared the VM; exit closed the link");
} finally {
  lines.close();
  child.kill();
  await closed;
}
