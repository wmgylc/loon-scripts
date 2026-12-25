/**
 * X (Twitter) 网页版去广告脚本（Loon http-response）
 * 移除时间线、搜索、详情页等 GraphQL 响应中的推广广告条目，并输出结构化日志。
 */

function isPromotedEntry(entry) {
  if (!entry || typeof entry !== "object") return false;
  var eid = typeof entry.entryId === "string" ? entry.entryId : "";
  if (eid.indexOf("promoted-tweet-") === 0 || eid.indexOf("promotedTweet-") === 0) {
    return true;
  }
  var content = entry.content;
  if (!content || typeof content !== "object") return false;

  var ic = content.itemContent;
  if (ic && typeof ic === "object") {
    if (ic.promotedMetadata) return true;
    if (ic.tweet_results && ic.tweet_results.result && ic.tweet_results.result.promotedMetadata) {
      return true;
    }
  }
  var ce = content.clientEventInfo;
  if (ce && ce.details && ce.details.timelinesDetails && ce.details.timelinesDetails.injectionType === "ForYouPromoted") {
    return true;
  }
  return false;
}

function isPromotedModuleItem(item) {
  var ic = item && item.item && item.item.itemContent;
  return Boolean(ic && ic.promotedMetadata);
}

function cleanInstructions(instructions) {
  if (!Array.isArray(instructions)) return 0;
  var removed = 0;
  for (var i = 0; i < instructions.length; i++) {
    var inst = instructions[i];
    if (!inst || typeof inst !== "object") continue;
    if (Array.isArray(inst.entries)) {
      var beforeEntries = inst.entries.length;
      inst.entries = inst.entries.filter(function (e) { return !isPromotedEntry(e); });
      removed += beforeEntries - inst.entries.length;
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

function logEvent(level, url, extra) {
  var parts = ["[XWebRemoveAds]", "level=" + level];
  if (url) parts.push("url=" + url);
  if (extra) parts.push(extra);
  console.log(parts.join(" "));
}

(function () {
  var start = Date.now();
  var reqUrl = typeof $request !== "undefined" && $request && $request.url ? $request.url : "";
  var body = typeof $response !== "undefined" && $response ? $response.body : "";
  if (!body || typeof body !== "string") {
    logEvent("WARN", reqUrl, "reason=empty_body");
    $done({});
    return;
  }
  try {
    var data = JSON.parse(body);
    var removed = walkAndClean(data);
    var cost = Date.now() - start;
    logEvent("INFO", reqUrl, "removed=" + removed + " durationMs=" + cost);
    if (removed > 0) {
      $done({ body: JSON.stringify(data) });
      return;
    }
  } catch (e) {
    logEvent("ERROR", reqUrl, "error=" + (e && e.message ? e.message : String(e)));
  }
  $done({});
})();
