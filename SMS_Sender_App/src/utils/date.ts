// The DB stores UTC as "YYYY-MM-DD HH:MM:SS"; show it in Indian time.
export const formatUtcAsIst = (value: string) =>
  new Date(value.replace(" ", "T") + "Z").toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
  });
