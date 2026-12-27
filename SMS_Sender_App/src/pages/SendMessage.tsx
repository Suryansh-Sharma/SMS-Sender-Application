import {
  CheckCircleFilled,
  FileExcelOutlined,
  SendOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import {
  Button,
  Input,
  Modal,
  Progress,
  Select,
  Tag,
  Upload,
  message,
} from "antd";
import { useEffect, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { LoadingComponent } from "../component/LoadingComponent";
import { useAuth } from "../context/useAuth";
import { SmsSpiApiService } from "../service/SmsApiService";
import { TemplateApiService } from "../service/TemplateApiService";
import type { SmsTemplate } from "../types/template";
type Recipient = {
  id?: number;
  name?: string;
  contact: string;
  class?: string;
};

const { TextArea } = Input;

function SendMessage() {
  const { user } = useAuth();
  const [templates, setTemplates] = useState<SmsTemplate[]>([]);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [messageText, setMessageText] = useState("");
  const [category, setCategory] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState<SmsTemplate | null>(
    null,
  );
  const [templateVars, setTemplateVars] = useState<Record<string, string>>({});
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoading, setLoading] = useState(false);
  const [progress, setProgress] = useState<{
    sent: number;
    total: number;
    successCount: number;
    failedCount: number;
  } | null>(null);
  const sendingRef = useRef(false);

  const addRecipients = (newList: Recipient[]) => {
    const valid: Recipient[] = [];
    const inValid: string[] = [];

    newList.forEach((r) => {
      const cleaned = String(r.contact ?? "").replace(/\D/g, "");
      if (/^[6-9]\d{9}$/.test(cleaned)) {
        valid.push({ ...r, contact: cleaned });
      } else {
        inValid.push(String(r.contact ?? ""));
      }
    });

    setRecipients((prev) => {
      const map = new Map(prev.map((r) => [r.contact, r]));
      valid.forEach((r) => map.set(r.contact, r));
      return Array.from(map.values());
    });

    if (inValid.length > 0) {
      message.warning({
        content: `${inValid.length} invalid contact skipped.`,
        duration: 3,
      });
    }

    return new Set(valid.map((r) => r.contact)).size;
  };

  const readImportedContacts = (rows: Record<string, unknown>[]) => {
    if (rows.length === 0) {
      throw new Error("The file has no contact rows.");
    }

    const headerMap = new Map<string, string>();
    Object.keys(rows[0]).forEach((key) => {
      headerMap.set(key.trim().toLowerCase(), key);
    });

    const phoneHeader = ["mobile", "phone", "contact"].find((name) =>
      headerMap.has(name),
    );
    if (!phoneHeader) {
      throw new Error(
        "No phone column found. Use Mobile, Phone, or Contact.",
      );
    }

    const nameKey = headerMap.get("name");
    const phoneKey = headerMap.get(phoneHeader) as string;

    return rows.map((row) => ({
      name: nameKey && row[nameKey] != null ? String(row[nameKey]) : undefined,
      contact: String(row[phoneKey] ?? ""),
    }));
  };

  const handleFile = (file: File) => {
    const reader = new FileReader();
    setLoading(true);
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
        const contacts = readImportedContacts(json);
        setRecipients([]);
        const imported = addRecipients(contacts);
        if (imported === 0) {
          message.warning("No valid contacts imported.");
        } else {
          message.success(`${imported} contacts imported`);
        }
        setIsModalOpen(false);
      } catch (err) {
        message.error(
          err instanceof Error ? err.message : "Could not import the file.",
        );
      } finally {
        setLoading(false);
      }
    };
    reader.onerror = () => {
      setLoading(false);
      message.error("Could not read the file.");
    };
    reader.readAsArrayBuffer(file);

    return false;
  };

  const categories = [...new Set(templates.map((t) => t.category))];

  useEffect(() => {
    TemplateApiService.getTemplates()
      .then(setTemplates)
      .catch((err) => {
        message.error(
          err instanceof Error ? err.message : "Unable to load templates.",
        );
      });
  }, []);

  // register/cleanup the progress listener once
  useEffect(() => {
    window.api.onSmsProgress((data) => setProgress(data));
    return () => window.api.offSmsProgress();
  }, []);

  let displayMessage = messageText;
  if (selectedTemplate) {
    displayMessage = selectedTemplate.message;
    if (selectedTemplate.variables) {
      selectedTemplate.variables.forEach(v => {
        displayMessage = displayMessage.replace(`{${v}}`, templateVars[v] || `{${v}}`);
      });
    }
  }

  const handleSendMsgBtn = async () => {
    if (!category) {
      message.warning("Please select a category before sending.");
      return;
    }

    let availableCredit: number | undefined;
    try {
      availableCredit = await SmsSpiApiService.getCurrentSmsCredit();
    } catch {
      message.warning(
        "Could not fetch SMS credit. Proceeding without credit check.",
      );
    }

    if (availableCredit !== undefined && availableCredit < totalSms) {
      Modal.error({
        title: "Insufficient SMS Credits",
        content: (
          <div className="space-y-1 mt-2">
            <p>
              Required: <b className="text-red-500">{totalSms} credits</b>
            </p>
            <p>
              Available: <b>{availableCredit} credits</b>
            </p>
            <p className="text-slate-500 text-xs mt-2">
              Please recharge your account before sending.
            </p>
          </div>
        ),
      });
      return;
    }

    Modal.confirm({
      title: "Send Message?",
      content: (
        <div className="space-y-1 mt-1">
          <p>
            Sending to <b>{recipients.length}</b> recipient
            {recipients.length !== 1 ? "s" : ""}
          </p>
          <p>
            Credits required: <b className="text-orange-500">{totalSms}</b>
          </p>
          {availableCredit !== undefined && (
            <p>
              Credits after send:{" "}
              <b className="text-green-600">
                {(availableCredit - totalSms).toFixed(2)}
              </b>
            </p>
          )}
        </div>
      ),
      okText: "Send",
      cancelText: "Cancel",
      okType: "primary",
      onOk: async () => {
        sendingRef.current = true;
        setProgress({
          sent: 0,
          total: recipients.length,
          successCount: 0,
          failedCount: 0,
        });
        try {
          const result = await SmsSpiApiService.sendSms({
            recipients: recipients.map((r) => r.contact),
            message: displayMessage,
            category,
            sentBy: user?.name ?? "Unknown",
            templateId,
          });
          setProgress(null);
          sendingRef.current = false;
          const resultContent = (
            <div className="space-y-1 mt-2">
              <p>
                Total recipients: <b>{result.totalRecipients}</b>
              </p>
              <p>
                Submitted to network:{" "}
                <b className="text-green-600">{result.successCount}</b>
              </p>
              {result.failedCount > 0 && (
                <p>
                  Failed: <b className="text-red-500">{result.failedCount}</b>
                </p>
              )}
              {result.groupId && (
                <p className="text-xs text-slate-400 mt-2">
                  Group ID: {result.groupId}
                </p>
              )}
            </div>
          );
          if (result.campaignStatus === "PARTIAL") {
            Modal.warning({
              title: "Campaign Partially Sent",
              content: resultContent,
            });
          } else {
            Modal.success({
              title: "Campaign Submitted",
              content: resultContent,
            });
          }
          setRecipients([]);
          setMessageText("");
          setCategory("");
          setSelectedTemplate(null);
          setTemplateVars({});
        } catch (err) {
          setProgress(null);
          sendingRef.current = false;
          message.error(err instanceof Error ? err.message : "Failed to send.");
        }
      },
    });
  };

  const charCount = displayMessage.length;
  // GSM-7 basic charset: 160 chars/segment (153 multipart). Unicode: 70 chars/segment (67 multipart).
  const isGsm7 =
    /^[\x20-\x7E\n\r£¥àèéùìòÇØøÅåΔΦΓΛΩΠΨΣΘΞÆæßÉ¤¡ÄÖÑÜ§¿äöñüà]*$/.test(
      displayMessage,
    );
  const singleLimit = isGsm7 ? 160 : 70;
  const multiLimit = isGsm7 ? 153 : 67;
  const smsCount =
    charCount === 0
      ? 1
      : charCount <= singleLimit
        ? 1
        : Math.ceil(charCount / multiLimit);
  const totalSms = recipients.length * smsCount;

  if (isLoading) return <LoadingComponent />;
  return (
    <div className=" bg-white pb-32 pt-10">
      {/* Sleek Top Header */}
      <div className="border-b border-slate-100 sticky top-0 bg-white/80 backdrop-blur-md z-10">
        <div className="max-w-5xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-200">
              <ThunderboltOutlined />
            </div>
            <h1 className="text-xl font-bold text-slate-900">New Campaign</h1>
          </div>
          <Button
            type="text"
            icon={<FileExcelOutlined />}
            onClick={() => setIsModalOpen(true)}
            className="text-blue-600 font-semibold hover:bg-blue-50"
          >
            Import Excel
          </Button>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-10 space-y-12">
        {/* Step 1: Recipients */}
        <section>
          <div className="flex items-center gap-3 mb-6">
            <span className="flex-none w-8 h-8 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center font-bold text-sm">
              {recipients.length > 0 ? (
                <CheckCircleFilled className="text-green-500 text-lg" />
              ) : (
                "01"
              )}
            </span>
            <h2 className="text-xl font-bold text-slate-700">
              Who are we messaging?
            </h2>
          </div>

          <div className="bg-slate-50 rounded-3xl p-6 border border-slate-100">
            <Select
              mode="tags"
              className="w-full text-lg custom-modern-select"
              placeholder="Enter phone numbers manually..."
              onChange={(values) =>
                addRecipients(values.map((v: number) => ({ contact: v })))
              }
            />

            {recipients.length > 0 && (
              <div className="mt-6">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                    Selected List
                  </span>
                  <Button
                    type="link"
                    danger
                    size="small"
                    onClick={() => setRecipients([])}
                  >
                    Clear
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto pr-2">
                  {recipients.map((r) => (
                    <Tag
                      key={r.contact}
                      closable
                      className="bg-white border-none shadow-sm px-3 py-1 rounded-lg text-slate-600 font-medium"
                      onClose={() =>
                        setRecipients((prev) =>
                          prev.filter((x) => x.contact !== r.contact),
                        )
                      }
                    >
                      {r.contact || r.name}
                    </Tag>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Step 2: Templates */}
        <section>
          <div className="flex items-center gap-3 mb-6">
            <span className="flex-none w-8 h-8 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center font-bold text-sm">
              {messageText ? (
                <CheckCircleFilled className="text-green-500 text-lg" />
              ) : (
                "02"
              )}
            </span>
            <h2 className="text-xl font-bold text-slate-700">
              Pick a Template
            </h2>
          </div>

          <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar">
            {templates.map((template) => (
              <div
                key={template.id}
                onClick={() => {
                  setSelectedTemplate(template);
                  setCategory(template.category);
                  setTemplateId(String(template.id));
                  const vars: Record<string, string> = {};
                  if (template.variables) {
                    template.variables.forEach(v => vars[v] = "");
                  }
                  setTemplateVars(vars);
                  setMessageText(template.message);
                }}
                className={`min-w-50 max-w-50 cursor-pointer rounded-2xl border p-4 transition-all active:scale-95 ${
                  selectedTemplate?.id === template.id
                    ? "border-blue-500 bg-blue-50 shadow-md"
                    : "border-slate-100 bg-slate-50 hover:bg-blue-50 hover:border-blue-200"
                }`}
              >
                <h3 className="font-bold text-sm text-slate-800 mb-1 truncate">
                  {template.title}
                </h3>
                <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                  {template.message}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Step 3: Composer */}
        <section>
          <div className="flex items-center gap-3 mb-6">
            <span className="flex-none w-8 h-8 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center font-bold text-sm">
              03
            </span>
            <h2 className="text-xl font-bold text-slate-700">
              Write your message
            </h2>
          </div>

          <div className="mb-4 flex items-center gap-4">
            <Select
              className="w-full"
              placeholder="Select a category..."
              value={category || undefined}
              onChange={(val) => {
                setCategory(val);
                if (!val) {
                   setSelectedTemplate(null);
                   setTemplateId("");
                   setMessageText("");
                }
              }}
              options={categories.map((c) => ({ label: c, value: c }))}
              allowClear
            />
            {selectedTemplate && (
               <Button onClick={() => { setSelectedTemplate(null); setTemplateId(""); setMessageText(""); }} danger>Clear</Button>
            )}
          </div>

          {selectedTemplate && selectedTemplate.variables && selectedTemplate.variables.length > 0 && (
            <div className="mb-4 p-4 bg-blue-50 rounded-2xl border border-blue-100">
              <h3 className="text-sm font-bold text-blue-800 mb-3">Fill Template Variables</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {selectedTemplate.variables.map(v => (
                  <div key={v}>
                    <label className="block text-xs font-semibold text-blue-700 mb-1">{v}</label>
                    <Input
                      value={templateVars[v] || ""}
                      onChange={(e) => setTemplateVars(prev => ({ ...prev, [v]: e.target.value }))}
                      placeholder={`Enter ${v}`}
                      className="rounded-xl"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="relative">
            <TextArea
              rows={8}
              value={displayMessage}
              onChange={(e) => {
                 if (!selectedTemplate) setMessageText(e.target.value);
              }}
              readOnly={!!selectedTemplate}
              placeholder="What's the word?..."
              className={`rounded-3xl border-slate-100 p-6 text-lg transition-all ${
                selectedTemplate ? "bg-slate-100 text-slate-500 cursor-not-allowed border" : "bg-slate-50 focus:bg-white focus:shadow-xl border"
              }`}
            />
            <div className="absolute bottom-4 right-6 flex gap-4 text-[11px] font-bold uppercase tracking-widest text-slate-400">
              <span>{charCount} Chars</span>
              <span>{smsCount} SMS</span>
            </div>
          </div>
        </section>
      </div>

      {/* Floating Global Action Bar */}
      <div className="fixed bottom-8 left-1/2 -translate-x-1/2 w-[calc(100%-3rem)] max-w-2xl z-20">
        <div className="bg-slate-900 rounded-3xl p-4 shadow-2xl flex items-center justify-between border border-slate-800">
          <div className="px-4">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">
              Total Credits
            </div>
            <div className="text-2xl font-black text-white leading-none mt-1">
              {totalSms}{" "}
              <span className="text-xs font-normal text-slate-400 ml-1">
                Credits
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right mr-2 hidden sm:block">
              <div className="text-xs font-bold text-blue-400">
                {recipients.length} Recipients
              </div>
              <div className="text-[10px] text-slate-500">Ready to blast</div>
            </div>
            <Button
              onClick={handleSendMsgBtn}
              type="primary"
              size="large"
              icon={<SendOutlined />}
              disabled={!recipients.length || !displayMessage || !category}
              className="h-14 px-8 rounded-2xl bg-blue-600 hover:bg-blue-500 border-none font-bold text-base shadow-lg shadow-blue-600/20"
            >
              Send Now
            </Button>
          </div>
        </div>
      </div>

      {/* Sending Progress Modal */}
      <Modal
        open={!!progress}
        closable={false}
        footer={null}
        centered
        width={420}
      >
        {progress && (
          <div className="py-4 px-2 text-center">
            <div className="text-lg font-bold text-slate-800 mb-1">
              Sending Campaign…
            </div>
            <p className="text-sm text-slate-500 mb-6">
              Please keep the app open. Do not close.
            </p>
            <Progress
              percent={Math.round((progress.sent / progress.total) * 100)}
              status={progress.sent < progress.total ? "active" : "success"}
              strokeColor="#2563eb"
            />
            <div className="flex justify-around mt-5 text-sm">
              <div>
                <div className="font-bold text-slate-700">
                  {progress.sent} / {progress.total}
                </div>
                <div className="text-xs text-slate-400">Processed</div>
              </div>
              <div>
                <div className="font-bold text-green-600">
                  {progress.successCount}
                </div>
                <div className="text-xs text-slate-400">Sent</div>
              </div>
              <div>
                <div className="font-bold text-red-500">
                  {progress.failedCount}
                </div>
                <div className="text-xs text-slate-400">Failed</div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Modern Excel Modal */}
      <Modal
        title={null}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
        centered
        width={500}
      >
        <div className="text-center py-6 px-2">
          <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4 text-2xl">
            <FileExcelOutlined />
          </div>

          <h2 className="text-xl font-bold mb-2 text-slate-800">
            Import Contacts
          </h2>

          <p className="text-sm text-slate-500 mb-4">
            Upload an Excel file with correct format
          </p>

          {/* Format Guide */}
          <div className="bg-slate-100 rounded-lg p-3 mb-4 text-left text-xs text-slate-600">
            <p className="font-semibold mb-1">Required Columns:</p>
            <p>
              A phone column named <span className="font-medium">Mobile</span>,{" "}
              <span className="font-medium">Phone</span>, or{" "}
              <span className="font-medium">Contact</span>. Extra spaces and
              capital letters are ignored. <span className="font-medium">Name</span>{" "}
              is optional.
            </p>

            <p className="mt-2 text-slate-400">Example:</p>
            <p className="font-mono text-[11px]">
              Mobile (or Phone / Contact) | Name <br />
              9876543210 | John
            </p>
          </div>

          <Upload.Dragger
            accept=".xlsx,.xls,.csv"
            beforeUpload={handleFile}
            showUploadList={false}
            className="rounded-3xl border-2 border-dashed border-slate-200 bg-slate-50"
          >
            <div className="py-6">
              <p className="font-semibold text-slate-700">
                Click or drag Excel or CSV file here
              </p>
              <p className="text-xs text-slate-400 mt-1">
                .xlsx / .xls / .csv • Max 50,000 contacts
              </p>
            </div>
          </Upload.Dragger>
        </div>
      </Modal>
    </div>
  );
}

export default SendMessage;
