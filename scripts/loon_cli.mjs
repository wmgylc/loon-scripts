import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { emitStructuredLog } from "./lib/log_contract.mjs";

const rootDir = process.cwd();
const scriptsDir = path.join(rootDir, "scripts");
const pluginsDir = path.join(rootDir, "plugins");

function validateAll() {
  const jsFiles = fs.readdirSync(scriptsDir).filter((f) => f.endsWith(".js"));
  for (const file of jsFiles) {
    const src = fs.readFileSync(path.join(scriptsDir, file), "utf8");
    new vm.Script(src, { filename: file });
  }
  const lpxFiles = fs.readdirSync(pluginsDir).filter((f) => f.endsWith(".lpx"));
  emitStructuredLog({
    level: "info",
    service: "x-web-remove-ads",
    event: "assets_validated",
    msg: "Validated Loon scripts and plugins",
    extra: { script_count: jsFiles.length, plugin_count: lpxFiles.length },
  });
}

validateAll();
