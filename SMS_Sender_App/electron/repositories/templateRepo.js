import { db } from "../db/db.js";

const parseTemplate = (row) => ({
  id: String(row.id),
  category: row.category,
  title: row.title,
  message: row.message,
  variables: row.variables ? JSON.parse(row.variables) : [],
});

export const templateRepo = {
  count: () =>
    db.prepare("SELECT COUNT(*) AS count FROM sms_templates").get().count,

  getAll: () =>
    db
      .prepare(
        "SELECT id, category, title, message, variables FROM sms_templates ORDER BY category, title",
      )
      .all()
      .map(parseTemplate),

  replaceAll: (templates) => {
    const insert = db.prepare(`
      INSERT INTO sms_templates (id, category, title, message, variables)
      VALUES (@id, @category, @title, @message, @variables)
    `);

    const run = db.transaction((rows) => {
      db.prepare("DELETE FROM sms_templates").run();
      for (const row of rows) {
        insert.run({
          id: row.id,
          category: row.category,
          title: row.title,
          message: row.message,
          variables: JSON.stringify(row.variables ?? []),
        });
      }
    });

    run(templates);
  },
};
