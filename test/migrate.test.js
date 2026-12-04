import { test } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { migratePasswords } from "../database/migrate_passwords.js";
import { hashPassword } from "../utils/password.js";
import { migrate } from "../database/migrate.js";

test("la migration hache seulement les mots de passe en clair", async () => {
  const alreadyHashed = await hashPassword("deja");
  const users = [
    { us_email: "a@b.fr", us_password: "1234" },
    { us_email: "c@d.fr", us_password: alreadyHashed },
  ];
  const updates = [];
  const fake = {
    async query(sql, values) {
      if (sql.startsWith("SELECT")) return users;
      updates.push(values);
      return { affectedRows: 1 };
    },
  };

  const result = await migratePasswords(fake);

  assert.deepEqual(result, { total: 2, migrated: 1 });
  assert.equal(updates.length, 1);
  const [hash, emailAddr, old] = updates[0];
  assert.equal(emailAddr, "a@b.fr");
  assert.equal(old, "1234");
  assert.ok(await bcrypt.compare("1234", hash));
});

test("la migration de rôles et de contributions est additive et idempotente", async () => {
  const sql = [];
  const fake = {
    async query(statement, values = []) {
      sql.push({ statement, values });
      if (statement.includes("information_schema.COLUMNS")) {
        const missingRole = values[0] === "User" && values[1] === "us_role";
        const legacyAge = values[0] === "User" && values[1] === "us_age";
        return [{ n: missingRole || legacyAge ? 0 : 1 }];
      }
      if (statement.includes("information_schema.TABLES")) {
        return [{ n: ["UserAchievement", "AdminAudit", "FactCheck"].includes(values[0]) ? 0 : 1 }];
      }
      if (statement.includes("information_schema.STATISTICS")) return [{ n: 1 }];
      if (statement.startsWith("SELECT pr_id, pr_category")) {
        return [{ pr_id: 1, pr_category: "detecte" }];
      }
      if (statement.startsWith("SELECT sp_id, sp_name, sp_slug")) return [];
      return { affectedRows: 1 };
    },
  };

  const log = await migrate(fake);
  assert.ok(log.some((entry) => entry.includes("User.us_role")));
  assert.ok(sql.some(({ statement }) => statement.includes("ENUM('user', 'admin') NOT NULL DEFAULT 'user'")));
  assert.ok(sql.some(({ statement }) => statement.includes("CREATE TABLE UserAchievement") && statement.includes("ON DELETE CASCADE")));
  assert.ok(sql.some(({ statement }) => statement.includes("CREATE TABLE AdminAudit")));
  assert.ok(
    sql.some(
      ({ statement }) =>
        statement.includes("CREATE TABLE FactCheck") &&
        statement.includes("REFERENCES User (us_email) ON DELETE CASCADE"),
    ),
  );
  assert.equal(sql.some(({ statement }) => /^\s*(DROP|DELETE\s+FROM|TRUNCATE)\b/i.test(statement)), false);
});
