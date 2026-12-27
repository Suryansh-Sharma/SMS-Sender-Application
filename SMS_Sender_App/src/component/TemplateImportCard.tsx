import { FileExcelOutlined } from "@ant-design/icons";
import { Button, Card, Upload, message } from "antd";
import { useState } from "react";
import * as XLSX from "xlsx";
import { TemplateApiService } from "../service/TemplateApiService";

const normalizeHeader = (key: string) => key.trim().toLowerCase();

const readTemplateRows = (rows: Record<string, unknown>[]) => {
  if (rows.length === 0) {
    throw new Error("The template file has no rows.");
  }

  const headerMap = new Map<string, string>();
  Object.keys(rows[0]).forEach((key) => {
    headerMap.set(normalizeHeader(key), key);
  });

  const required = ["id", "category", "title", "message"];
  for (const name of required) {
    if (!headerMap.has(name)) {
      throw new Error("Template CSV needs columns: id, category, title, message.");
    }
  }

  return rows.map((row) => ({
    id: String(row[headerMap.get("id") as string] ?? "").trim(),
    category: String(row[headerMap.get("category") as string] ?? "").trim(),
    title: String(row[headerMap.get("title") as string] ?? "").trim(),
    message: String(row[headerMap.get("message") as string] ?? "").trim(),
  }));
};

function TemplateImportCard() {
  const [importing, setImporting] = useState(false);

  const handleFile = (file: File) => {
    const reader = new FileReader();
    setImporting(true);
    reader.onload = async (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        // raw:false keeps 19-digit DLT ids as text. Default parsing rounds them.
        const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
          raw: false,
        });
        const rows = readTemplateRows(json);
        const count = await TemplateApiService.importTemplates(rows);
        message.success(`${count} templates imported. Open Send SMS to use them.`);
      } catch (err) {
        message.error(
          err instanceof Error ? err.message : "Unable to import templates.",
        );
      } finally {
        setImporting(false);
      }
    };
    reader.onerror = () => {
      setImporting(false);
      message.error("Could not read the template file.");
    };
    reader.readAsArrayBuffer(file);
    return false;
  };

  return (
    <Card className="rounded-3xl shadow-xl border-0">
      <div className="flex items-center gap-2 mb-4">
        <FileExcelOutlined className="text-slate-500 text-base" />
        <span className="font-semibold text-slate-700 text-sm uppercase tracking-wide">
          SMS Templates
        </span>
      </div>
      <p className="text-sm text-slate-500 mb-4">
        Import a CSV or Excel file with columns id, category, title, and message.
        The id must be the DLT template ID. This replaces the current template
        list.
      </p>
      <Upload
        accept=".csv,.xlsx,.xls"
        beforeUpload={handleFile}
        showUploadList={false}
      >
        <Button type="primary" loading={importing} className="rounded-xl">
          Import templates
        </Button>
      </Upload>
    </Card>
  );
}

export default TemplateImportCard;
