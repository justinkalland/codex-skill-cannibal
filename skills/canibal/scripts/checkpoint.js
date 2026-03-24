#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

const checkpointRoot =
  process.env.CANNIBAL_CHECKPOINT_DIR || "/tmp/cannibal-checkpoints";

function usage() {
  console.error(
    [
      "Usage:",
      "  node checkpoint.js save --payload-json '{...}'",
      "  node checkpoint.js save --payload-file /path/to/payload.json",
      "  node checkpoint.js latest [--include-completed] [--field name]",
      "  node checkpoint.js complete [--id checkpoint-id]",
    ].join("\n"),
  );
  process.exit(1);
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function parseFlags(argv) {
  const flags = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (!arg.startsWith("--")) {
      continue;
    }
    const key = arg.slice(2);
    const next = argv[index + 1];
    if (!next || next.startsWith("--")) {
      flags[key] = true;
      continue;
    }
    flags[key] = next;
    index += 1;
  }
  return flags;
}

function slugify(value) {
  return String(value || "checkpoint")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "checkpoint";
}

function listCheckpointFiles() {
  ensureDir(checkpointRoot);
  return fs
    .readdirSync(checkpointRoot)
    .filter((name) => name.endsWith(".json"))
    .map((name) => path.join(checkpointRoot, name))
    .sort((left, right) => {
      const leftStat = fs.statSync(left);
      const rightStat = fs.statSync(right);
      return rightStat.mtimeMs - leftStat.mtimeMs;
    });
}

function readCheckpoint(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function writeCheckpoint(filePath, payload) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, `${JSON.stringify(payload, null, 2)}\n`);
}

function latestCheckpoint(includeCompleted) {
  const files = listCheckpointFiles();
  for (const filePath of files) {
    const payload = readCheckpoint(filePath);
    if (includeCompleted || payload.status !== "completed") {
      return { filePath, payload };
    }
  }
  return null;
}

function saveCheckpoint(flags) {
  const payloadJson = flags["payload-json"];
  const payloadFile = flags["payload-file"];
  if (!payloadJson && !payloadFile) {
    usage();
  }

  const rawPayload = payloadJson
    ? payloadJson
    : fs.readFileSync(String(payloadFile), "utf8");
  const parsed = JSON.parse(rawPayload);
  const now = new Date().toISOString();
  const id =
    parsed.id ||
    `${now.replace(/[:.]/g, "-")}-${slugify(parsed.task_summary || parsed.phase)}`;
  const checkpoint = {
    ...parsed,
    id,
    status: parsed.status || "pending",
    created_at: parsed.created_at || now,
    updated_at: now,
  };
  const filePath = path.join(checkpointRoot, `${id}.json`);
  writeCheckpoint(filePath, checkpoint);
  console.log(JSON.stringify({ id, filePath, status: checkpoint.status }, null, 2));
}

function printLatest(flags) {
  const result = latestCheckpoint(Boolean(flags["include-completed"]));
  if (!result) {
    console.error("No matching checkpoints found.");
    process.exit(1);
  }

  const field = flags.field;
  if (field) {
    const value = result.payload[field];
    if (value === undefined) {
      console.error(`Field not found: ${field}`);
      process.exit(1);
    }
    if (typeof value === "string") {
      console.log(value);
    } else {
      console.log(JSON.stringify(value, null, 2));
    }
    return;
  }

  console.log(
    JSON.stringify(
      {
        filePath: result.filePath,
        checkpoint: result.payload,
      },
      null,
      2,
    ),
  );
}

function completeCheckpoint(flags) {
  const id = flags.id;
  const result = id
    ? {
        filePath: path.join(checkpointRoot, `${id}.json`),
        payload: readCheckpoint(path.join(checkpointRoot, `${id}.json`)),
      }
    : latestCheckpoint(false);

  if (!result) {
    console.error("No unfinished checkpoint found.");
    process.exit(1);
  }

  const now = new Date().toISOString();
  const checkpoint = {
    ...result.payload,
    status: "completed",
    completed_at: now,
    updated_at: now,
  };
  writeCheckpoint(result.filePath, checkpoint);
  console.log(
    JSON.stringify(
      {
        id: checkpoint.id,
        filePath: result.filePath,
        status: checkpoint.status,
      },
      null,
      2,
    ),
  );
}

function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (!command) {
    usage();
  }

  const flags = parseFlags(rest);
  if (command === "save") {
    saveCheckpoint(flags);
    return;
  }
  if (command === "latest") {
    printLatest(flags);
    return;
  }
  if (command === "complete") {
    completeCheckpoint(flags);
    return;
  }
  usage();
}

main();
