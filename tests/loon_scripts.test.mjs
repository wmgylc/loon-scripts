import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const SCRIPTS_DIR = path.join(ROOT, "scripts");
const PLUGINS_DIR = path.join(ROOT, "plugins");

function runLoonScript(scriptName, { request = {}, response = {} } = {}) {
  const code = fs.readFileSync(path.join(SCRIPTS_DIR, scriptName), "utf8");
  const logs = [];
  let doneArg;
  let doneCalls = 0;

  const sandbox = {
    $request: request,
    $response: response,
    $done: (arg) => {
      doneCalls += 1;
      doneArg = arg;
    },
    console: {
      log: (...args) => logs.push(args.join(" ")),
      error: (...args) => logs.push(args.join(" ")),
      warn: (...args) => logs.push(args.join(" ")),
    },
    Date,
    JSON,
    Object,
    Array,
    Boolean,
    String,
    decodeURIComponent,
  };

  vm.runInNewContext(code, sandbox, { filename: scriptName });
  assert.equal(doneCalls, 1, `${scriptName} must invoke $done() exactly once`);
  return { doneArg, logs };
}

test("all scripts pass static syntax and Loon contract checks", () => {
  const files = fs.readdirSync(SCRIPTS_DIR).filter((f) => f.endsWith(".js"));
  assert.ok(files.length >= 2);
  for (const file of files) {
    const src = fs.readFileSync(path.join(SCRIPTS_DIR, file), "utf8");
    assert.ok(!src.includes('\\"'), `${file} must not contain stray escaped quotes`);
    assert.ok(src.includes("$done("), `${file} must call $done(...)`);
    new vm.Script(src, { filename: file });
  }
});

test("all plugins contain required Loon metadata and [MITM] section", () => {
  const files = fs.readdirSync(PLUGINS_DIR).filter((f) => f.endsWith(".lpx"));
  assert.ok(files.length >= 2);
  for (const file of files) {
    const text = fs.readFileSync(path.join(PLUGINS_DIR, file), "utf8");
    for (const key of ["#!name", "#!desc", "#!author", "#!tag", "#!loon_version", "[MITM]", "hostname"]) {
      assert.ok(text.includes(key), `${file} missing required field: ${key}`);
    }
    const scriptRefs = [...text.matchAll(/script-path=([^,\s]+)/g)].map((m) => m[1]);
    assert.ok(scriptRefs.length > 0, `${file} missing script-path entry`);
    for (const ref of scriptRefs) {
      assert.ok(
        !/^https:\/\/raw\.githubusercontent\.com\/[^/]+\/[^/]+\/(?:main|master|HEAD)\//.test(ref),
        `${file} script-path must pin an immutable ref instead of a mutable branch: ${ref}`,
      );
      assert.ok(
        /^https:\/\/raw\.githubusercontent\.com\/[^/]+\/[^/]+\/[0-9a-f]{40}\//.test(ref),
        `${file} script-path must be pinned to a commit SHA: ${ref}`,
      );
    }
  }
});

test("x_web_remove_ads.js removes promoted entries and moduleItems while keeping organic tweets", () => {
  const payload = {
    data: {
      home: {
        home_timeline_urt: {
          instructions: [
            {
              type: "TimelineAddEntries",
              entries: [
                { entryId: "tweet-1", content: { itemContent: { itemType: "TimelineTweet" } } },
                {
                  entryId: "promoted-tweet-100",
                  content: {
                    clientEventInfo: { details: { timelinesDetails: { injectionType: "ForYouPromoted" } } },
                    itemContent: { promotedMetadata: { impressionId: "ad1" } },
                  },
                },
                {
                  entryId: "custom-ad-entry",
                  content: { itemContent: { tweet_results: { result: { promotedMetadata: { impressionId: "ad2" } } } } },
                },
              ],
            },
            {
              type: "TimelineAddToModule",
              moduleItems: [
                { item: { itemContent: { itemType: "TimelineTweet" } } },
                { item: { itemContent: { promotedMetadata: { impressionId: "ad3" } } } },
              ],
            },
          ],
        },
      },
    },
  };

  const { doneArg, logs } = runLoonScript("x_web_remove_ads.js", {
    request: { url: "https://x.com/i/api/graphql/abc/HomeTimeline" },
    response: { body: JSON.stringify(payload) },
  });

  assert.ok(doneArg && typeof doneArg.body === "string");
  const cleaned = JSON.parse(doneArg.body);
  const insts = cleaned.data.home.home_timeline_urt.instructions;
  assert.equal(insts[0].entries.length, 1);
  assert.equal(insts[0].entries[0].entryId, "tweet-1");
  assert.equal(insts[1].moduleItems.length, 1);
  const parsedLogs = logs.map((l) => JSON.parse(l));
  assert.ok(parsedLogs.some((r) => r.level === "info" && r.event === "timeline_filtered" && r.removed === 3));
});

