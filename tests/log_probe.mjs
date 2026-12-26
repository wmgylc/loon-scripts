import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { emitStructuredLog } = require("../tools/log_contract.cjs");

const serviceName = process.env.LOG_SERVICE_NAME || "loon-scripts";
const traceId = process.env.LOG_PROBE_TRACE_ID || "trace-local";
const scriptPath = path.join(process.cwd(), "scripts", "x_web_remove_ads.js");
const code = fs.readFileSync(scriptPath, "utf8");

function runProbe(request, response) {
  const logs = [];
  const sandbox = {
    $request: request,
    $response: response,
    $done: () => {},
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
  };
  vm.runInNewContext(code, sandbox, { filename: "x_web_remove_ads.js" });
  for (const raw of logs) {
    const rec = JSON.parse(raw);
    emitStructuredLog({
      level: rec.level,
      service: serviceName,
      event: rec.event,
      msg: rec.msg,
      traceId,
      extra: {
        url: rec.url,
        removed: rec.removed,
        error_type: rec.error_type,
      },
    });
  }
}

runProbe(
  { url: "https://x.com/i/api/graphql/probe/HomeTimeline" },
  {
    body: JSON.stringify({
      data: {
        home: {
          home_timeline_urt: {
            instructions: [
              {
                entries: [
                  { entryId: "tweet-1", content: {} },
                  { entryId: "promoted-tweet-1", content: { itemContent: { promotedMetadata: {} } } },
                ],
              },
            ],
          },
        },
      },
    }),
  },
);

runProbe(
  { url: "https://x.com/i/api/graphql/probe/HomeTimeline" },
  { body: "{invalid-json" },
);
