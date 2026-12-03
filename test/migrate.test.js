import { test } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { migratePasswords } from "../database/migrate_passwords.js";
import { hashPassword } from "../utils/password.js";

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
