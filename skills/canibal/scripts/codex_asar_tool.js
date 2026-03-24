#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

function usage() {
  console.error(
    [
      "Usage:",
      "  node codex_asar_tool.js extract <asarPath> <outDir> <file1> [file2 ...]",
      "  node codex_asar_tool.js pack <sourceAsar> <replacementsDir> <outAsar>",
    ].join("\n"),
  );
  process.exit(1);
}

function readUInt32LE(buffer, offset) {
  return buffer.readUInt32LE(offset);
}

function getJsonPaddingLength(jsonSize) {
  return (4 - (jsonSize % 4)) % 4;
}

function loadAsar(asarPath) {
  const buffer = fs.readFileSync(asarPath);
  const outerPayloadSize = readUInt32LE(buffer, 0);
  if (outerPayloadSize !== 4) {
    throw new Error(`Unexpected outer pickle size ${outerPayloadSize}`);
  }

  const innerBufferLength = readUInt32LE(buffer, 4);
  const innerPayloadSize = readUInt32LE(buffer, 8);
  const jsonSize = readUInt32LE(buffer, 12);
  const jsonPadding = getJsonPaddingLength(jsonSize);
  const headerStart = 16;
  const headerEnd = headerStart + jsonSize;
  const header = JSON.parse(buffer.subarray(headerStart, headerEnd).toString("utf8"));

  if (innerPayloadSize !== 4 + jsonSize + jsonPadding) {
    throw new Error(
      `Unexpected inner payload size ${innerPayloadSize} for json size ${jsonSize}`,
    );
  }
  if (innerBufferLength !== innerPayloadSize + 4) {
    throw new Error(
      `Unexpected inner buffer length ${innerBufferLength} for payload size ${innerPayloadSize}`,
    );
  }

  return {
    buffer,
    header,
    dataOffset: headerEnd + jsonPadding,
  };
}

function walkFiles(node, prefix = "", out = []) {
  if (!node || !node.files) {
    return out;
  }

  for (const [name, child] of Object.entries(node.files)) {
    const currentPath = prefix ? `${prefix}/${name}` : name;
    if (child.files) {
      walkFiles(child, currentPath, out);
      continue;
    }
    out.push({ path: currentPath, node: child });
  }

  return out;
}

function lookupNode(root, filePath) {
  let current = root;
  for (const segment of filePath.split("/")) {
    if (!current.files || !current.files[segment]) {
      return null;
    }
    current = current.files[segment];
  }
  return current;
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function readFileFromAsar(asar, filePath) {
  const node = lookupNode(asar.header, filePath);
  if (!node) {
    throw new Error(`File not found in asar: ${filePath}`);
  }
  if (node.unpacked) {
    throw new Error(`Cannot extract unpacked file from app.asar: ${filePath}`);
  }

  const start = asar.dataOffset + Number(node.offset);
  const end = start + Number(node.size);
  return asar.buffer.subarray(start, end);
}

function sha256Hex(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function computeIntegrity(buffer) {
  const blockSize = 4 * 1024 * 1024;
  const blocks = [];
  for (let offset = 0; offset < buffer.length; offset += blockSize) {
    blocks.push(sha256Hex(buffer.subarray(offset, Math.min(buffer.length, offset + blockSize))));
  }
  return {
    algorithm: "SHA256",
    hash: sha256Hex(buffer),
    blockSize,
    blocks,
  };
}

function cloneHeader(node) {
  if (Array.isArray(node)) {
    return node.map(cloneHeader);
  }
  if (node && typeof node === "object") {
    const copy = {};
    for (const [key, value] of Object.entries(node)) {
      copy[key] = cloneHeader(value);
    }
    return copy;
  }
  return node;
}

function extractFiles(asarPath, outDir, filePaths) {
  const asar = loadAsar(asarPath);
  ensureDir(outDir);

  for (const filePath of filePaths) {
    const outputPath = path.join(outDir, filePath);
    ensureDir(path.dirname(outputPath));
    fs.writeFileSync(outputPath, readFileFromAsar(asar, filePath));
  }
}

function packAsar(sourceAsarPath, replacementsDir, outAsarPath) {
  const source = loadAsar(sourceAsarPath);
  const header = cloneHeader(source.header);
  const files = walkFiles(header);
  let currentOffset = 0;
  const fileBuffers = [];

  for (const entry of files) {
    const replacementPath = path.join(replacementsDir, entry.path);
    if (entry.node.unpacked) {
      continue;
    }

    const buffer = fs.existsSync(replacementPath)
      ? fs.readFileSync(replacementPath)
      : Buffer.from(readFileFromAsar(source, entry.path));

    entry.node.size = buffer.length;
    entry.node.offset = String(currentOffset);
    if (entry.node.integrity || fs.existsSync(replacementPath)) {
      entry.node.integrity = computeIntegrity(buffer);
    }

    fileBuffers.push(buffer);
    currentOffset += buffer.length;
  }

  const headerJson = Buffer.from(JSON.stringify(header), "utf8");
  const jsonPadding = Buffer.alloc(getJsonPaddingLength(headerJson.length));
  const innerPayloadSize = 4 + headerJson.length + jsonPadding.length;
  const innerBufferLength = innerPayloadSize + 4;
  const prefix = Buffer.alloc(16);
  prefix.writeUInt32LE(4, 0);
  prefix.writeUInt32LE(innerBufferLength, 4);
  prefix.writeUInt32LE(innerPayloadSize, 8);
  prefix.writeUInt32LE(headerJson.length, 12);

  ensureDir(path.dirname(outAsarPath));
  const output = fs.createWriteStream(outAsarPath);
  output.write(prefix);
  output.write(headerJson);
  output.write(jsonPadding);
  for (const buffer of fileBuffers) {
    output.write(buffer);
  }
  output.end();

  return new Promise((resolve, reject) => {
    output.on("finish", resolve);
    output.on("error", reject);
  });
}

async function main() {
  const [, , command, ...args] = process.argv;
  if (!command) {
    usage();
  }

  if (command === "extract") {
    const [asarPath, outDir, ...filePaths] = args;
    if (!asarPath || !outDir || filePaths.length === 0) {
      usage();
    }
    extractFiles(asarPath, outDir, filePaths);
    return;
  }

  if (command === "pack") {
    const [sourceAsarPath, replacementsDir, outAsarPath] = args;
    if (!sourceAsarPath || !replacementsDir || !outAsarPath) {
      usage();
    }
    await packAsar(sourceAsarPath, replacementsDir, outAsarPath);
    return;
  }

  usage();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
