import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { ReceiptDesignConfig } from "@/types";

export interface InvoicePdfItem {
  name: string;
  category?: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  date?: string;
}

export interface InvoicePdfData {
  title?: string;
  referenceNumber: string;
  bookingNumber?: string;
  issueDate?: string | Date;

  // Hotel info
  hotelName?: string;
  tagline?: string;
  address?: string;
  phone?: string;
  email?: string;
  gstin?: string;
  panNumber?: string;
  state?: string;
  stateCode?: string;
  logoUrl?: string;

  // Guest details
  guestName: string;
  guestMobile?: string;
  guestCity?: string;

  // Stay details
  roomNumber: string;
  roomType: string;
  checkInDate: string;
  checkOutDate: string;
  checkInTime?: string;
  checkOutTime?: string;
  numberOfNights: number;
  roomRatePerNight: number;
  roomCharges: number;

  // Additional items
  items?: InvoicePdfItem[];

  // Financials
  subtotal: number;
  discountAmount?: number;
  billingMode?: "WITH_GST" | "WITHOUT_GST";
  taxPercentage?: number;
  taxAmount?: number;
  totalAmount: number;
  totalPaid: number;
  balanceAmount: number;
  isFullySettled?: boolean;

  // Footer & terms
  termsAndConditions?: string | string[];
  signatoryTitle?: string;
  signatoryDepartment?: string;
  signatoryText?: string;
  thankYouMessage?: string;
}

/**
 * Standardizes currency formatting to 'Rs. X,XXX.XX' (avoiding broken Unicode Rupee symbol in standard PDF fonts).
 */
