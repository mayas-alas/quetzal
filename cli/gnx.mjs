#!/usr/bin/env node
// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 GNX contributors
import { clusterUp, clusterStatus, clusterStop } from "../src/pve.mjs";

const [group, action, ...extra] = process.argv.slice(2);
const usage = "Uso: gnx cluster up | status | stop";
try {
  if (!group || (group === "--help" && !action)) {
    console.log(usage);
  } else if (group !== "cluster" || extra.length) {
    throw new Error(usage);
  } else if (action === "up") {
    await clusterUp(console.log);
  } else if (action === "status") {
    const status = await clusterStatus();
    console.log(JSON.stringify(status, null, 2));
    if (!status.ready) process.exitCode = 1;
  } else if (action === "stop") {
    await clusterStop();
  } else {
    throw new Error(usage);
  }
} catch (error) {
  console.error(`gnx: ${error.message}`);
  process.exitCode = 1;
}
