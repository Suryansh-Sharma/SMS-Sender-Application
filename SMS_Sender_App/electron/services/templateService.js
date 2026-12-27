import { app } from "electron";
import { readFileSync } from "fs";
import path from "path";
import { templateRepo } from "../repositories/templateRepo.js";

const PLACEHOLDER = /\{([A-Za-z0-9_]+)\}/g;

const seedPath = () =>
  path.join(app.getAppPath(), "src", "data", "Sms_Template.json");

const variablesFromMessage = (message, given) => {
  if (Array.isArray(given) && given.length > 0) {
    return given.map((value) => String(value));
  }
  const found = [];
  const text = String(message ?? "");
  for (const match of text.matchAll(PLACEHOLDER)) {
    if (!found.includes(match[1])) found.push(match[1]);
  }
  return found;
};

const normalizeTemplate = (row) => {
  const id = String(row.id ?? "").trim();
  const category = String(row.category ?? "").trim();
  const title = String(row.title ?? "").trim();
  const message = String(row.message ?? "").trim();

  if (!id || !category || !title || !message) {
    throw new Error("Each template needs id, category, title, and message.");
  }

  return {
    id,
    category,
    title,
    message,
    variables: variablesFromMessage(message, row.variables),
  };
};

export const templateService = {
  getAll: () => templateRepo.getAll(),

  seedIfEmpty: () => {
    if (templateRepo.count() > 0) return;

    const raw = JSON.parse(readFileSync(seedPath(), "utf8"));
    const templates = (raw.templates ?? []).map(normalizeTemplate);
    if (templates.length === 0) {
      throw new Error("Sms_Template.json has no templates to seed.");
    }
    templateRepo.replaceAll(templates);
  },

  importTemplates: (rows) => {
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new Error("The template file has no rows.");
    }

    const templates = rows.map(normalizeTemplate);
    const ids = new Set();
    for (const template of templates) {
      if (ids.has(template.id)) {
        throw new Error(`Duplicate template id: ${template.id}`);
      }
      ids.add(template.id);
    }

    templateRepo.replaceAll(templates);
    return templates.length;
  },
};
