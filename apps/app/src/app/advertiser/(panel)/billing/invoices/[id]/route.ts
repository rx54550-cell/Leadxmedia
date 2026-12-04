import { getSession } from "@/server/auth";
import { getAdvertiserInvoice } from "@/server/advertiser";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ascii = (value: string) => value.replace(/[^\x20-\x7E]/g, "?");
const escape = (value: string) =>
  ascii(value).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

type Line = { text: string; size: number; bold?: boolean; gap?: number };

/**
 * Minimal hand-built PDF. No PDF dependency is installed and none is added: the
 * invoice is a single Helvetica page with ASCII-only text, a standard font
 * resource, and a computed xref table.
 */
function buildPdf(lines: Line[]) {
  let y = 736;
  const content: string[] = [];
  for (const line of lines) {
    content.push(`BT /${line.bold ? "F2" : "F1"} ${line.size} Tf 72 ${y} Td (${escape(line.text)}) Tj ET`);
    y -= line.gap ?? 18;
  }
  content.push("BT /F1 9 Tf 72 96 Td (This receipt is issued by LeadXMedia. Keep it for your records.) Tj ET");
  const stream = content.join("\n");

  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (const offset of offsets) {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return pdf;
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });
  if (session.user.role !== "ADVERTISER" && session.user.role !== "ADMIN") {
    return new Response("Forbidden", { status: 403 });
  }

  const { id } = await params;
  const invoice = await getAdvertiserInvoice(session.user.id, id);
  if (!invoice) return new Response("Invoice not found", { status: 404 });

  const created = invoice.createdAt ? new Date(invoice.createdAt) : new Date();
  const date = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(created);

  const status =
    invoice.status === "PAID"
      ? "PAID - credited to balance"
      : invoice.status === "FAILED"
        ? "FAILED - not credited"
        : "PENDING - awaiting finance verification";

  const pdf = buildPdf([
    { text: "LeadXMedia", size: 22, bold: true, gap: 26 },
    { text: "Advertiser deposit invoice", size: 13, bold: true, gap: 30 },
    { text: `Invoice: ${invoice.number}`, size: 11, gap: 20 },
    { text: `Date: ${date}`, size: 11, gap: 20 },
    { text: `Status: ${status}`, size: 11, gap: 20 },
    { text: `Payment method: ${invoice.method}`, size: 11, gap: 20 },
    { text: `Transaction ID: ${invoice.txnId}`, size: 11, gap: 20 },
    { text: `Amount: $${invoice.amount.toFixed(2)} USD`, size: 14, bold: true, gap: 34 },
    {
      text: "Deposits are credited only after the transaction is confirmed by finance.",
      size: 10,
      gap: 16,
    },
    {
      text: "Campaign budgets are reserved from available balance into escrow at submission.",
      size: 10,
      gap: 16,
    },
  ]);

  return new Response(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${invoice.number}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
