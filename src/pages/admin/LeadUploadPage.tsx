import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Upload, FileText, CheckCircle, XCircle, AlertTriangle, Download } from "lucide-react";
import { toast } from "sonner";
import { activeLeadSources } from "@/lib/settingsStore";
import { useLmsData } from "@/contexts/LmsDataContext";
import { useRole } from "@/contexts/RoleContext";
import { useAudit, buildActor } from "@/contexts/AuditContext";
import { addBatch } from "@/lib/batchStore";
import { buildCsv, downloadCsv } from "@/lib/csv";
import { parseCsv, productFromText, REQUIRED_FIELDS, SAMPLE_CSV, suggestMapping, SYSTEM_FIELDS, validateRows, type ValidationResult } from "@/lib/leadFileParser";

type Step = "upload" | "details" | "mapping" | "validation" | "done";

const systemFields = SYSTEM_FIELDS;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const productOptions = ["Personal Loan", "Home Loan", "Business Loan", "Credit Card", "Loan Against Property"];

const stepLabels: Record<Exclude<Step, "done">, string> = {
  upload: "Upload",
  details: "Batch Details",
  mapping: "Column Mapping",
  validation: "Validation",
};

const LeadUploadPage = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("upload");
  const [fileName, setFileName] = useState("");
  const [batchName, setBatchName] = useState("");
  const [batchSource, setBatchSource] = useState("");
  const [batchProduct, setBatchProduct] = useState("");
  const [mappings, setMappings] = useState<Record<string, string>>({});
  const [headers, setHeaders] = useState<string[]>([]);
  const [dataRows, setDataRows] = useState<string[][]>([]);
  const [result, setResult] = useState<ValidationResult | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const { leads } = useLmsData();
  const { role } = useRole();
  const { logAudit } = useAudit();
  const existingMobiles = useMemo(() => new Set(leads.map(l => l.mobile)), [leads]);

  const validationResult = {
    total: result?.total ?? 0,
    valid: result?.valid.length ?? 0,
    invalid: (result?.rejected.length ?? 0) - (result?.duplicates ?? 0),
    duplicates: result?.duplicates ?? 0,
  };
  const invalidRows = result?.rejected ?? [];

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!/\.csv$/i.test(file.name)) { toast.error("Please choose a CSV file", { description: "Save your spreadsheet as CSV and upload it again." }); return; }
    if (file.size > MAX_FILE_BYTES) { toast.error("This file is larger than 10 MB", { description: "Split it into smaller files and upload them one by one." }); return; }
    const parsed = parseCsv(await file.text());
    if (parsed.length < 2) { toast.error("No lead rows found", { description: "The file needs a header row followed by at least one lead." }); return; }
    const [head, ...rest] = parsed;
    setHeaders(head);
    setDataRows(rest);
    setMappings(suggestMapping(head));
    setResult(null);
    setFileName(file.name);
    setBatchName(file.name.replace(/\.\w+$/, ""));
    setStep("details");
    toast.success(`${file.name} read`, { description: `${rest.length} rows and ${head.length} columns found` });
  };

  const downloadSample = () => {
    downloadCsv("RupeeQ_lead_upload_sample", SAMPLE_CSV);
    toast.success("Sample file downloaded");
  };

  const handleDetailsNext = () => {
    if (!batchName.trim()) { toast.error("Enter a batch name"); return; }
    if (!batchSource) { toast.error("Select a source"); return; }
    if (!batchProduct) { toast.error("Select a default product"); return; }
    setStep("mapping");
  };

  const handleMapping = (col: string, sysField: string) => {
    setMappings(prev => ({ ...prev, [col]: sysField }));
  };

  const handleValidate = () => {
    const mapped = new Set(Object.values(mappings));
    const missing = REQUIRED_FIELDS.filter(f => !mapped.has(f));
    if (missing.length) { toast.error(`Map a column to ${missing.join(" and ")}`, { description: "These fields are required for every lead." }); return; }
    const outcome = validateRows(headers, dataRows, mappings, productFromText(batchProduct) ?? "personal_loan", existingMobiles);
    setResult(outcome);
    setStep("validation");
    toast.info("Validation complete", { description: `${outcome.valid.length} valid · ${outcome.rejected.length} rejected` });
  };

  const handleIngest = () => {
    if (!result || result.valid.length === 0) { toast.error("There are no valid rows to add"); return; }
    const actor = buildActor(role);
    const batch = addBatch({
      name: batchName.trim(),
      fileName,
      source: batchSource,
      product: batchProduct,
      uploadedBy: actor.actorName,
      total: result.total,
      valid: result.valid.length,
      rejected: result.rejected.length,
      rows: result.valid,
    });
    logAudit({ ...actor, action: "batch_upload", entityType: "batch", entityId: batch.id, entityLabel: batch.name, after: { file: fileName, rows: result.total, valid: result.valid.length, rejected: result.rejected.length, source: batchSource } });
    setStep("done");
    toast.success(`${result.valid.length} leads added to batch "${batchName}"`, { description: "Awaiting allocation" });
  };

  const downloadRejected = () => {
    if (!invalidRows.length) { toast.info("No rejected rows in this file"); return; }
    downloadCsv(
      `${batchName || "upload"}_rejected_rows`,
      buildCsv([
        { key: "row", label: "Row", value: (r: (typeof invalidRows)[number]) => r.row },
        { key: "field", label: "Field", value: r => r.field },
        { key: "reason", label: "Reason", value: r => r.reason },
      ], invalidRows),
    );
    toast.success("Rejected rows downloaded");
  };

  const resetAll = () => {
    setStep("upload");
    setFileName("");
    setBatchName("");
    setBatchSource("");
    setBatchProduct("");
    setHeaders([]);
    setDataRows([]);
    setResult(null);
  };

  if (step === "done") {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Lead Upload</h1>
          <p className="text-muted-foreground text-sm">Upload a CSV file, check it, and add the valid leads</p>
        </div>
        <Card>
          <CardContent className="p-12 text-center space-y-4">
            <CheckCircle className="h-16 w-16 text-success mx-auto" />
            <h2 className="text-xl font-semibold">Upload Complete</h2>
            <p className="text-muted-foreground">{validationResult.valid} leads added to batch "{batchName}"</p>
            <p className="text-sm text-muted-foreground">Source: <Badge variant="outline">{batchSource}</Badge> · Product: <Badge variant="outline">{batchProduct}</Badge> · Status: <Badge>Awaiting Allocation</Badge></p>
            <div className="flex gap-2 justify-center">
              <Button onClick={resetAll}>Upload Another File</Button>
              <Button variant="outline" onClick={() => navigate("/admin/allocation")}>Go to Allocation</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const stepKeys: Exclude<Step, "done">[] = ["upload", "details", "mapping", "validation"];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Lead Upload</h1>
        <p className="text-muted-foreground text-sm">Upload a CSV file, check it, and add the valid leads</p>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        {stepKeys.map((s, i) => {
          const isCurrent = step === s;
          const isPast = stepKeys.indexOf(step) > i;
          return (
            <div key={s} className={`flex items-center gap-1.5 whitespace-nowrap ${isCurrent ? "font-semibold text-primary" : isPast ? "text-success" : "text-muted-foreground"}`}>
              <span className="h-6 w-6 shrink-0 rounded-full border border-current flex items-center justify-center text-xs">{i + 1}</span>
              {stepLabels[s]}
            </div>
          );
        })}
      </div>

      {step === "upload" && (
        <Card>
          <CardHeader><CardTitle className="text-base">Upload file (CSV)</CardTitle></CardHeader>
          <CardContent>
            <div className="border-2 border-dashed border-border rounded-lg p-6 sm:p-12 text-center">
              <Upload className="h-10 w-10 text-muted-foreground mx-auto mb-4" />
              <p className="text-sm text-muted-foreground mb-2">Choose a CSV file with one lead per row</p>
              <div className="flex flex-col sm:flex-row gap-2 justify-center mt-2">
                <input ref={fileInput} type="file" accept=".csv,text/csv" className="hidden" aria-label="Lead file" onChange={e => { void handleFile(e.target.files?.[0]); e.target.value = ""; }} />
                <Button onClick={() => fileInput.current?.click()}>
                  <FileText className="h-4 w-4 mr-1" /> Browse Files
                </Button>
                <Button variant="outline" onClick={downloadSample}>
                  <Download className="h-4 w-4 mr-1" /> Download Sample CSV
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-3">Maximum file size 10 MB. Required columns: Name and Mobile.</p>
            </div>
          </CardContent>
        </Card>
      )}

      {step === "details" && (
        <Card>
          <CardHeader><CardTitle className="text-base">Batch Details — {fileName}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">Name this batch, select the lead source and default product before mapping columns.</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label>Batch Name</Label>
                <Input value={batchName} onChange={e => setBatchName(e.target.value)} placeholder="e.g. RupeeQ_PL_GoogleAds_Dec18" />
              </div>
              <div>
                <Label>Lead Source</Label>
                <Select value={batchSource} onValueChange={setBatchSource}>
                  <SelectTrigger><SelectValue placeholder="Select source" /></SelectTrigger>
                  <SelectContent>
                    {activeLeadSources().map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Default Product</Label>
                <Select value={batchProduct} onValueChange={setBatchProduct}>
                  <SelectTrigger><SelectValue placeholder="Select product" /></SelectTrigger>
                  <SelectContent>
                    {productOptions.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">If the file has a "Product Type" column, per-lead values will override the default product.</p>
            <div className="flex gap-2">
              <Button onClick={handleDetailsNext}>Next: Map Columns</Button>
              <Button variant="outline" onClick={resetAll}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === "mapping" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Column Mapping — {batchName}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">Map your uploaded columns to system fields. Unmapped columns will be ignored.</p>
            <div className="w-full overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Uploaded Column</TableHead>
                  <TableHead>System Field</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {headers.map(col => (
                  <TableRow key={col}>
                    <TableCell className="font-medium">{col}</TableCell>
                    <TableCell>
                      <Select value={mappings[col] || ""} onValueChange={v => handleMapping(col, v)}>
                        <SelectTrigger className="w-48"><SelectValue placeholder="Select field" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__skip">— Skip —</SelectItem>
                          {systemFields.map(sf => <SelectItem key={sf} value={sf}>{sf}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      {mappings[col] && mappings[col] !== "__skip" ? (
                        <Badge variant="success" className="text-[10px]">Mapped</Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px]">Unmapped</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
            <div className="flex gap-2">
              <Button onClick={handleValidate}>Validate Data</Button>
              <Button variant="outline" onClick={() => setStep("details")}>Back</Button>
              <Button variant="ghost" onClick={resetAll}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === "validation" && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card><CardContent className="p-4 text-center">
              <div className="text-2xl font-semibold tracking-tight">{validationResult.total}</div>
              <div className="text-xs text-muted-foreground">Total Rows</div>
            </CardContent></Card>
            <Card><CardContent className="p-4 text-center">
              <CheckCircle className="h-5 w-5 text-success mx-auto mb-1" />
              <div className="text-2xl font-semibold tracking-tight text-success">{validationResult.valid}</div>
              <div className="text-xs text-muted-foreground">Valid</div>
            </CardContent></Card>
            <Card><CardContent className="p-4 text-center">
              <XCircle className="h-5 w-5 text-destructive mx-auto mb-1" />
              <div className="text-2xl font-semibold tracking-tight text-destructive">{validationResult.invalid}</div>
              <div className="text-xs text-muted-foreground">Invalid</div>
            </CardContent></Card>
            <Card><CardContent className="p-4 text-center">
              <AlertTriangle className="h-5 w-5 text-warning mx-auto mb-1" />
              <div className="text-2xl font-semibold tracking-tight text-warning">{validationResult.duplicates}</div>
              <div className="text-xs text-muted-foreground">Duplicates</div>
            </CardContent></Card>
          </div>

          <Card>
            <CardHeader><CardTitle className="text-base">Rejected Rows — Batch: {batchName}</CardTitle></CardHeader>
            <CardContent className="p-0">
              <div className="w-full overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Row #</TableHead>
                    <TableHead>Field</TableHead>
                    <TableHead>Reason</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invalidRows.map((r, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-medium">{r.row}</TableCell>
                      <TableCell><Badge variant="outline" className="text-[10px]">{r.field}</Badge></TableCell>
                      <TableCell className="text-sm text-muted-foreground">{r.reason}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-2">
            <Button onClick={handleIngest}>
              <CheckCircle className="h-4 w-4 mr-1" /> Add {validationResult.valid} valid leads
            </Button>
            <Button variant="outline" onClick={downloadRejected}>
              <Download className="h-4 w-4 mr-1" /> Download Rejected Rows
            </Button>
            <Button variant="ghost" onClick={resetAll}>Cancel Upload</Button>
          </div>
        </>
      )}
    </div>
  );
};

export default LeadUploadPage;
