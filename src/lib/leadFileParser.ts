import type { Lead, ProductType } from "@/types/lms";
import type { UploadedRow } from "@/lib/batchStore";

/** Reads CSV text into rows of cells. Handles quoted cells, commas and line breaks inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some(c => c.trim() !== "")) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some(c => c.trim() !== "")) rows.push(row);
  return rows.map(r => r.map(c => c.trim()));
}

export const SYSTEM_FIELDS = ["Name", "Mobile", "Email", "City", "State", "Pin Code", "Product Type", "Monthly Income", "Loan Amount", "Employment Type", "Company Name", "PAN"] as const;
export type SystemField = (typeof SYSTEM_FIELDS)[number];
export const REQUIRED_FIELDS: SystemField[] = ["Name", "Mobile"];

const FIELD_HINTS: [RegExp, SystemField][] = [
  [/mobile|phone|contact/, "Mobile"],
  [/e-?mail/, "Email"],
  [/company|employer|organisation|organization/, "Company Name"],
  [/employment|occupation|job type/, "Employment Type"],
  [/pin|postal|zip/, "Pin Code"],
  [/city|location|town/, "City"],
  [/state/, "State"],
  [/product|loan type/, "Product Type"],
  [/income|salary/, "Monthly Income"],
  [/amount|requirement|ticket/, "Loan Amount"],
  [/\bpan\b/, "PAN"],
  [/name|customer|applicant/, "Name"],
];

/** Suggests which system field each column of the file holds, from its header. */
export function suggestMapping(headers: string[]): Record<string, SystemField | "__skip"> {
  const used = new Set<SystemField>();
  const out: Record<string, SystemField | "__skip"> = {};
  for (const h of headers) {
    const key = h.toLowerCase();
    const hit = FIELD_HINTS.find(([re, field]) => re.test(key) && !used.has(field));
    if (hit) { out[h] = hit[1]; used.add(hit[1]); } else out[h] = "__skip";
  }
  return out;
}

const PRODUCT_WORDS: [RegExp, ProductType][] = [
  [/property|lap/, "loan_against_property"],
  [/home|housing/, "home_loan"],
  [/business|msme|sme/, "business_loan"],
  [/card/, "credit_card"],
  [/personal|\bpl\b/, "personal_loan"],
];
export const productFromText = (text: string): ProductType | null =>
  PRODUCT_WORDS.find(([re]) => re.test(text.toLowerCase()))?.[1] ?? null;

const employmentFromText = (text: string): Lead["employmentType"] =>
  /business|owner|proprietor/i.test(text) ? "business_owner" : /self/i.test(text) ? "self_employed" : "salaried";

const toNumber = (text: string) => Number(text.replace(/[₹,\s]/g, ""));

export interface RejectedRow { row: number; field: string; reason: string; }
export interface ValidationResult {
  total: number;
  valid: UploadedRow[];
  rejected: RejectedRow[];
  duplicates: number;
}

/**
 * Checks every data row. A row is rejected when the name is missing, the mobile
 * is not a valid 10-digit Indian number, income is not a number, or the mobile
 * repeats inside the file or already belongs to an existing lead.
 */
