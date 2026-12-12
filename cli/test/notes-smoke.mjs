// SPDX-License-Identifier: LicenseRef-GNX-No-Public-License
// Copyright (C) 2026 GNX contributors
// Run from a directory with the GNX SDK installed. Pass the Debian EROFS path.
// Downloads Debian packages and Memos into a disposable guest disk.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import {
  bundledBoot, bundledKernelUrl, createImageFromKwsparse, createKernel, directBackend, loadKernelModule,
} from "@mayas-alas/gnx-kernel";

assert.ok(process.argv[2], "Usage: node notes-smoke.mjs /path/to/debian.erofs");
const distro = resolve(process.argv[2]);
const image = "docker.io/neosmemo/memos@sha256:6edbfe9cdaf8c9e5cfc5f090c6c8b971443867ee429b8fd066adfe353932c9ba";
const origin = "http://127.0.0.1:5230";
const account = { username: "gnxprobe", password: randomBytes(24).toString("base64url") };
const work = await mkdtemp(join(tmpdir(), "gnx-notes-"));
const disk = join(work, "debian-data.img");
let vm;

async function boot() {
  vm = await createKernel({
    cpus: 2, memoryMiB: 1024, distro, net: directBackend(), disks: [{ kind: "file", path: disk }],
  });
}

async function guest(command, timeout = 45_000) {
  const result = await vm.exec("/bin/sh", ["-ec", command], { user: "root", timeout });
  assert.equal(result.exitCode, 0, `${result.stdout}\n${result.stderr}`);
  return result.stdout.trim();
}

async function poweroff(systemd) {
  const deadline = setTimeout(() => vm.stop({ reason: "guest poweroff timed out" }), 45_000);
  try {
    if (systemd) {
      await guest("systemctl stop gnx-memos.service; sync");
      await guest("systemctl --no-block poweroff").catch(() => {});
    } else {
      vm.write("\npoweroff\n");
    }
    const exit = await vm.exited;
    assert.equal(exit.code, 0, exit.reason);
  } finally {
    clearTimeout(deadline);
  }
}

async function startMemos(mode) {
  const volume = mode === "saved"
    ? "Volume=/var/opt/gnx-memos:/var/opt/memos"
    : "Tmpfs=/var/opt/memos:rw,mode=0777";
  await guest(`
    if systemctl is-active --quiet gnx-memos.service; then systemctl stop gnx-memos.service; fi
    mkdir -p /etc/containers/systemd /data/gnx-podman /var/opt/gnx-memos
    cat >/etc/containers/storage.conf <<'EOF'
[storage]
driver = "overlay"
graphroot = "/data/gnx-podman"
runroot = "/run/containers/storage"
EOF
    cat >/etc/containers/systemd/gnx-memos.container <<'EOF'
[Container]
Image=${image}
ContainerName=gnx-memos
Network=host
${volume}

[Service]
TimeoutStartSec=240
EOF
    systemctl daemon-reload
    systemctl start gnx-memos.service || {
      journalctl -u gnx-memos.service --no-pager -n 40 >&2
      exit 1
    }
  `, 260_000);
  let failure;
  for (let attempt = 0; attempt < 30; attempt++) {
    try {
      const response = await vm.fetch(origin, { signal: AbortSignal.timeout(2_000) });
      await response.text();
      assert.ok(response.ok, `HTTP ${response.status}`);
      return;
    } catch (error) {
      failure = error;
      await delay(1_000);
    }
  }
  console.error(await guest("journalctl -u gnx-memos.service --no-pager -n 40"));
  throw failure;
}

// A loopback relay for the acceptance test. Authentication and note I/O
// travel through Node and vsock; the test exposes nothing outside localhost.
async function withMemos(action) {
  const server = createServer(async (req, res) => {
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const response = await vm.fetch(`${origin}${req.url}`, {
        method: req.method, headers: req.headers,
        body: chunks.length ? Buffer.concat(chunks) : undefined,
        signal: AbortSignal.timeout(10_000),
      });
      const body = Buffer.from(await response.arrayBuffer());
      const cookies = response.headers.getSetCookie();
      if (cookies.length) res.setHeader("set-cookie", cookies);
      for (const name of ["content-type", "content-encoding"]) {
        const value = response.headers.get(name);
        if (value) res.setHeader(name, value);
      }
      res.statusCode = response.status;
      res.end(body);
    } catch {
      res.writeHead(502).end();
    }
  });
  await new Promise((listen, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", listen);
  });
  try {
    const url = `http://127.0.0.1:${server.address().port}`;
    const api = async (path, body, token) => {
      const signIn = path.endsWith("/SignIn");
      const response = await fetch(`${url}${path}`, {
        method: body ? "POST" : "GET",
        headers: {
          ...(body && { "content-type": "application/json" }),
          ...(signIn && { "connect-protocol-version": "1" }),
          ...(token && { authorization: `Bearer ${token}` }),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(15_000),
      });
      assert.ok(response.ok, `${path}: HTTP ${response.status}`);
      if (signIn) assert.ok(response.headers.getSetCookie().length, "Memos did not set a login cookie");
      return response.json();
    };
    const login = async (create) => {
      if (create) await api("/api/users", account);
      const { accessToken } = await api("/memos.api.AuthService/SignIn", { passwordCredentials: account });
      assert.ok(accessToken, "Memos did not return a login token");
      return accessToken;
    };
    await action(api, login);
  } finally {
    await new Promise((closed) => server.close(closed));
  }
}

