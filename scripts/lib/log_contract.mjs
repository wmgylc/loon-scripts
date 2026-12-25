/**
 * 统一结构化日志契约模块：生成符合 CI 日志规范的 JSON-lines 记录。
 */

export function createLogRecord({ level, service, event, msg, traceId = "", extra = {} }) {
  const record = {
    ts: new Date().toISOString(),
    level,
    service,
    event,
    msg,
    ...extra,
  };
  if (traceId) {
    record.trace_id = traceId;
  }
  return record;
}

export function emitStructuredLog(params) {
  const record = createLogRecord(params);
  process.stdout.write(`${JSON.stringify(record)}\n`);
  return record;
}
