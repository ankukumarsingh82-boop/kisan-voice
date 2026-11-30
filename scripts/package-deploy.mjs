import { cp, mkdir, rm, access } from "node:fs/promises";
import { resolve } from "node:path";

const output = resolve(".artifacts/app");
await access(".next/standalone/server.js");
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await cp(".next/standalone", output, { recursive: true });
await cp("public", resolve(output, "public"), { recursive: true });
await mkdir(resolve(output, ".next"), { recursive: true });
await cp(".next/static", resolve(output, ".next/static"), { recursive: true });
await cp("db/migrations", resolve(output, "db/migrations"), {
  recursive: true,
});
await access(
  resolve(
    output,
    "node_modules/better-sqlite3/build/Release/better_sqlite3.node",
  ),
);
console.log(
  "Packaged standalone server, native SQLite, assets and migrations in .artifacts/app.",
);
