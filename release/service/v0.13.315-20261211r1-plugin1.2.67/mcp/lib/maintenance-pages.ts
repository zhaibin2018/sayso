
import {retentionPolicies, RETENTION_PAGE_SIZE, type RetentionPolicy} from "./retention-policy.ts";

export const MAINTENANCE_BACKLOG_LIMIT = 10_000;
const telemetry = new Set(["sb_observations", "sb_metrics", "sb_timing_journal", "sb_voice_bench"]);
const leaseGuard = "EXISTS(SELECT 1 FROM sb_maintenance_state WHERE id=1 AND lock_token=? AND lock_until>?)";

export function maintenancePages(db: D1Database, now: number, token: string, clock: () => number) {
  const policies = retentionPolicies(now);
  const diagnostics = policies.filter(p => telemetry.has(p.table));
  const content = policies.filter(p => !telemetry.has(p.table));

  async function page(group: RetentionPolicy[], size: number) {
    const results = await db.batch(group.map(p => {
      const operation = p.set ? `UPDATE ${p.table} SET ${p.set}` : `DELETE FROM ${p.table}`;
      return db.prepare(`${operation} WHERE rowid IN (SELECT rowid FROM ${p.table} WHERE ${p.where} LIMIT ?) AND ${leaseGuard}`)
        .bind(...p.values, size, token, clock());
    }));
    return results.map(r => r.meta.changes);
  }

  async function cleanDiagnostics(recovery: boolean, deadline: number) {
    let pending = diagnostics, changes = 0;
    const size = recovery ? 5_000 : RETENTION_PAGE_SIZE;
    for (let round = 0; round < (recovery ? 4 : 1) && pending.length && clock() < deadline; round++) {
      const counts = await page(pending, size);
      changes += counts.reduce((a,b) => a+b, 0);
      pending = pending.filter((_, i) => counts[i] >= size);
    }
    return changes;
  }

  async function measure(gcRemaining: number) {
    const cap = MAINTENANCE_BACKLOG_LIMIT + 1;
    const queries = [...content,
      {table:"sb_mouse_commands", where:"replay_key_version=0", values:[]},
      {table:"sb_led_commands", where:"replay_key_version=0", values:[]},
      {table:"sb_browse_runs", where:"replay_key_version=0 AND state<>'active' AND queue_json='[]' AND plan_keys_json='{}' AND input_json IS NULL AND checkpoint_json IS NULL",values:[]},
      {table:"sb_erasure_jobs", where:"state<>'complete'", values:[]},
      {table:"sb_storage_writes", where:"is_gc<>2", values:[]}
    ];
    // A metric can be due for both deletion and redaction. Count its row once.
    const diagnosticQueries = [...telemetry].map(table => {
      const rules = diagnostics.filter(p => p.table === table);
      return {table, where:rules.map(p => `(${p.where})`).join(" OR "), values:rules.flatMap(p => p.values)};
    });
    const results = await db.batch<{n:number}>([...queries, ...diagnosticQueries].map(p =>
      db.prepare(`SELECT count(*) AS n FROM (SELECT 1 FROM ${p.table} WHERE ${p.where} LIMIT ${cap})`).bind(...p.values)));
    const counts = results.map(r => r.results[0].n);
    const sum = (values: number[]) => values.reduce((a,b) => a+b, 0);
    const telemetryBacklog = Math.min(cap, sum(counts.slice(queries.length)));
    return {
      backlog:Math.min(cap, gcRemaining + sum(counts.slice(0, queries.length))),
      telemetryBacklog,
      dueRowsRemain:telemetryBacklog > 0 || counts.slice(0, content.length).some(n => n > 0),
    };
  }
  return {cleanContent:() => page(content, RETENTION_PAGE_SIZE), cleanDiagnostics, measure};
}
