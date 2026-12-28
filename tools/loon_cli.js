const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { emitStructuredLog } = require("./log_contract.cjs");

const rootDir = path.resolve(__dirname, "..");
const scriptsDir = path.join(rootDir, "scripts");
const pluginsDir = path.join(rootDir, "plugins");
const requiredPluginFields = ["#!name", "#!desc", "#!author", "#!tag", "#!loon_version", "#!icon", "[MITM]", "hostname"];

function validateAll() {
  if (!fs.existsSync(scriptsDir) || !fs.existsSync(pluginsDir)) {
    throw new Error("Missing scripts/ or plugins/ directory");
  }
  const jsFiles = fs.readdirSync(scriptsDir).filter((f) => f.endsWith(".js"));
  const lpxFiles = fs.readdirSync(pluginsDir).filter((f) => f.endsWith(".lpx"));
  if (jsFiles.length === 0 || lpxFiles.length === 0) {
    throw new Error("scripts/ and plugins/ must not be empty");
  }

  for (const file of jsFiles) {
    const src = fs.readFileSync(path.join(scriptsDir, file), "utf8");
    new vm.Script(src, { filename: file });
  }
  for (const file of lpxFiles) {
    const text = fs.readFileSync(path.join(pluginsDir, file), "utf8");
    for (const field of requiredPluginFields) {
      if (!text.includes(field)) {
        throw new Error(`${file} missing required field: ${field}`);
      }
    }
  }

  emitStructuredLog({
    level: "info",
    service: "x-web-remove-ads",
    event: "assets_validated",
    msg: "Validated Loon scripts and plugins",
    extra: { script_count: jsFiles.length, plugin_count: lpxFiles.length },
  });
}

validateAll();
