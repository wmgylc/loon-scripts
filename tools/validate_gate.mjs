#!/usr/bin/env node
/**
 * 统一确定性校验门禁（PR Quality Gate 的 test_command 入口）：
 * 1. 运行 node tools/loon_cli.js，校验脚本语法、插件格式与结构化日志输出；
 * 2. 运行 node --test --test-reporter=tap tests/loon_scripts.test.mjs，
 *    并严格断言 exit=0、tests>0、pass==tests、fail==0、skipped==0（保留原 deploy.sh 发布前校验语义）。
 * deploy.sh 在无 Node.js 的网关环境保持安全空操作，不重复执行校验。
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function runNode(args) {
  // 避免门禁自身在 node:test 内被调用时，子测试进程继承 NODE_TEST_CONTEXT 而被误判为递归运行并跳过测试文件。
  const childEnv = { ...process.env };
  delete childEnv.NODE_TEST_CONTEXT;
  const result = spawnSync(process.execPath, args, {
    cwd: rootDir,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
    env: childEnv,
  });
  if (result.error) {
    throw new Error(`unable to run node ${args.join(" ")}: ${result.error.message}`);
  }
  return result;
}

function parseTapSummary(output) {
  const summary = {};
  for (const line of String(output || "").split(/\r?\n/)) {
    const match = /^# (tests|pass|fail|skipped) (\d+)$/.exec(line.trimEnd());
    if (match) {
      summary[match[1]] = Number(match[2]);
    }
  }
  return summary;
}

function main() {
  try {
    const cliResult = runNode(["tools/loon_cli.js"]);
    process.stdout.write(cliResult.stdout || "");
    process.stderr.write(cliResult.stderr || "");
    if (cliResult.status !== 0) {
      process.stderr.write(`Loon asset validation failed: exit=${cliResult.status ?? "null"}\n`);
      process.exitCode = 1;
      return;
    }

    const testResult = runNode(["--test", "--test-reporter=tap", "tests/loon_scripts.test.mjs"]);
    process.stdout.write(testResult.stdout || "");
    process.stderr.write(testResult.stderr || "");

    const summary = parseTapSummary(testResult.stdout);
    const tests = summary.tests;
    const pass = summary.pass;
    const fail = summary.fail;
    const skipped = summary.skipped;
    const exitCode = testResult.status;
    const hasAllCounts =
      Number.isInteger(tests) && Number.isInteger(pass) && Number.isInteger(fail) && Number.isInteger(skipped);
    if (!hasAllCounts || exitCode !== 0 || tests <= 0 || pass !== tests || fail !== 0 || skipped !== 0) {
      process.stderr.write(
        `Validation gate failed: exit=${exitCode ?? "null"} tests=${tests ?? "missing"} pass=${pass ?? "missing"} fail=${fail ?? "missing"} skipped=${skipped ?? "missing"}\n`,
      );
      process.exitCode = 1;
      return;
    }

    process.stdout.write("Loon scripts validated successfully.\n");
  } catch (error) {
    process.stderr.write(`Validation gate failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}

main();
