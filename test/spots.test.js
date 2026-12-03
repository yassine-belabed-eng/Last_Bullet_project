import { test } from "node:test";
import assert from "node:assert/strict";
import { slugify } from "../utils/slug.js";
import { migrate } from "../database/migrate.js";

test("slugify : même slug pour les variantes d'un même nom", () => {
  const variants = ["Saint-Malo", "saint malo", "SAINT  MALO", " Saint_Malo ", "Saint-Maló"];
  for (const v of variants) {
    assert.equal(slugify(v), "saint-malo", v);
  }
  assert.equal(slugify("Plage de l'Écluse"), "plage-de-l-ecluse");
  assert.equal(slugify("!!!"), "");
});

test("migration : slugs renseignés, doublons signalés sans fusion", async () => {
  const updates = [];
  const fake = {
    async query(sql, values = []) {
      if (sql.includes("information_schema")) return [{ n: 1 }];
      if (sql.startsWith("SELECT pr_id, pr_category"))
        return [{ pr_id: 1, pr_category: "detecte" }];
      if (sql.startsWith("SELECT sp_id, sp_name, sp_slug"))
        return [
          { sp_id: 1, sp_name: "Saint-Malo", sp_slug: null },
          { sp_id: 2, sp_name: "saint malo", sp_slug: null },
          { sp_id: 3, sp_name: "La Seine", sp_slug: "la-seine" },
        ];
      if (sql.startsWith("UPDATE Spot")) {
        updates.push(values);
        return { affectedRows: 1 };
      }
      throw new Error("requête inattendue : " + sql);
    },
  };

  const log = await migrate(fake);

  assert.deepEqual(updates, [["saint-malo", 1]], "seul le spot 1 reçoit le slug");
  assert.ok(log.some((l) => l.includes("spot n°2") && l.includes("doublon")));
});
