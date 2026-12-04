import "./setup.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../app.js";
import { hashPassword, verifyPassword } from "../utils/password.js";
import { useFakeDb } from "./fakeDb.js";
import { sessionCookie } from "./helpers.js";

const MEMBER = "member@example.fr";
const ADMIN = "admin@example.fr";

describe("tableau de bord personnel", () => {
  test("requires a session and derives identity from the signed cookie", async () => {
    const empty = useFakeDb();
    assert.equal((await request(app).get("/api/v1/dashboard")).status, 401);
    assert.equal(empty.calls.length, 0);

    const state = useFakeDb([
      [/COUNT\(\*\) AS total FROM Activity WHERE us_email = \?/, ([email]) => {
        assert.equal(email, MEMBER);
        return [{ total: 4 }];
      }],
      [/COUNT\(DISTINCT sp_id\)/, ([email]) => {
        assert.equal(email, MEMBER);
        return [{ total: 2 }];
      }],
      [/COUNT\(DISTINCT LEFT\(ac_startDate, 8\)\)/, () => [{ total: 3 }]],
      [/COUNT\(DISTINCT dp\.pr_id\)/, () => [{ total: 1 }]],
      [/INSERT INTO UserAchievement/, () => ({ affectedRows: 1 })],
      [/COUNT\(DISTINCT a\.ac_id\)/, () => [{ sessions: 4, beaches: 2, observations: 5 }]],
      [/AS visits/, () => [{ id: 3, name: "La Marsa", slug: "la-marsa", visits: 3 }]],
      [/AS bathers/, () => [{ id: 7, spot: "La Marsa", dateBegin: "202306011000", dateEnd: "202306011200", bathers: 4 }]],
      [/AS month, COUNT\(\*\) AS sessions/, () => [{ month: "202306", sessions: 2 }]],
      [/FROM UserAchievement WHERE us_email = \?/, () => []],
    ]);
    const res = await request(app).get("/api/v1/dashboard").set("Cookie", sessionCookie(MEMBER));
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.summary, { sessions: 4, beaches: 2, observations: 5 });
    assert.equal(res.body.mostVisited.slug, "la-marsa");
    assert.equal(res.body.recent[0].spot, "La Marsa");
    assert.equal(res.body.achievements.find((item) => item.key === "beach_explorer").unlocked, false);
    assert.ok(state.calls.every((call) => !call.values.includes("someone-else@example.fr")));
  });
});

describe("profil et mot de passe", () => {
  test("updates only the authenticated profile and returns the stored role", async () => {
    const state = useFakeDb([
      [/^UPDATE User SET us_firstname/, ([first, last, email]) => {
        assert.deepEqual([first, last, email], ["Amina", "Ben Ali", MEMBER]);
        return { affectedRows: 1 };
      }],
      [/SELECT us_role FROM User WHERE us_email = \?/, () => [{ us_role: "admin" }]],
    ]);
    const res = await request(app)
      .put("/api/v1/auth/me")
      .set("Cookie", sessionCookie(MEMBER))
      .send({ firstName: " Amina ", lastName: "Ben Ali", email: ADMIN });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.user, { email: MEMBER, firstName: "Amina", lastName: "Ben Ali", role: "admin" });
    assert.equal(state.calls.some((call) => call.values.includes(ADMIN)), false);
  });

  test("requires the current password and stores a new bcrypt hash", async () => {
    const oldHash = await hashPassword("old-password");
    let newHash;
    const state = useFakeDb([
      [/SELECT us_password FROM User WHERE us_email = \?/, ([email]) => {
        assert.equal(email, MEMBER);
        return [{ us_password: oldHash }];
      }],
      [/^UPDATE User SET us_password/, (values) => {
        [newHash] = values;
        return { affectedRows: 1 };
      }],
    ]);
    const wrong = await request(app)
      .put("/api/v1/auth/me/password")
      .set("Cookie", sessionCookie(MEMBER))
      .send({ currentPassword: "wrong-password", newPassword: "new-password", confirmPassword: "new-password" });
    assert.equal(wrong.status, 401);
    assert.equal(state.calls.some((call) => call.sql.startsWith("UPDATE User SET us_password")), false);

    const changed = await request(app)
      .put("/api/v1/auth/me/password")
      .set("Cookie", sessionCookie(MEMBER))
      .send({ currentPassword: "old-password", newPassword: "new-password", confirmPassword: "new-password" });
    assert.equal(changed.status, 200);
    assert.equal(await verifyPassword("new-password", newHash), true);
  });

  test("rejects mismatched new-password confirmation before querying the database", async () => {
    const state = useFakeDb();
    const res = await request(app)
      .put("/api/v1/auth/me/password")
      .set("Cookie", sessionCookie(MEMBER))
      .send({ currentPassword: "old-password", newPassword: "new-password", confirmPassword: "different-password" });
    assert.equal(res.status, 400);
    assert.equal(state.calls.length, 0);
  });
});

