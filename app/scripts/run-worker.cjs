/* eslint-disable */
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const root = process.cwd();
const sourceRoot = fs.existsSync(path.join(root, "src", "infrastructure"))
  ? path.join(root, "src")
  : root;

const resolveFilename = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  const target = request.startsWith("@/")
    ? path.join(sourceRoot, request.slice(2))
    : request;
  return resolveFilename.call(this, target, ...rest);
};

const load = Module._load;
Module._load = function (request, ...rest) {
  if (request === "server-only") return {};
  return load.call(this, request, ...rest);
};

require.extensions[".ts"] = (module, filename) => {
  const output = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    fileName: filename,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
      inlineSourceMap: true,
    },
  });
  module._compile(output.outputText, filename);
};

const entry = process.argv[2];
if (!entry) throw new Error("Usage: node scripts/run-worker.cjs <worker.ts>");
require(path.resolve(root, entry));
