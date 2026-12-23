import { describe, expect, it } from "vitest";
import { parseCsv, SAMPLE_CSV, suggestMapping, validateRows } from "@/lib/leadFileParser";

const run = (csv: string, existing: string[] = []) => {
  const [headers, ...rows] = parseCsv(csv);
  return validateRows(headers, rows, suggestMapping(headers), "personal_loan", new Set(existing));
};

describe("lead file validation", () => {
  it("accepts a complete row and reads its product", () => {
    const r = run("Name,Mobile,Product\nAsha Rao,9811456723,Home Loan");
    expect(r.valid).toHaveLength(1);
    expect(r.valid[0].productType).toBe("home_loan");
  });

  it("rejects a row without a name", () => {
    expect(run("Name,Mobile\n,9811456723").rejected[0].field).toBe("Name");
  });

  it("rejects a mobile that is not a 10-digit Indian number", () => {
    const r = run("Name,Mobile\nAsha Rao,98110\nRavi Jain,5811456723");
    expect(r.valid).toHaveLength(0);
    expect(r.rejected).toHaveLength(2);
  });

  it("rejects a repeated mobile inside the file and one that already exists as a lead", () => {
    const r = run("Name,Mobile\nAsha Rao,9811456723\nAsha R,9811456723\nRavi Jain,9822017345", ["9822017345"]);
    expect(r.valid).toHaveLength(1);
    expect(r.duplicates).toBe(2);
  });

  it("rejects income that is not a number", () => {
    expect(run("Name,Mobile,Monthly Income\nAsha Rao,9811456723,NA").rejected[0].field).toBe("Monthly Income");
  });

  it("uses the default product when the file has none", () => {
    expect(run("Name,Mobile\nAsha Rao,9811456723").valid[0].productType).toBe("personal_loan");
  });

  it("reads the sample file as 8 valid and 4 rejected rows", () => {
    const r = run(SAMPLE_CSV);
    expect(r.total).toBe(12);
    expect(r.valid).toHaveLength(8);
    expect(r.rejected).toHaveLength(4);
  });
});
