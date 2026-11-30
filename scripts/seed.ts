import { sql } from "../src/server/db";
import { profiles } from "../data/fixtures";
if (process.argv.includes("--reset")) {
  sql.transaction(() => {
    sql.exec("DELETE FROM sessions;");
  })();
  console.log("Cleared local synthetic sessions and related cases.");
}
console.log(
  `Database ready. ${Object.keys(profiles).length} fictional profiles available. No real applications or appointments.`,
);