export function validateRows(
  headers: string[],
  rows: string[][],
  mapping: Record<string, string>,
  defaultProduct: ProductType,
  existingMobiles: Set<string>,
): ValidationResult {
  const col = (field: SystemField) => headers.findIndex(h => mapping[h] === field);
  const idx = Object.fromEntries(SYSTEM_FIELDS.map(f => [f, col(f)])) as Record<SystemField, number>;
  const get = (r: string[], f: SystemField) => (idx[f] >= 0 ? (r[idx[f]] ?? "").trim() : "");

  const seen = new Set<string>();
  const valid: UploadedRow[] = [];
  const rejected: RejectedRow[] = [];
  let duplicates = 0;

  rows.forEach((r, i) => {
    const rowNo = i + 2; // header is row 1
    const name = get(r, "Name");
    const mobile = get(r, "Mobile").replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
    const incomeText = get(r, "Monthly Income");
    const income = incomeText ? toNumber(incomeText) : 0;
    const email = get(r, "Email");

    if (!name) return void rejected.push({ row: rowNo, field: "Name", reason: "Name is missing" });
    if (!mobile) return void rejected.push({ row: rowNo, field: "Mobile", reason: "Mobile number is missing" });
    if (!/^[6-9]\d{9}$/.test(mobile)) return void rejected.push({ row: rowNo, field: "Mobile", reason: `Not a valid 10-digit mobile: ${get(r, "Mobile")}` });
    if (incomeText && (!Number.isFinite(income) || income < 0)) return void rejected.push({ row: rowNo, field: "Monthly Income", reason: `Not a valid amount: ${incomeText}` });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return void rejected.push({ row: rowNo, field: "Email", reason: `Not a valid email: ${email}` });
    if (seen.has(mobile)) { duplicates += 1; return void rejected.push({ row: rowNo, field: "Mobile", reason: "Duplicate of an earlier row in this file" }); }
    if (existingMobiles.has(mobile)) { duplicates += 1; return void rejected.push({ row: rowNo, field: "Mobile", reason: "This mobile number already exists as a lead" }); }
    seen.add(mobile);

    const amountText = get(r, "Loan Amount");
    valid.push({
      name,
      mobile,
      email,
      city: get(r, "City"),
      state: get(r, "State"),
      pinCode: get(r, "Pin Code"),
      productType: productFromText(get(r, "Product Type")) ?? defaultProduct,
      monthlyIncome: income,
      loanAmount: amountText && Number.isFinite(toNumber(amountText)) ? toNumber(amountText) : 0,
      companyName: get(r, "Company Name"),
      employmentType: employmentFromText(get(r, "Employment Type")),
      pan: get(r, "PAN").toUpperCase(),
    });
  });

  return { total: rows.length, valid, rejected, duplicates };
}

export const SAMPLE_CSV = [
  "Full Name,Mobile Number,Email,City,State,Pin Code,Product,Monthly Income,Loan Amount,Employment Type,Company,PAN",
  "Nikhil Bansal,9811456723,nikhil.bansal88@gmail.com,Gurugram,Haryana,122002,Personal Loan,85000,600000,Salaried,Genpact India,AKSPB4521K",
  "Shruti Kulkarni,9822017345,shruti.kulkarni@outlook.com,Pune,Maharashtra,411045,Home Loan,142000,6500000,Salaried,Infosys Ltd,BXKPK7810M",
  "Mohammed Aslam,9700123458,aslam.traders@gmail.com,Hyderabad,Telangana,500081,Business Loan,120000,2500000,Business Owner,Aslam Traders,CQEPA3398D",
  "Pooja Nair,9895012277,pooja.nair91@yahoo.co.in,Kochi,Kerala,682024,Credit Card,54000,150000,Salaried,Apollo Hospitals,DNWPN6612R",
  "Harpreet Singh,9876012340,harpreet.s@gmail.com,Chandigarh,Chandigarh,160022,Personal Loan,72000,450000,Salaried,Bharti Airtel,EGHPS9087F",
  "Ananya Roy,9830456712,ananya.roy@gmail.com,Kolkata,West Bengal,700091,Loan Against Property,165000,7500000,Self Employed,Chartered Accountant (Own Practice),FMRPR2244H",
  "Sandeep Yadav,98110,sandeep.yadav@gmail.com,Noida,Uttar Pradesh,201301,Personal Loan,48000,300000,Salaried,Concentrix India,GZTPY5567J",
  ",9958123409,unknown@gmail.com,New Delhi,Delhi,110019,Personal Loan,60000,400000,Salaried,Tech Mahindra,HLDPX8891C",
  "Ritu Malhotra,9818007766,ritu.malhotra@gmail.com,New Delhi,Delhi,110075,Personal Loan,NA,500000,Salaried,HCL Technologies,JPQPM1123B",
  "Vivek Shetty,9845098123,vivek.shetty@gmail.com,Bengaluru,Karnataka,560102,Home Loan,190000,8000000,Salaried,Wipro Ltd,KRSPS4456N",
  "Nikhil Bansal,9811456723,nikhil.bansal88@gmail.com,Gurugram,Haryana,122002,Personal Loan,85000,600000,Salaried,Genpact India,AKSPB4521K",
  "Farah Siddiqui,9936011245,farah.siddiqui@rediffmail.com,Lucknow,Uttar Pradesh,226010,Personal Loan,66000,350000,Salaried,Kendriya Vidyalaya Sangathan,LTUPS7789P",
].join("\n");
