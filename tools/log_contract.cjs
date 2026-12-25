/**
 * 统一结构化日志契约模块：生成符合 CI 日志规范的 JSON-lines 记录。
 */

function createLogRecord({ level = "info", service = "loon-scripts", event = "log", msg = "", traceId = "", extra = {} }) {
  const safeExtra = extra && typeof extra === "object" ? { ...extra } : {};
  const record = {
    ...safeExtra,
    ts: new Date().toISOString(),
    level: String(level || "info"),
    service: String(service || "loon-scripts"),
    event: String(event || "log"),
    msg: String(msg || ""),
  };
  if (traceId) {
    record.trace_id = String(traceId);
  }
  return record;
}

function emitStructuredLog(params) {
  const record = createLogRecord(params || {});
  try {
    process.stdout.write(`${JSON.stringify(record)}\n`);
  } catch (err) {
    try {
      const fallback = {
        ts: new Date().toISOString(),
        level: "error",
        service: record.service,
        event: "log_emit_failed",
        msg: "Failed to serialize structured log record",
        error_type: err && err.name ? err.name : "Error",
      };
      process.stdout.write(`${JSON.stringify(fallback)}\n`);
    } catch (_) {
      // 日志写入失败不应中断主流程
    }
  }
  return record;
}

module.exports = { createLogRecord, emitStructuredLog };