function formatCurrency(amount?: number | null): string {
  const num = Number(amount || 0);
  return `Rs. ${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Formats date into clean readable English (e.g., '30 Nov 2026').
 */
function formatDateClean(dateStr?: string | Date | null): string {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return String(dateStr);
  }
}

/**
 * Loads an image from a URL or public path and converts it into a Base64 data URL.
 */
async function loadBase64Image(url: string): Promise<string | null> {
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) return null;
    const blob = await res.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/**
 * Generates an official, luxury Hotel Radha Palace A4 PDF bill & receipt document.
 */
export async function generateInvoicePdfDoc(
  data: InvoicePdfData,
  config?: ReceiptDesignConfig
): Promise<jsPDF> {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const hotelName = data.hotelName || config?.hotelName || "Hotel Radha Palace";
  const tagline = data.tagline || config?.tagline || "Boutique Luxury Hospitality Management • Official Stay Folio";
  const address = data.address || config?.address || "100 Beach Road, Civil Lines";
  const phone = data.phone || config?.phone || "+91 98765 43210";
  const email = data.email || config?.email || "info@hotelradhapalace.com";
  const gstin = data.gstin || config?.gstin || "";
  const panNumber = data.panNumber || config?.panNumber || "";
  const state = data.state || config?.state || "Delhi";
  const stateCode = data.stateCode || config?.stateCode || "07";

  const isNonGst =
    data.billingMode === "WITHOUT_GST" ||
    (data.billingMode !== "WITH_GST" && (data.taxPercentage === 0 || !data.taxPercentage));

  const docTitle =
    data.title ||
    (isNonGst ? "OFFICIAL GUEST STAY FOLIO & BILL" : "TAX INVOICE & STAY RECEIPT");

  // Primary Theme Colors (Clean Luxury Palette)
  const primaryBurgundy: [number, number, number] = [89, 40, 58]; // #59283A
  const accentGold: [number, number, number] = [196, 160, 106]; // #C4A06A
  const darkText: [number, number, number] = [30, 41, 59]; // #1E293B
  const slateText: [number, number, number] = [100, 116, 139]; // #64748B
  const lightBg: [number, number, number] = [248, 250, 252]; // #F8FAFC
  const borderGray: [number, number, number] = [226, 232, 240]; // #E2E8F0
  const emeraldGreen: [number, number, number] = [5, 150, 105]; // #059669
  const roseRed: [number, number, number] = [220, 38, 38]; // #DC2626

  // 1. Top Decorative Accent Stripe
  doc.setFillColor(...primaryBurgundy);
  doc.rect(0, 0, 210, 4, "F");

  let currentY = 11;

  // 2. Hotel Logo
  const logoUrl = config?.logoUrl && config.logoUrl.trim().length > 0 ? config.logoUrl : "/radha-krishna-logo.jpg";
  let logoLoaded = false;
  try {
    const base64Logo = await loadBase64Image(logoUrl);
    if (base64Logo) {
      doc.setFillColor(245, 240, 234);
      doc.roundedRect(15, currentY, 19, 19, 2, 2, "F");
      doc.addImage(base64Logo, "JPEG", 15, currentY, 19, 19);
      logoLoaded = true;
    }
  } catch {
    logoLoaded = false;
  }

  const textStartX = logoLoaded ? 38 : 15;
  const leftMaxContentWidth = 85; // Strict boundary to prevent ANY overlap with right badge / reference

  // 3. Header: Hotel Details (Left Side)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(...primaryBurgundy);
  doc.text(hotelName, textStartX, currentY + 4.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...slateText);
  doc.text(tagline, textStartX, currentY + 9, { maxWidth: leftMaxContentWidth });

  doc.setFontSize(7);
  doc.setTextColor(...darkText);
  doc.text(address, textStartX, currentY + 13.5, { maxWidth: leftMaxContentWidth });

  doc.setTextColor(...slateText);
  doc.text(`Tel: ${phone}  |  Email: ${email}`, textStartX, currentY + 17.5, { maxWidth: leftMaxContentWidth });

  let taxLine = `State: ${state} (${stateCode})`;
  if (!isNonGst && gstin) taxLine = `GSTIN: ${gstin}  |  ${taxLine}`;
  if (!isNonGst && panNumber) taxLine += `  |  PAN: ${panNumber}`;
  doc.text(taxLine, textStartX, currentY + 21.5, { maxWidth: leftMaxContentWidth });

  // 4. Header: Right-Side Document Badge & Reference
  const badgeWidth = 62;
  const badgeX = 195 - badgeWidth; // x = 133 to 195

  // Title Badge
  doc.setFillColor(...primaryBurgundy);
  doc.roundedRect(badgeX, currentY, badgeWidth, 6.5, 1.5, 1.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(255, 255, 255);
  doc.text(docTitle, badgeX + badgeWidth / 2, currentY + 4.3, { align: "center" });

  // Reference label & Number
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(...slateText);
  doc.text("REFERENCE / BILL #", 195, currentY + 11, { align: "right" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...accentGold);
  doc.text(data.referenceNumber, 195, currentY + 15.5, { align: "right" });

  // Issue date & Booking ref
  const issueDateStr = data.issueDate
    ? new Date(data.issueDate).toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" })
    : new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(...slateText);
  doc.text(`Issue Date: ${issueDateStr}`, 195, currentY + 19.5, { align: "right" });
  if (data.bookingNumber) {
    doc.text(`Booking Ref: ${data.bookingNumber}`, 195, currentY + 23, { align: "right" });
  }

  // 5. Divider Line
  currentY = 38;
  doc.setDrawColor(...primaryBurgundy);
  doc.setLineWidth(0.5);
  doc.line(15, currentY, 195, currentY);

  currentY += 4;

  // 6. Guest & Stay Profile Box (4 Clean Columns)
  const boxHeight = 25;
  doc.setFillColor(...lightBg);
  doc.setDrawColor(...borderGray);
  doc.setLineWidth(0.3);
  doc.roundedRect(15, currentY, 180, boxHeight, 2, 2, "FD");

  const colWidth = 180 / 4;
  const col1X = 18;
  const col2X = 15 + colWidth + 3;
  const col3X = 15 + colWidth * 2 + 3;
  const col4X = 15 + colWidth * 3 + 3;

  // Column 1: Guest Details
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(...slateText);
  doc.text("GUEST DETAILS", col1X, currentY + 4.5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...darkText);
  doc.text(data.guestName || "Guest", col1X, currentY + 9.5, { maxWidth: 38 });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...slateText);
  if (data.guestMobile) {
    doc.text(data.guestMobile, col1X, currentY + 14);
  }
  if (data.guestCity) {
    doc.text(data.guestCity, col1X, currentY + 18, { maxWidth: 38 });
  }

  // Column 2: Room Accommodated
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(...slateText);
  doc.text("ROOM ACCOMMODATED", col2X, currentY + 4.5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...primaryBurgundy);
  doc.text(`Room ${data.roomNumber}`, col2X, currentY + 9.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...darkText);
  doc.text(data.roomType, col2X, currentY + 14, { maxWidth: 38 });

  doc.setFontSize(7);
  doc.setTextColor(...slateText);
  doc.text(`Rate: ${formatCurrency(data.roomRatePerNight)}/night`, col2X, currentY + 18);

  // Column 3: Stay Period
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(...slateText);
  doc.text("STAY PERIOD", col3X, currentY + 4.5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...darkText);
  doc.text(`${data.numberOfNights} ${data.numberOfNights === 1 ? "Night" : "Nights"}`, col3X, currentY + 9.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...slateText);
  const stayDateRange = `${formatDateClean(data.checkInDate)} to ${formatDateClean(data.checkOutDate)}`;
  doc.text(stayDateRange, col3X, currentY + 14);

  const inTime = data.checkInTime || config?.checkInTime || "12:00 PM";
  const outTime = data.checkOutTime || config?.checkOutTime || "11:00 AM";
  doc.setFontSize(6.5);
  doc.text(`In: ${inTime} | Out: ${outTime}`, col3X, currentY + 18);

  // Column 4: Settlement Status
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(...slateText);
  doc.text("SETTLEMENT STATUS", col4X, currentY + 4.5);

  const isSettled = data.isFullySettled || Number(data.balanceAmount) <= 0;
  if (isSettled) {
    doc.setFillColor(236, 253, 245); // emerald-50
    doc.setDrawColor(...emeraldGreen);
    doc.roundedRect(col4X, currentY + 7, 38, 7, 1.5, 1.5, "FD");

    // Clean vector bullet dot
    doc.setFillColor(...emeraldGreen);
    doc.circle(col4X + 4.5, currentY + 10.5, 1.2, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...emeraldGreen);
    doc.text("Settled / Paid", col4X + 8, currentY + 11.7);
  } else {
    doc.setFillColor(254, 242, 242); // rose-50
    doc.setDrawColor(...roseRed);
    doc.roundedRect(col4X, currentY + 7, 38, 7, 1.5, 1.5, "FD");

    // Clean vector bullet dot
    doc.setFillColor(...roseRed);
    doc.circle(col4X + 4.5, currentY + 10.5, 1.2, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(...roseRed);
    doc.text(`Due: ${formatCurrency(data.balanceAmount)}`, col4X + 8, currentY + 11.7);
  }

  currentY += boxHeight + 5;

  // 7. Charges & Tariff Table
  const tableRows: string[][] = [];

  // Primary room accommodation row
  tableRows.push([
    `Room Accommodation — Room ${data.roomNumber}\n${data.roomType} (${formatDateClean(data.checkInDate)} to ${formatDateClean(data.checkOutDate)})`,
    `${data.numberOfNights}`,
    formatCurrency(data.roomRatePerNight),
    formatCurrency(data.roomCharges),
  ]);

  // Additional items or service charges
  if (data.items && data.items.length > 0) {
    for (const it of data.items) {
      const extraDesc = it.category ? `${it.name} (${it.category})` : it.name;
      const dateInfo = it.date ? `\nDate: ${it.date}` : "";
      tableRows.push([
        `${extraDesc}${dateInfo}`,
        `${it.quantity}`,
        formatCurrency(it.unitPrice),
        formatCurrency(it.totalAmount),
      ]);
    }
  }

  autoTable(doc, {
    startY: currentY,
    head: [["DESCRIPTION / ITEM PARTICULARS", "NIGHTS / QTY", "UNIT RATE (Rs.)", "TAXABLE AMOUNT (Rs.)"]],
    body: tableRows,
    theme: "plain",
    headStyles: {
      fillColor: primaryBurgundy,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7.5,
      halign: "left",
      cellPadding: 2.5,
    },
    columnStyles: {
      0: { cellWidth: 92 },
      1: { cellWidth: 26, halign: "center" },
      2: { cellWidth: 31, halign: "right" },
      3: { cellWidth: 31, halign: "right", fontStyle: "bold" },
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: darkText,
      cellPadding: 2.5,
      lineColor: borderGray,
      lineWidth: 0.2,
    },
    alternateRowStyles: {
      fillColor: [250, 250, 250],
    },
    margin: { left: 15, right: 15 },
  });

  const finalTableY = (doc as any).lastAutoTable.finalY + 5;
  currentY = finalTableY;

  // 8. Totals & Tax Breakdown Section
  const leftBoxWidth = 86;
  const rightBoxWidth = 88;
  const leftBoxX = 15;
  const rightBoxX = 195 - rightBoxWidth;

  // Left Box: Charges Breakdown
  doc.setFillColor(...lightBg);
  doc.setDrawColor(...borderGray);
  doc.setLineWidth(0.3);
  doc.roundedRect(leftBoxX, currentY, leftBoxWidth, 29, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(...slateText);
  doc.text("CHARGES BREAKDOWN SUMMARY", leftBoxX + 4, currentY + 5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...darkText);
  doc.text("Room Tariff Charges:", leftBoxX + 4, currentY + 11.5);
  doc.text(formatCurrency(data.roomCharges), leftBoxX + leftBoxWidth - 4, currentY + 11.5, { align: "right" });

  const extraTotal = data.items?.reduce((sum, item) => sum + Number(item.totalAmount || 0), 0) || 0;
  if (extraTotal > 0) {
    doc.text("Items & Extra Services:", leftBoxX + 4, currentY + 16.5);
    doc.text(formatCurrency(extraTotal), leftBoxX + leftBoxWidth - 4, currentY + 16.5, { align: "right" });
  }

  doc.setDrawColor(...borderGray);
  doc.line(leftBoxX + 4, currentY + 20.5, leftBoxX + leftBoxWidth - 4, currentY + 20.5);
  doc.setFontSize(7);
  doc.setTextColor(...slateText);
  doc.text("Total Stay Duration:", leftBoxX + 4, currentY + 25.5);
  doc.text(`${data.numberOfNights} Nights`, leftBoxX + leftBoxWidth - 4, currentY + 25.5, { align: "right" });

  // Right Box: Totals & Tax Calculations
  const taxPct = data.taxPercentage || 0;
  const taxAmt = data.taxAmount || 0;
  const halfRate = Math.round((taxPct / 2) * 100) / 100;
  const halfTax = Math.round((taxAmt / 2) * 100) / 100;
  const rightBoxHeight = isNonGst ? 37 : 49;

  doc.setFillColor(...lightBg);
  doc.setDrawColor(...borderGray);
  doc.setLineWidth(0.3);
  doc.roundedRect(rightBoxX, currentY, rightBoxWidth, rightBoxHeight, 2, 2, "FD");

  let rightY = currentY + 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...slateText);
  doc.text("Subtotal (Tariff + Services):", rightBoxX + 4, rightY);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...darkText);
  doc.text(formatCurrency(data.subtotal), rightBoxX + rightBoxWidth - 4, rightY, { align: "right" });
  rightY += 5;

  if (data.discountAmount && data.discountAmount > 0) {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...emeraldGreen);
    doc.text("Promotional Discount:", rightBoxX + 4, rightY);
    doc.text(`-${formatCurrency(data.discountAmount)}`, rightBoxX + rightBoxWidth - 4, rightY, { align: "right" });
    rightY += 5;
  }

  if (!isNonGst) {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...slateText);
    doc.text(`CGST (${halfRate}%):`, rightBoxX + 4, rightY);
    doc.text(formatCurrency(halfTax), rightBoxX + rightBoxWidth - 4, rightY, { align: "right" });
    rightY += 4.5;

    doc.text(`SGST (${halfRate}%):`, rightBoxX + 4, rightY);
    doc.text(formatCurrency(halfTax), rightBoxX + rightBoxWidth - 4, rightY, { align: "right" });
    rightY += 4.5;

    doc.setFont("helvetica", "bold");
    doc.setTextColor(...darkText);
    doc.text(`Total GST (${taxPct}%):`, rightBoxX + 4, rightY);
    doc.text(formatCurrency(taxAmt), rightBoxX + rightBoxWidth - 4, rightY, { align: "right" });
    rightY += 5;
  }

  // Divider
  doc.setDrawColor(...borderGray);
  doc.line(rightBoxX + 4, rightY - 1, rightBoxX + rightBoxWidth - 4, rightY - 1);

  // Final Bill Amount
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...primaryBurgundy);
  doc.text("Final Bill Amount:", rightBoxX + 4, rightY + 3.5);
  doc.text(formatCurrency(data.totalAmount), rightBoxX + rightBoxWidth - 4, rightY + 3.5, { align: "right" });
  rightY += 7.5;

  // Advance & Paid
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...emeraldGreen);
  doc.text("Advance & Paid to Date:", rightBoxX + 4, rightY);
  doc.text(formatCurrency(data.totalPaid), rightBoxX + rightBoxWidth - 4, rightY, { align: "right" });
  rightY += 5;

  // Net Balance
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  if (isSettled) {
    doc.setTextColor(...emeraldGreen);
    doc.text("Balance (Settled):", rightBoxX + 4, rightY);
    doc.text("Rs. 0.00", rightBoxX + rightBoxWidth - 4, rightY, { align: "right" });
  } else {
    doc.setTextColor(...roseRed);
    doc.text("Net Balance Due:", rightBoxX + 4, rightY);
    doc.text(formatCurrency(data.balanceAmount), rightBoxX + rightBoxWidth - 4, rightY, { align: "right" });
  }

  currentY += rightBoxHeight + 8;

  // 9. Terms & Hotel Policies + Authorized Signatory
  const termsY = currentY;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(...slateText);
  doc.text("TERMS & CONDITIONS & HOTEL POLICIES", 15, termsY);

  const defaultTerms = [
    "1. All guests must provide valid photo ID upon check-in.",
    "2. Room charges are non-refundable after standard cancellation period.",
    "3. Goods & Services Tax (GST) charged as per applicable Govt. of India rules.",
    "4. Any damage to hotel property will be charged to the guest.",
    "5. Disputes are subject to local jurisdiction.",
  ];

  let termsList = defaultTerms;
  if (data.termsAndConditions) {
    if (Array.isArray(data.termsAndConditions) && data.termsAndConditions.length > 0) {
      termsList = data.termsAndConditions;
    } else if (typeof data.termsAndConditions === "string") {
      const splitTerms = data.termsAndConditions
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      if (splitTerms.length > 0) termsList = splitTerms;
    }
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(...slateText);
  let termLineY = termsY + 4;
  for (const t of termsList.slice(0, 5)) {
    doc.text(t, 15, termLineY, { maxWidth: 120 });
    termLineY += 3.5;
  }
  doc.setFontSize(5.8);
  doc.text("Computer generated bill. No signature required if electronically verified.", 15, termLineY + 1.5);

  // Authorized Signatory on the right
  const sigX = 145;
  doc.setDrawColor(...borderGray);
  doc.setLineDashPattern([1, 1], 0);
  doc.line(sigX, termsY + 13, 195, termsY + 13);
  doc.setLineDashPattern([], 0);

  const sigTitle = data.signatoryTitle || data.signatoryText || config?.signatoryTitle || "Authorized Signatory";
  const sigDept = data.signatoryDepartment || config?.signatoryDepartment || "Front Office & Accounts";

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...darkText);
  doc.text(sigTitle, (sigX + 195) / 2, termsY + 17, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(...slateText);
  doc.text(sigDept, (sigX + 195) / 2, termsY + 20.5, { align: "center" });
  doc.text(hotelName, (sigX + 195) / 2, termsY + 24, { align: "center" });

  // 10. Warm Hospitality Greeting & Bottom Accent Stripe
  const bottomGreetingY = 286;
  doc.setFont("helvetica", "italic");
  doc.setFontSize(7.5);
  doc.setTextColor(...primaryBurgundy);
  doc.text(
    data.thankYouMessage || `“Thank you for choosing ${hotelName}. We look forward to welcoming you again!”`,
    105,
    bottomGreetingY,
    { align: "center" }
  );

  doc.setFillColor(...primaryBurgundy);
  doc.rect(0, 294, 210, 3, "F");

  return doc;
}

/**
 * Generates the PDF Blob and File object for sharing or downloading.
 */
export async function generateInvoicePdfBlob(
  data: InvoicePdfData,
  config?: ReceiptDesignConfig
): Promise<{ blob: Blob; file: File; fileName: string }> {
  const doc = await generateInvoicePdfDoc(data, config);
  const cleanRef = (data.referenceNumber || "INV-001").replace(/[^a-zA-Z0-9_-]/g, "_");
  const fileName = `${cleanRef}.pdf`;

  const blob = doc.output("blob");
  const file = new File([blob], fileName, { type: "application/pdf" });

  return { blob, file, fileName };
}

/**
 * Triggers an immediate browser download of the generated PDF invoice.
 */
export async function downloadInvoicePdf(
  data: InvoicePdfData,
  config?: ReceiptDesignConfig
): Promise<string> {
  const doc = await generateInvoicePdfDoc(data, config);
  const cleanRef = (data.referenceNumber || "INV-001").replace(/[^a-zA-Z0-9_-]/g, "_");
  const fileName = `${cleanRef}.pdf`;
  doc.save(fileName);
  return fileName;
}
