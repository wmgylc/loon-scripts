/**
 * B 站客户端视频点赞/取消点赞识别脚本（Loon http-response）
 * 后续动作预留扩展位，输出结构化日志。
 */

function parseForm(body) {
  var out = {};
  if (!body || typeof body !== "string") return out;
  var pairs = body.split("&");
  for (var i = 0; i < pairs.length; i++) {
    var idx = pairs[i].indexOf("=");
    if (idx === -1) continue;
    var k = decodeURIComponent(pairs[i].slice(0, idx));
    var v = decodeURIComponent(pairs[i].slice(idx + 1).replace(/\+/g, " "));
    out[k] = v;
  }
  return out;
}

(function () {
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
    console.log("[BiliLikeDetector] level=ERROR aid=" + aid + " error=" + (e && e.message ? e.message : String(e)));
  }

  console.log("[BiliLikeDetector] level=INFO aid=" + aid + " action=" + action + " ok=" + ok + " toast=" + toast);

  if (ok && action === "like" && aid) {
    // TODO: 后续检测到点赞后的动作写在这里（例如发送通知或请求外部接口）
  }

  $done({});
})();
