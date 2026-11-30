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

export const OFFICIAL_SIGNATURE_B64 =
  "data:image/png;base64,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";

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

  // 3. Header: Hotel Details (Left Side) - Dynamic Flowing Layout to Prevent ANY Overlap
  let leftHeaderY = currentY + 4.5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(...primaryBurgundy);
  doc.text(hotelName, textStartX, leftHeaderY);
  leftHeaderY += 4.5;

  if (tagline && tagline.trim()) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.2);
    doc.setTextColor(...slateText);
    const splitTagline = doc.splitTextToSize(tagline.trim(), leftMaxContentWidth);
    doc.text(splitTagline, textStartX, leftHeaderY);
    leftHeaderY += splitTagline.length * 3.3;
  }

  if (address && address.trim()) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.8);
    doc.setTextColor(...darkText);
    const splitAddress = doc.splitTextToSize(address.trim(), leftMaxContentWidth);
    doc.text(splitAddress, textStartX, leftHeaderY);
    leftHeaderY += splitAddress.length * 3.2;
  }

  // Contact line: Tel & Email
  const contactParts: string[] = [];
  if (phone) contactParts.push(`Tel: ${phone}`);
  if (email) contactParts.push(`Email: ${email}`);
  const contactText = contactParts.join("  |  ");

  if (contactText) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.5);
    doc.setTextColor(...slateText);
    const splitContact = doc.splitTextToSize(contactText, leftMaxContentWidth);
    doc.text(splitContact, textStartX, leftHeaderY);
    leftHeaderY += splitContact.length * 3.0;
  }

  // Tax Line & State
  let taxLine = "";
  if (!isNonGst && gstin) taxLine += `GSTIN: ${gstin}  `;
  if (!isNonGst && panNumber) taxLine += `PAN: ${panNumber}  `;
  if (state) taxLine += `State: ${state}${stateCode ? ` (${stateCode})` : ""}`;

  if (taxLine.trim()) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.5);
    doc.setTextColor(...slateText);
    const splitTax = doc.splitTextToSize(taxLine.trim(), leftMaxContentWidth);
    doc.text(splitTax, textStartX, leftHeaderY);
    leftHeaderY += splitTax.length * 3.0;
  }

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
    doc.text(`Booking Ref: ${data.bookingNumber}`, 195, currentY + 23.5, { align: "right" });
  }

  const rightSideEndY = currentY + (data.bookingNumber ? 25 : 21);
  const logoEndY = currentY + 20;

  // 5. Divider Line - Safe position below all left and right header elements
  const dividerY = Math.max(leftHeaderY + 2.5, rightSideEndY + 2.5, logoEndY, 37);
  doc.setDrawColor(...primaryBurgundy);
  doc.setLineWidth(0.5);
  doc.line(15, dividerY, 195, dividerY);

  currentY = dividerY + 3.5;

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

  // Render authentic cursive signature above the line
  try {
    doc.addImage(OFFICIAL_SIGNATURE_B64, "PNG", sigX + 5, termsY + 1.5, 40, 11);
  } catch {}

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
