const escapeField = (value) => {
  if (value === null || value === undefined) {
    return "";
  }

  const text = String(value);

  if (/[,"\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }

  return text;
};

export const toCsv = (headers, rows) => {
  const allRows = [headers, ...rows];

  const csvRows = allRows.map((row) => row.map(escapeField).join(","));

  const csv = csvRows.join("\r\n");

  return "\uFEFF" + csv;
};
