import { shareD1Placement } from "./d1-placement.ts";
import { shareMinimalCalls } from "./minimal-call-journal.ts";
import { measureDatabase } from "./request-latency.ts";
type Measure = <T>(operation: string, statements: number, call: () => Promise<T>) => Promise<T>;
export function measuredDatabase(db: D1Database, measure: Measure): D1Database {
  const statements = new WeakMap<object, D1PreparedStatement>();
  const wrap = (statement: D1PreparedStatement): D1PreparedStatement => {
    const result = new Proxy(statement, {
      get: (target, key) => {
        const value = Reflect.get(target, key, target);
        if (key === "bind") return (...args: unknown[]) => wrap(target.bind(...args));
        if (["first", "all", "run", "raw"].includes(String(key)))
          return (...args: unknown[]) =>
            measure(String(key), 1, () => Reflect.apply(value, target, args) as Promise<unknown>);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
    statements.set(result, statement);
    return result;
  };
  const result = new Proxy(db, {
    get: (target, key) => {
      if (key === "prepare") return (sql: string) => wrap(target.prepare(sql));
      if (key === "batch")
        return (items: D1PreparedStatement[]) =>
          measure("batch", items.length, () =>
            target.batch(items.map((item) => statements.get(item) ?? item)),
          );
      const value = Reflect.get(target, key, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
  shareD1Placement(result, db);
  shareMinimalCalls(result, db);
  return result;
}

const bindings = new WeakMap<D1Database, D1Database>();
export function observedBinding(db: D1Database) {
  let wrapped = bindings.get(db);
  if (!wrapped) {
    wrapped = measuredDatabase(db, measureDatabase);
    bindings.set(db, wrapped);
  }
  return wrapped;
}
