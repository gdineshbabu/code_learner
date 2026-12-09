import { PGlite } from "@electric-sql/pglite";
import { SQL_SEED } from "../src/lib/code-execution/sql-seed";
const q = process.argv[2];
(async () => { const db = await PGlite.create(); await db.exec(SQL_SEED); const r = await db.exec(q); console.log(JSON.stringify(r[r.length-1].rows)); })();