async function createNote(mode) {
  let memo;
  await withMemos(async (api, login) => {
    const token = await login(true);
    const content = `GNX ${mode} ${randomBytes(6).toString("hex")}`;
    memo = await api("/api/memos", { content, visibility: "PRIVATE" }, token);
    const list = await api("/api/memos", undefined, token);
    assert.ok(list.memos.some((item) => item.name === memo.name && item.content === content));
  });
  return memo;
}

try {
  const bundle = await loadKernelModule(bundledKernelUrl);
  const template = bundledBoot(bundle).datadisk;
  assert.ok(template, "The bundle has no data disk template");
  await createImageFromKwsparse(disk, template);
  await boot();
  console.log(`GNX Notes: Node ${process.version}, Debian ${distro}, Memos ${image}`);
  await guest(`
    /usr/lib/kw/net wait
    export DEBIAN_FRONTEND=noninteractive
    apt-get -o Acquire::Retries=1 -o Acquire::http::Timeout=20 update >/tmp/gnx-apt.log 2>&1 || {
      tail -n 30 /tmp/gnx-apt.log >&2; exit 1;
    }
    apt-get install -y --no-install-recommends systemd podman dbus fuse-overlayfs >>/tmp/gnx-apt.log 2>&1 || {
      tail -n 40 /tmp/gnx-apt.log >&2; exit 1;
    }
    mkdir -p /etc/systemd/system/multi-user.target.wants
    cat >/etc/systemd/system/gnx-kwtty.service <<'EOF'
[Unit]
Description=GNX guest control channel

[Service]
ExecStartPre=/usr/lib/kw/net
ExecStart=/usr/bin/kwbox tty serve
Restart=on-failure
EOF
    ln -sf ../gnx-kwtty.service /etc/systemd/system/multi-user.target.wants/gnx-kwtty.service
    ln -sf /dev/null /etc/systemd/system/serial-getty@hvc0.service
    cat >/usr/local/sbin/kw-init.next <<'EOF'
#!/bin/sh
/usr/lib/kw/rc
exec /usr/lib/systemd/systemd --unit=multi-user.target
EOF
    chmod 755 /usr/local/sbin/kw-init.next
    mv -f /usr/local/sbin/kw-init.next /usr/local/sbin/kw-init
    sync
  `, 240_000);
  await poweroff(false);
  await boot();
  const controllers = await guest(`
    test "$(cat /proc/1/comm)" = systemd
    test "$(nproc)" = 2
    test "$(cat /sys/block/wda/ro)" = 1
    for attempt in $(seq 1 30); do
      systemctl is-active --quiet multi-user.target && break
      sleep 1
    done
    systemctl is-active --quiet multi-user.target || { systemctl list-jobs --no-pager; exit 1; }
    test -x /usr/lib/systemd/system-generators/podman-system-generator
    cat /sys/fs/cgroup/cgroup.controllers
  `);
  for (const controller of ["cpuset", "cpu", "memory", "pids"]) assert.ok(controllers.split(/\s+/).includes(controller));
  console.log(`systemd PID 1, read-only Debian image, two CPUs, cgroup v2: ${controllers}`);
  console.log(await guest("dpkg-query -W systemd podman"));
  await startMemos("saved");
  console.log(await guest("podman info --format '{{.Store.GraphDriverName}} {{.Store.GraphRoot}}'"));
  const saved = await createNote("saved");
  await poweroff(true);
  await boot();
  await startMemos("saved");
  await withMemos(async (api, login) => {
    const memo = await api(`/api/${saved.name}`, undefined, await login(false));
    assert.equal(memo.content, saved.content);
  });
  console.log("Memos: saved note recovered in a new VM");
  await startMemos("ephemeral");
  await createNote("ephemeral");
  await poweroff(true);
  await boot();
  await startMemos("ephemeral");
  await withMemos(async (api, login) => {
    const list = await api("/api/memos", undefined, await login(true));
    assert.equal(list.memos?.length ?? 0, 0);
  });
  await poweroff(true);
  console.log("Memos: the new ephemeral session starts empty");
} finally {
  if (vm) {
    vm.stop();
    await vm.exited;
  }
  await rm(work, { recursive: true, force: true, maxRetries: 3 });
}