describe("authorization and administration", () => {
  test("member sessions cannot access administrator endpoints", async () => {
    const state = useFakeDb([
      [/SELECT us_role FROM User WHERE us_email = \?/, () => [{ us_role: "user" }]],
    ]);
    const res = await request(app)
      .get("/api/v1/admin/overview")
      .set("Cookie", sessionCookie(MEMBER));
    assert.equal(res.status, 403);
    assert.deepEqual(res.body, { code: "FORBIDDEN" });
    assert.equal(state.calls.length, 1);
  });

  test("administrator actions are audited and the last admin cannot be demoted", async () => {
    let audit = null;
    const state = useFakeDb([
      [/SELECT us_role FROM User WHERE us_email = \?/, () => [{ us_role: "admin" }]],
      [/SELECT us_role FROM User WHERE us_email = \? FOR UPDATE/, () => [{ us_role: "admin" }]],
      [/SELECT us_email FROM User WHERE us_role = 'admin' FOR UPDATE/, () => [{ us_email: ADMIN }, { us_email: MEMBER }]],
      [/^INSERT INTO AdminAudit/, (values) => {
        audit = values;
        return { affectedRows: 1 };
      }],
      [/^UPDATE User SET us_role/, () => ({ affectedRows: 1 })],
    ]);
    const res = await request(app)
      .patch("/api/v1/admin/users/role")
      .set("Cookie", sessionCookie(ADMIN))
      .send({ email: MEMBER, role: "user" });
    assert.equal(res.status, 200);
    assert.deepEqual(audit, [ADMIN, "change_user_role", MEMBER, "role=user"]);
    assert.ok(state.calls.some((call) => call.sql.startsWith("UPDATE User SET us_role")));

    const lastAdminDb = useFakeDb([
      [/SELECT us_role FROM User WHERE us_email = \?/, () => [{ us_role: "admin" }]],
      [/SELECT us_role FROM User WHERE us_email = \? FOR UPDATE/, () => [{ us_role: "admin" }]],
      [/SELECT us_email FROM User WHERE us_role = 'admin' FOR UPDATE/, () => [{ us_email: ADMIN }]],
    ]);
    const blocked = await request(app)
      .patch("/api/v1/admin/users/role")
      .set("Cookie", sessionCookie(ADMIN))
      .send({ email: ADMIN, role: "user" });
    assert.equal(blocked.status, 409);
    assert.equal(lastAdminDb.calls.some((call) => call.sql.startsWith("UPDATE User SET us_role")), false);
  });

  test("comment moderation is restricted to admins and records the decision", async () => {
    let audit;
    useFakeDb([
      [/SELECT us_role FROM User WHERE us_email = \?/, () => [{ us_role: "admin" }]],
      [/FROM DetectedProduct WHERE ac_id = \? AND pr_id = \?/, () => [{ ac_id: 7 }]],
      [/^UPDATE DetectedProduct/, () => ({ affectedRows: 1 })],
      [/^INSERT INTO AdminAudit/, (values) => {
        audit = values;
        return { affectedRows: 1 };
      }],
    ]);
    const res = await request(app)
      .patch("/api/v1/admin/comments/7/9")
      .set("Cookie", sessionCookie(ADMIN))
      .send({ status: "publie" });
    assert.equal(res.status, 200);
    assert.deepEqual(audit, [ADMIN, "moderate_comment", "7:9", "status=publie"]);
  });
});
