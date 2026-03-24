#!/usr/bin/env node

const crypto = require("crypto");
const fs = require("fs");

function usage() {
  console.error("Usage: node compute_asar_header_hash.js <asarPath> [--json]");
  process.exit(1);
}

const args = process.argv.slice(2);
const asarPath = args.find((arg) => !arg.startsWith("--"));
const asJson = args.includes("--json");

if (!asarPath) {
  usage();
}

const buffer = fs.readFileSync(asarPath);
const headerSize = buffer.readUInt32LE(12);
const headerStart = 16;
const headerEnd = headerStart + headerSize;
const header = buffer.subarray(headerStart, headerEnd);
const hash = crypto.createHash("sha256").update(header).digest("hex");

if (asJson) {
  console.log(JSON.stringify({ asarPath, headerHash: hash }, null, 2));
} else {
  console.log(hash);
}
