// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 GNX contributors
import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { isIPv4 } from "node:net";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { waitUntil } from "../third_party/tabernetes/wait.mjs";

const run = promisify(execFile);
const composeFile = fileURLToPath(new URL("../lab/compose.yaml", import.meta.url));
const seed = "pve-a";
const peer = "pve-b";
const nodes = [seed, peer];
const cluster = "gnx-lab";

async function compose(args, { input, timeout = 30_000, signal } = {}) {
  const cmd = run("docker", ["compose", "-f", composeFile, ...args], {
    encoding: "utf8",
    timeout,
    signal,
  });
  cmd.child.stdin.on("error", () => {});
  cmd.child.stdin.end(input);
  try {
    return (await cmd).stdout.trim();
  } catch (error) {
    const detail = [error.stdout, error.stderr].filter(Boolean).join("\n").trim();
    throw new Error(`docker compose ${args.slice(0, 3).join(" ")}: ${detail || error.message}`, { cause: error });
  }
}

const exec = (node, args, options) => compose(["exec", "-T", node, ...args], options);
const enabled = value => value === true || value === 1;

export function clusterView(rows) {
  if (!Array.isArray(rows)) throw new Error("Respuesta inesperada de pvesh /cluster/status.");
  return {
    cluster: rows.find(row => row.type === "cluster") ?? null,
    members: rows.filter(row => row.type === "node"),
  };
}

export function clusterIsReady(view) {
  return view.cluster?.name === cluster && enabled(view.cluster.quorate)
    && view.members.length === nodes.length
    && nodes.every(name => view.members.some(node => node.name === name && enabled(node.online)));
}

async function statusOf(node, signal) {
  const json = await exec(node, ["pvesh", "get", "/cluster/status", "--output-format", "json"], { signal });
  return clusterView(JSON.parse(json));
}

async function waitFor(step, check, timeout) {
  let lastError;
  const result = await waitUntil(async signal => {
    try {
      return await check(signal);
    } catch (error) {
      lastError = error;
      return false;
    }
  }, { timeout, interval: 2_000 });
  if (!result) throw new Error(`${step}: tiempo agotado.${lastError ? ` ${lastError.message}` : ""}`);
  return result;
}

async function nodeAddress(node) {
  const entry = await exec(node, ["getent", "ahostsv4", node]);
  const address = entry.split(/\s+/)[0];
  if (!isIPv4(address)) throw new Error(`No se resolvió la IPv4 de ${node}.`);
  return address;
}

async function join() {
  const [seedIP, peerIP, fingerprint] = await Promise.all([
    nodeAddress(seed),
    nodeAddress(peer),
    exec(seed, ["sh", "-ec", "openssl s_client -connect 127.0.0.1:8006 </dev/null 2>/dev/null | openssl x509 -noout -sha256 -fingerprint"]),
  ]);
  const pin = fingerprint.match(/=((?:[0-9a-f]{2}:){31}[0-9a-f]{2})$/i)?.[1];
  if (!pin) throw new Error("No se pudo leer la huella SHA-256 del certificado de pve-a.");

  // The isolated seed gets an ephemeral password for the native PVE join.
  // Send it only over stdin and lock password login again when pvecm returns.
  const password = randomBytes(32).toString("hex");
  await exec(seed, ["chpasswd"], { input: `root:${password}\n` });
  try {
    await exec(peer, ["pvecm", "add", seedIP, "--link0", peerIP, "--fingerprint", pin], {
      input: `${password}\n`,
      timeout: 180_000,
    });
  } finally {
    await exec(seed, ["passwd", "-l", "root"]);
  }
}

export async function clusterUp(log) {
  log("Arrancando pve-a y pve-b desde la imagen fijada…");
  await compose(["up", "-d", "--no-recreate"], { timeout: 600_000 });
  const [first, second] = await waitFor("Arranque de PVE", async signal => Promise.all(nodes.map(async node => {
    await exec(node, ["sh", "-ec", "systemctl is-active --quiet pve-cluster; systemctl is-active --quiet pveproxy; systemctl is-active --quiet pvedaemon"], { signal });
    return statusOf(node, signal);
  })), 200_000);

  if ([first, second].some(view => view.cluster && view.cluster.name !== cluster)
      || (second.cluster && !first.cluster)
      || (!second.cluster && first.members.some(node => node.name === peer))) {
    throw new Error("El laboratorio ya contiene una membresía distinta o parcial. GNX no la reemplaza.");
  }
  if (!first.cluster) {
    log("Creando el clúster con pvecm…");
    await exec(seed, ["pvecm", "create", cluster, "--link0", await nodeAddress(seed)], { timeout: 120_000 });
  }
  if (!second.cluster) {
    await waitFor("Quorum inicial de pve-a", async signal => {
      const view = await statusOf(seed, signal);
      return view.cluster?.name === cluster && enabled(view.cluster.quorate);
    }, 60_000);
    log("Uniendo pve-b con pvecm…");
    await join();
  }
  await waitFor("Quorum visto desde ambos nodos", async signal => {
    const views = await Promise.all(nodes.map(node => statusOf(node, signal)));
    return views.every(clusterIsReady);
  }, 90_000);
  log(`${cluster}: pve-a y pve-b en línea; ambos reportan quorum.`);
}

export async function clusterStatus() {
  const views = await Promise.all(nodes.map(node => statusOf(node)));
  return { ready: views.every(clusterIsReady), nodes: Object.fromEntries(nodes.map((node, i) => [node, views[i]])) };
}

export const clusterStop = () => compose(["stop"], { timeout: 150_000 });
