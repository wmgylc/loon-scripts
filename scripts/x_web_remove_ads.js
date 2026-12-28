/**
 * X (Twitter) 网页版去广告脚本（Loon http-response）
 * 移除时间线、搜索、详情页等 GraphQL 响应中的推广广告条目，并输出 JSON 结构化日志。
 */

function isPromotedItemContent(ic) {
  if (!ic || typeof ic !== "object") return false;
  if (ic.promotedMetadata) return true;
  if (ic.tweet_results && ic.tweet_results.result && ic.tweet_results.result.promotedMetadata) {
    return true;
  }
  return false;
}

function isPromotedEntryId(eid) {
  if (typeof eid !== "string") return false;
  return (
    eid.indexOf("promoted-tweet-") === 0 ||
    eid.indexOf("promotedTweet-") === 0 ||
    eid.indexOf("-promoted-tweet-") !== -1
  );
}

function isPromotedClientEvent(ce) {
  return Boolean(
    ce &&
      ce.details &&
      ce.details.timelinesDetails &&
      ce.details.timelinesDetails.injectionType === "ForYouPromoted"
  );
}

function isPromotedEntry(entry) {
  if (!entry || typeof entry !== "object") return false;
  if (isPromotedEntryId(entry.entryId)) return true;
  var content = entry.content;
  if (!content || typeof content !== "object") return false;
  if (isPromotedItemContent(content.itemContent)) return true;
  return isPromotedClientEvent(content.clientEventInfo);
}

function isPromotedModuleItem(item) {
  if (!item || typeof item !== "object") return false;
  if (isPromotedEntryId(item.entryId)) return true;
  var inner = item.item;
  if (!inner || typeof inner !== "object") return false;
  if (isPromotedItemContent(inner.itemContent)) return true;
  return isPromotedClientEvent(inner.clientEventInfo);
}

function cleanInstructions(instructions) {
  if (!Array.isArray(instructions)) return 0;
  var removed = 0;
  for (var i = 0; i < instructions.length; i++) {
    var inst = instructions[i];
    if (!inst || typeof inst !== "object") continue;
    if (Array.isArray(inst.entries)) {
      var nextEntries = [];
      for (var j = 0; j < inst.entries.length; j++) {
        var entry = inst.entries[j];
        if (isPromotedEntry(entry)) {
          removed += 1;
          continue;
        }
        var content = entry && entry.content;
        if (content && Array.isArray(content.items)) {
          var beforeItems = content.items.length;
          content.items = content.items.filter(function (m) {
            return !isPromotedModuleItem(m);
          });
          var itemRemoved = beforeItems - content.items.length;
          removed += itemRemoved;
          if (itemRemoved > 0 && content.items.length === 0) {
            continue;
          }
        }
        nextEntries.push(entry);
      }
      inst.entries = nextEntries;
    }
    if (Array.isArray(inst.moduleItems)) {
      var beforeModules = inst.moduleItems.length;
      inst.moduleItems = inst.moduleItems.filter(function (m) { return !isPromotedModuleItem(m); });
      removed += beforeModules - inst.moduleItems.length;
    }
  }
  return removed;
}

function walkAndClean(node) {
  if (!node || typeof node !== "object") return 0;
  var removed = 0;
  if (Array.isArray(node)) {
    for (var i = 0; i < node.length; i++) {
      removed += walkAndClean(node[i]);
    }
    return removed;
  }
  if (Array.isArray(node.instructions)) {
    removed += cleanInstructions(node.instructions);
  }
  var keys = Object.keys(node);
  for (var k = 0; k < keys.length; k++) {
    var key = keys[k];
    if (key === "instructions") continue;
    var val = node[key];
    if (val && typeof val === "object") {
      removed += walkAndClean(val);
    }
  }
  return removed;
}

function emitLog(level, event, msg, fields) {
  var record = {
    ts: new Date().toISOString(),
    level: level,
    service: "x-web-remove-ads",
    event: event,
    msg: msg,
  };
  if (fields && typeof fields === "object") {
    var keys = Object.keys(fields);
    for (var i = 0; i < keys.length; i++) {
      record[keys[i]] = fields[keys[i]];
    }
  }
  console.log(JSON.stringify(record)); // log-contract: allow-bare-print
}

(function () {
  var start = Date.now();
  var reqUrl = typeof $request !== "undefined" && $request && $request.url ? $request.url : "";
  var body = typeof $response !== "undefined" && $response ? $response.body : "";
  if (!body || typeof body !== "string") {
    emitLog("warn", "response_empty", "Skipped empty response body", { url: reqUrl });
    $done({});
    return;
  }
  try {
    var data = JSON.parse(body);
    var removed = walkAndClean(data);
    var cost = Date.now() - start;
    emitLog("info", "timeline_filtered", "Processed X timeline response", {
      url: reqUrl,
      removed: removed,
      duration_ms: cost,
    });
    if (removed > 0) {
      $done({ body: JSON.stringify(data) });
      return;
    }
  } catch (e) {
    emitLog("error", "response_parse_failed", "Failed to parse X timeline JSON response", {
      url: reqUrl,
      error_type: e && e.name ? e.name : "Error",
      error_message: e && e.message ? e.message : String(e),
    });
  }
  $done({});
})();
