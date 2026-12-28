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
    for (const key of ["#!name", "#!desc", "#!author", "#!tag", "#!loon_version", "#!icon", "[MITM]", "hostname"]) {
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

test("x_web_remove_ads.js removes promoted entries and moduleItems while keeping organic tweets (HomeTimeline fixture)", () => {
  const payload = {
    data: {
      home: {
        home_timeline_urt: {
          instructions: [
            { type: "TimelineClearCache" },
            {
              type: "TimelineAddEntries",
              entries: [
                {
                  entryId: "tweet-2134500000000000001",
                  content: {
                    __typename: "TimelineTimelineItem",
                    entryType: "TimelineTimelineItem",
                    itemContent: { __typename: "TimelineTweet", itemType: "TimelineTweet", tweetDisplayType: "Tweet" },
                  },
                },
                {
                  entryId: "promoted-tweet-2134557380776206698-5d1b0ce9b2308cbd",
                  content: {
                    __typename: "TimelineTimelineItem",
                    entryType: "TimelineTimelineItem",
                    clientEventInfo: {
                      component: "for_you_promoted",
                      details: { timelinesDetails: { injectionType: "ForYouPromoted" } },
                      element: "tweet",
                    },
                    itemContent: {
                      __typename: "TimelineTweet",
                      itemType: "TimelineTweet",
                      promotedMetadata: {
                        adMetadataContainer: {},
                        advertiser_results: {},
                        clickTrackingInfo: {},
                        impressionId: "5d1b0ce9b2308cbd",
                        impressionString: "ad-home-1",
                      },
                    },
                  },
                },
                {
                  entryId: "custom-ad-entry",
                  content: { itemContent: { tweet_results: { result: { promotedMetadata: { impressionId: "ad2" } } } } },
                },
                {
                  entryId: "cursor-bottom-100",
                  content: { __typename: "TimelineTimelineCursor", cursorType: "Bottom" },
                },
              ],
            },
            {
              type: "TimelineAddToModule",
              moduleItems: [
                { entryId: "module-tweet-1", item: { itemContent: { itemType: "TimelineTweet" } } },
                { entryId: "module-promoted-tweet-3", item: { itemContent: { promotedMetadata: { impressionId: "ad3" } } } },
              ],
            },
          ],
        },
      },
    },
  };

  const { doneArg, logs } = runLoonScript("x_web_remove_ads.js", {
    request: { url: "https://x.com/i/api/graphql/gAjp1FPX2H4BOg7InW6LUA/HomeTimeline" },
    response: { body: JSON.stringify(payload) },
  });

  assert.ok(doneArg && typeof doneArg.body === "string");
  const cleaned = JSON.parse(doneArg.body);
  const insts = cleaned.data.home.home_timeline_urt.instructions;
  assert.equal(insts[1].entries.length, 2);
  assert.equal(insts[1].entries[0].entryId, "tweet-2134500000000000001");
  assert.equal(insts[1].entries[1].entryId, "cursor-bottom-100");
  assert.equal(insts[2].moduleItems.length, 1);
  const parsedLogs = logs.map((l) => JSON.parse(l));
  assert.ok(parsedLogs.some((r) => r.level === "info" && r.event === "timeline_filtered" && r.removed === 3));
});

test("x_web_remove_ads.js removes promoted items inside TweetDetail TimelineTimelineModule (TweetDetail fixture)", () => {
  const payload = {
    data: {
      threaded_conversation_with_injections_v2: {
        instructions: [
          { type: "TimelineClearCache" },
          {
            type: "TimelineAddEntries",
            entries: [
              {
                entryId: "tweet-2085443496278980000",
                content: {
                  __typename: "TimelineTimelineItem",
                  entryType: "TimelineTimelineItem",
                  itemContent: { __typename: "TimelineTweet", itemType: "TimelineTweet", tweetDisplayType: "Tweet" },
                },
              },
              {
                entryId: "conversationthread-2085443496278983078",
                content: {
                  __typename: "TimelineTimelineModule",
                  entryType: "TimelineTimelineModule",
                  items: [
                    {
                      entryId: "conversationthread-2085443496278983078-promoted-tweet-2085443496278983078-5d1b77923fc6dabb",
                      item: {
                        clientEventInfo: {
                          component: "tweet",
                          details: { conversationDetails: { conversationSection: "HighQuality" } },
                          element: "tweet",
                        },
                        itemContent: {
                          __typename: "TimelineTweet",
                          itemType: "TimelineTweet",
                          promotedMetadata: {
                            adMetadataContainer: {},
                            advertiser_results: {},
                            clickTrackingInfo: {},
                            impressionId: "5d1b77923fc6dabb",
                            impressionString: "ad-detail-1",
                          },
                        },
                      },
                    },
                  ],
                },
              },
              {
                entryId: "conversationthread-mixed",
                content: {
                  __typename: "TimelineTimelineModule",
                  entryType: "TimelineTimelineModule",
                  items: [
                    {
                      entryId: "conversationthread-mixed-tweet-1",
                      item: { itemContent: { __typename: "TimelineTweet", itemType: "TimelineTweet" } },
                    },
                    {
                      entryId: "conversationthread-mixed-promoted-tweet-2",
                      item: { itemContent: { promotedMetadata: { impressionId: "ad-detail-2" } } },
                    },
                  ],
                },
              },
            ],
          },
        ],
      },
    },
  };

  const { doneArg, logs } = runLoonScript("x_web_remove_ads.js", {
    request: { url: "https://x.com/i/api/graphql/abc123/TweetDetail" },
    response: { body: JSON.stringify(payload) },
  });

  assert.ok(doneArg && typeof doneArg.body === "string");
  const cleaned = JSON.parse(doneArg.body);
  const entries = cleaned.data.threaded_conversation_with_injections_v2.instructions[1].entries;
  assert.equal(entries.length, 2);
  assert.equal(entries[0].entryId, "tweet-2085443496278980000");
  assert.equal(entries[1].entryId, "conversationthread-mixed");
  assert.equal(entries[1].content.items.length, 1);
  assert.equal(entries[1].content.items[0].entryId, "conversationthread-mixed-tweet-1");
  const parsedLogs = logs.map((l) => JSON.parse(l));
  assert.ok(parsedLogs.some((r) => r.level === "info" && r.event === "timeline_filtered" && r.removed === 2));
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

const PASSING_FIXTURE_TEST = `import test from "node:test";
import assert from "node:assert/strict";

test("fixture smoke test", () => {
  assert.ok(true);
});
`;

const FAILING_FIXTURE_TEST = `import test from "node:test";
import assert from "node:assert/strict";

test("fixture intentional failure", () => {
  assert.equal(1, 2);
});
`;

const SKIPPED_FIXTURE_TEST = `import test from "node:test";

test("fixture intentional skip", { skip: true }, () => {});
`;

const ZERO_TEST_FIXTURE = `import { describe } from "node:test";

describe("fixture empty suite", () => {});
`;

function createValidateGateFixture({ testSource, mutateRepo } = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "loon-validate-gate-"));
  try {
    for (const dir of ["tools", "scripts", "plugins"]) {
      fs.cpSync(path.join(ROOT, dir), path.join(tmp, dir), { recursive: true });
    }
    fs.copyFileSync(path.join(ROOT, "deploy.sh"), path.join(tmp, "deploy.sh"));
    fs.chmodSync(path.join(tmp, "deploy.sh"), 0o755);
    fs.mkdirSync(path.join(tmp, "tests"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "tests", "loon_scripts.test.mjs"), testSource, "utf8");
    if (mutateRepo) {
      mutateRepo(tmp);
    }
    return tmp;
  } catch (error) {
    fs.rmSync(tmp, { recursive: true, force: true });
    throw error;
  }
}

function runValidateGateIn(repoDir) {
  return spawnSync(process.execPath, [path.join(repoDir, "tools", "validate_gate.mjs")], {
    cwd: repoDir,
    encoding: "utf8",
    env: { ...process.env, NO_COLOR: "1" },
  });
}

test("validate_gate.mjs passes with valid Loon assets and a passing test suite", () => {
  const tmp = createValidateGateFixture({ testSource: PASSING_FIXTURE_TEST });
  try {
    const result = runValidateGateIn(tmp);
    assert.equal(result.status, 0, `validate_gate.mjs must pass: ${result.stderr}`);
    assert.match(result.stdout, /Validated Loon scripts and plugins/);
    assert.match(result.stdout, /# tests 1/);
    assert.match(result.stdout, /# pass 1/);
    assert.match(result.stdout, /Loon scripts validated successfully\./);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate_gate.mjs fails on failing tests", () => {
  const tmp = createValidateGateFixture({ testSource: FAILING_FIXTURE_TEST });
  try {
    const result = runValidateGateIn(tmp);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Validation gate failed: exit=1 tests=1 pass=0 fail=1 skipped=0/);
    assert.doesNotMatch(result.stdout, /Loon scripts validated successfully/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate_gate.mjs fails on skipped tests even when the test runner exits 0", () => {
  const tmp = createValidateGateFixture({ testSource: SKIPPED_FIXTURE_TEST });
  try {
    const result = runValidateGateIn(tmp);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Validation gate failed: exit=0 tests=1 pass=0 fail=0 skipped=1/);
    assert.doesNotMatch(result.stdout, /Loon scripts validated successfully/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate_gate.mjs fails on zero tests even when the test runner exits 0", () => {
  const tmp = createValidateGateFixture({ testSource: ZERO_TEST_FIXTURE });
  try {
    const result = runValidateGateIn(tmp);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Validation gate failed: exit=0 tests=0 pass=0 fail=0 skipped=0/);
    assert.doesNotMatch(result.stdout, /Loon scripts validated successfully/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("validate_gate.mjs keeps Loon plugin format validation in the CI gate", () => {
  const tmp = createValidateGateFixture({
    testSource: PASSING_FIXTURE_TEST,
    mutateRepo: (repoDir) => {
      const pluginPath = path.join(repoDir, "plugins", "X_Web_Remove_Ads.lpx");
      const original = fs.readFileSync(pluginPath, "utf8");
      assert.ok(original.includes("#!loon_version"), "fixture plugin must contain #!loon_version");
      fs.writeFileSync(pluginPath, original.replace("#!loon_version", "#!removed"), "utf8");
    },
  });
  try {
    const result = runValidateGateIn(tmp);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /missing required field: #!loon_version/);
    assert.match(result.stderr, /Loon asset validation failed: exit=1/);
    assert.doesNotMatch(result.stdout, /# tests 1/);
    assert.doesNotMatch(result.stdout, /Loon scripts validated successfully/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("CI gate, root test entry, and docs all reference validate_gate.mjs", () => {
  const workflow = fs.readFileSync(path.join(ROOT, ".github", "workflows", "ci-gate.yml"), "utf8");
  assert.match(workflow, /test_command:\s*"node tools\/validate_gate\.mjs"/);
  const testScript = fs.readFileSync(path.join(ROOT, "test.sh"), "utf8");
  assert.match(testScript, /node tools\/validate_gate\.mjs/);
  assert.doesNotMatch(testScript, /bootstrap test placeholder/);
  const readme = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
  assert.match(readme, /node tools\/validate_gate\.mjs/);
});

test("log contract keeps structured probe_script configuration", () => {
  const contract = JSON.parse(fs.readFileSync(path.join(ROOT, ".log-contract.json"), "utf8"));
  assert.equal(contract.probe_script, "tests/log_probe.mjs");
  assert.deepEqual(contract.services, ["x-web-remove-ads", "bili-like-detector"]);
});
