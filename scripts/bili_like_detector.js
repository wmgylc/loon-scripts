/**
 * B 站客户端视频点赞/取消点赞识别脚本（Loon http-response）
 * 实测抓包确认 app.bilibili.com/x/v2/view/like 中 like=0 为点赞、like=1 为取消点赞。
 * 后续动作预留扩展位，输出 JSON 结构化日志。
 */

function safeDecode(str) {
  try {
    return decodeURIComponent(str);
  } catch (e) { // log-contract: allow-swallow
    return str;
  }
}

function parseForm(body) {
  var out = {};
  if (!body || typeof body !== "string") return out;
  var pairs = body.split("&");
  for (var i = 0; i < pairs.length; i++) {
    var idx = pairs[i].indexOf("=");
    if (idx === -1) continue;
    var k = safeDecode(pairs[i].slice(0, idx));
    var v = safeDecode(pairs[i].slice(idx + 1).replace(/\+/g, " "));
    out[k] = v;
  }
  return out;
}

function emitLog(level, event, msg, fields) {
  var record = {
    ts: new Date().toISOString(),
    level: level,
    service: "bili-like-detector",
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
  try {
    var reqBody = typeof $request !== "undefined" && $request && $request.body ? $request.body : "";
    var respBody = typeof $response !== "undefined" && $response && $response.body ? $response.body : "";
    var params = parseForm(reqBody);
    var aid = params.aid || "";
    var likeFlag = params.like;
    var action = likeFlag === "0" ? "like" : (likeFlag === "1" ? "unlike" : "unknown");

    var ok = false;
    var toast = "";
    try {
      var resp = JSON.parse(respBody || "{}");
      ok = resp.code === 0;
      toast = resp.data && resp.data.toast ? resp.data.toast : "";
    } catch (e) {
      emitLog("error", "response_parse_failed", "Failed to parse Bilibili like response", {
        aid: aid,
        error_type: e && e.name ? e.name : "Error",
      });
    }

    emitLog("info", "like_action_detected", "Detected Bilibili like action", {
      aid: aid,
      action: action,
      ok: ok,
      toast: toast,
    });

    if (ok && action === "like" && aid) {
      // TODO: 后续检测到点赞后的动作写在这里（例如发送通知或请求外部接口）
    }
  } catch (err) {
    emitLog("error", "unexpected_error", "Unexpected error in bili_like_detector", {
      error_type: err && err.name ? err.name : "Error",
    });
  }

  $done({});
})();