test("x_web_remove_ads.js handles empty or invalid JSON gracefully with structured logs", () => {
  const emptyRes = runLoonScript("x_web_remove_ads.js", {
    request: { url: "https://x.com/i/api/graphql/abc/HomeTimeline" },
    response: { body: "" },
  });
  assert.equal(Object.keys(emptyRes.doneArg).length, 0);
  assert.ok(emptyRes.logs.map((l) => JSON.parse(l)).some((r) => r.level === "warn" && r.event === "response_empty"));

  const badRes = runLoonScript("x_web_remove_ads.js", {
    request: { url: "https://x.com/i/api/graphql/abc/HomeTimeline" },
    response: { body: "{invalid-json" },
  });
  assert.equal(Object.keys(badRes.doneArg).length, 0);
  assert.ok(badRes.logs.map((l) => JSON.parse(l)).some((r) => r.level === "error" && r.event === "response_parse_failed" && Boolean(r.error_type)));
});

test("bili_like_detector.js detects like and unlike with structured logs", () => {
  const likeRes = runLoonScript("bili_like_detector.js", {
    request: { body: "aid=117845564332254&like=0" },
    response: { body: JSON.stringify({ code: 0, message: "OK", data: { toast: "感谢点赞，推荐已收到啦" } }) },
  });
  assert.equal(Object.keys(likeRes.doneArg).length, 0);
  assert.ok(likeRes.logs.map((l) => JSON.parse(l)).some((r) => r.level === "info" && r.aid === "117845564332254" && r.action === "like" && r.ok === true));

  const unlikeRes = runLoonScript("bili_like_detector.js", {
    request: { body: "aid=117845564332254&like=1" },
    response: { body: JSON.stringify({ code: 0, message: "OK", data: {} }) },
  });
  assert.ok(unlikeRes.logs.map((l) => JSON.parse(l)).some((r) => r.level === "info" && r.action === "unlike" && r.ok === true));
});

test("deploy.sh is a safe no-op without Node in the gateway environment", () => {
  const bashLookup = spawnSync("bash", ["-c", "command -v bash"], { encoding: "utf8" });
  assert.equal(bashLookup.status, 0, "bash must be available to run deploy.sh");
  const bashPath = bashLookup.stdout.trim();
  assert.ok(bashPath, "bash path must not be empty");

  const emptyBin = fs.mkdtempSync(path.join(os.tmpdir(), "loon-no-node-"));
  try {
    const result = spawnSync(bashPath, [path.join(ROOT, "deploy.sh")], {
      cwd: ROOT,
      env: { PATH: emptyBin, HOME: emptyBin, LANG: "C", TZ: "UTC" },
      encoding: "utf8",
    });
    assert.equal(result.status, 0, `deploy.sh must succeed without node: ${result.stderr}`);
    assert.equal(result.stderr, "");
    assert.match(result.stdout, /no gateway-side deployment action configured for loon-scripts/);
    assert.doesNotMatch(result.stdout, /Loon scripts validated successfully|node --test|tools\/loon_cli\.js/);
  } finally {
    fs.rmSync(emptyBin, { recursive: true, force: true });
  }
});
