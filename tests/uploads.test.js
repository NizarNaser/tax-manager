import { describe, it, expect } from "vitest";
import sharp from "sharp";
import { normalizeUpload, sniffType, MAX_UPLOAD_BYTES, parseEInvoice } from "../lib/uploads";

const png = () => sharp({ create: { width: 20, height: 20, channels: 3, background: "#f00" } }).png().toBuffer();

describe("upload validation (magic bytes, size, re-encoding)", () => {
  it("accepts and re-encodes a real PNG", async () => {
    const r = await normalizeUpload(await png(), "receipt");
    expect(r.mime).toBe("image/png");
    expect(sniffType(r.buffer)).toBe("image/png");
  });
  it("rejects plain text labelled as PNG", async () => {
    await expect(normalizeUpload(Buffer.from("hello, I am not an image"), "receipt")).rejects.toMatchObject({ status: 415 });
  });
  it("rejects SVG", async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    expect(sniffType(svg)).toBe("image/svg+xml");
    await expect(normalizeUpload(svg, "receipt")).rejects.toMatchObject({ status: 415 });
  });
  it("rejects files above 5 MB", async () => {
    await expect(normalizeUpload(Buffer.alloc(MAX_UPLOAD_BYTES + 1, 0xff), "receipt")).rejects.toMatchObject({ status: 413 });
  });
  it("rejects PDFs with JavaScript, accepts plain PDFs", async () => {
    await expect(normalizeUpload(Buffer.from("%PDF-1.7\n/OpenAction << /JS (app.alert(1)) >>"), "receipt")).rejects.toMatchObject({ status: 415 });
    const ok = await normalizeUpload(Buffer.from("%PDF-1.7\n1 0 obj << >> endobj\n%%EOF"), "receipt");
    expect(ok.mime).toBe("application/pdf");
  });
  it("rejects XML with DTD (XXE) and non-invoice XML, accepts UBL invoices", async () => {
    await expect(normalizeUpload(Buffer.from('<?xml version="1.0"?><!DOCTYPE x [<!ENTITY e SYSTEM "file:///etc/passwd">]><Invoice>&e;</Invoice>'), "receipt")).rejects.toMatchObject({ status: 415 });
    await expect(normalizeUpload(Buffer.from("<root/>"), "receipt")).rejects.toMatchObject({ status: 415 });
    const ubl = '<?xml version="1.0"?><ubl:Invoice xmlns:ubl="x" xmlns:cbc="y"><cbc:ID>R-1</cbc:ID><cbc:IssueDate>2026-01-02</cbc:IssueDate><cbc:TaxInclusiveAmount currencyID="EUR">119.00</cbc:TaxInclusiveAmount></ubl:Invoice>';
    const r = await normalizeUpload(Buffer.from(ubl), "receipt");
    expect(r.mime).toBe("application/xml");
    expect(parseEInvoice(ubl)).toMatchObject({ number: "R-1", issueDate: "2026-01-02", gross: "119.00" });
  });
  it("logos must be images", async () => {
    await expect(normalizeUpload(Buffer.from("%PDF-1.7\n"), "logo")).rejects.toMatchObject({ status: 415 });
  });
});
