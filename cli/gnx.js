#!/usr/bin/env node
// SPDX-License-Identifier: LicenseRef-GNX-No-Public-License
// Copyright (C) 2026 GNX contributors
import { Readable, Writable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { describeProfile, profiles } from "./profiles.js";

async function attachShell(vm) {
  const { stdin, stdout } = process;
  const size = () => ({ cols: stdout.columns || 80, rows: stdout.rows || 24 });
  const pty = await vm.spawn(undefined, [], size());
  const wasRaw = stdin.isRaw;
  const resize = () => {
    const { cols, rows } = size();
    if (cols !== pty.cols || rows !== pty.rows) pty.resize(cols, rows);
  };
  const input = new Writable({
    write(bytes, _, done) {
      const escape = stdin.isTTY ? bytes.indexOf(0x1d) : -1;
      const send = escape < 0
        ? pty.write(bytes)
        : pty.write(bytes.subarray(0, escape)).then(() => pty.close());
      send.then(() => done(), done);
    },
    final(done) {
      // A redirected stdin is finished; allow the guest shell to exit on EOF.
      pty.write("\x04").then(() => done(), done);
    },
  });
  let failInput;
  const inputFailed = new Promise((_, reject) => { failInput = reject; });
  const inputError = error => {
    if (error.code !== "EPIPE") failInput(error);
  };
  input.on("error", inputError);
  stdin.on("error", inputError);
  const shellEnded = Promise.all([pty.ended, pipeline(Readable.fromWeb(pty.output), stdout, { end: false })]);
  try {
    if (stdin.isTTY) stdin.setRawMode(true);
    stdout.on("resize", resize);
    resize();
    stdin.pipe(input);
    const [end] = await Promise.race([shellEnded, inputFailed]);
    if (end.type === "exit") return end.code;
    if (end.type === "signal") return 128 + end.signal;
    return 0;
  } finally {
    stdin.unpipe(input);
    stdin.pause();
    stdin.off("error", inputError);
    input.destroy();
    stdout.off("resize", resize);
    if (stdin.isTTY) stdin.setRawMode(wasRaw);
    await pty.close();
  }
}

const [command, id, ...extra] = process.argv.slice(2);
const shell = extra.length === 1 && extra[0] === "--shell";
const usage = `GNX · Perfiles y sesiones\n  gnx perfiles\n  gnx plan <perfil>\n  gnx guia <perfil>           (LangGraph)\n  gnx start debian [--shell]  (enlace local y consola opcional)`;
try {
  if (!command || (command === "--help" && !id)) console.log(usage);
  else if (command === "perfiles" && !id) console.log(profiles().join("\n"));
  else if (["plan", "guia"].includes(command) && id && !extra.length) {
    const profile = command === "plan" ? describeProfile(id)
      : (await (await import("./graph.js")).createAvailabilityGraph().invoke({ profile: id })).output.recipe;
    console.log(`${profile.name} · ${profile.target}\n${profile.purpose}\nVista: ${profile.view}\nDatos: ${profile.storage.join(" / ")}\nPara aceptar: ${profile.acceptance}`);
  } else if (command === "start" && id && (!extra.length || shell)) {
    const { createGnx } = await import("./runtime.js");
    const { createAvailabilityGraph } = await import("./graph.js");
    const runtime = createGnx({ distroDir: process.env.GNX_DISTRO_DIR });
    const session = await runtime.start(id);
    process.once("SIGINT", session.stop);
    process.once("SIGTERM", session.stop);
    try {
      const { output } = await createAvailabilityGraph(runtime).invoke({ profile: id, session: session.id });
      if (output.availability !== "ready") throw new Error("Se perdió el enlace tras arrancar.");
      const closeHint = shell ? "exit o Ctrl+] para cerrar" : "Ctrl+C para cerrar";
      console.log(`GNX · ${session.id} · ${output.url} · ${closeHint}`);
      if (shell) process.exitCode = await attachShell(session.vm);
      else await session.vm.exited;
    } finally {
      process.off("SIGINT", session.stop);
      process.off("SIGTERM", session.stop);
      await session.stop();
    }
  } else throw new Error(usage);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
