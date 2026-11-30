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

  // Hotel info (override or fallback to config)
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
    (isNonGst ? "GUEST STAY BILL & RECEIPT" : "TAX INVOICE & STAY RECEIPT");

  // Primary Theme Colors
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

  let currentY = 14;

  // 2. Hotel Logo
  const logoUrl = config?.logoUrl && config.logoUrl.trim().length > 0 ? config.logoUrl : "/radha-krishna-logo.jpg";
  let logoLoaded = false;
  try {
    const base64Logo = await loadBase64Image(logoUrl);
    if (base64Logo) {
      // Draw rounded/boxed logo
      doc.setFillColor(245, 240, 234);
      doc.roundedRect(14, currentY, 18, 18, 2, 2, "F");
      doc.addImage(base64Logo, "JPEG", 14, currentY, 18, 18);
      logoLoaded = true;
    }
  } catch {
    logoLoaded = false;
  }

  const textStartX = logoLoaded ? 36 : 14;

  // 3. Header: Hotel Details
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(...primaryBurgundy);
  doc.text(hotelName, textStartX, currentY + 5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...slateText);
  doc.text(tagline, textStartX, currentY + 9.5);

  doc.setFontSize(7.5);
  doc.setTextColor(...darkText);
  doc.text(address, textStartX, currentY + 13.5);

  let contactStr = `Tel: ${phone}  •  Email: ${email}`;
  if (!isNonGst && gstin) contactStr += `  •  GSTIN: ${gstin}`;
  if (!isNonGst && panNumber) contactStr += `  •  PAN: ${panNumber}`;
  contactStr += `  •  State: ${state} (${stateCode})`;
  doc.setFontSize(6.8);
  doc.setTextColor(...slateText);
  doc.text(contactStr, textStartX, currentY + 17);

  // 4. Header: Right-Side Document Badge & Reference
  const rightBadgeWidth = 56;
  const rightBadgeX = 210 - 14 - rightBadgeWidth;

  // Title Badge
  doc.setFillColor(...primaryBurgundy);
  doc.roundedRect(rightBadgeX, currentY, rightBadgeWidth, 6, 1, 1, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(255, 255, 255);
  doc.text(docTitle, rightBadgeX + rightBadgeWidth / 2, currentY + 4.2, { align: "center" });

  // Reference label & Number
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(...slateText);
  doc.text("REFERENCE / BILL #", 210 - 14, currentY + 10, { align: "right" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...accentGold);
  doc.text(data.referenceNumber, 210 - 14, currentY + 14.5, { align: "right" });

  // Issue date & Booking ref
  const issueDateStr = data.issueDate
    ? new Date(data.issueDate).toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" })
    : new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(...slateText);
  doc.text(`Issue Date: ${issueDateStr}`, 210 - 14, currentY + 18, { align: "right" });
  if (data.bookingNumber) {
    doc.text(`Booking Ref: ${data.bookingNumber}`, 210 - 14, currentY + 21.5, { align: "right" });
  }

  currentY += 26;

  // 5. Divider Line
  doc.setDrawColor(...primaryBurgundy);
  doc.setLineWidth(0.5);
  doc.line(14, currentY, 196, currentY);
  currentY += 4;

  // 6. Guest & Stay Profile Box (4 Columns)
  const boxHeight = 24;
  doc.setFillColor(...lightBg);
  doc.setDrawColor(...borderGray);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, currentY, 182, boxHeight, 2, 2, "FD");

  const colWidth = 182 / 4;
  const col1X = 17;
  const col2X = col1X + colWidth;
  const col3X = col2X + colWidth;
  const col4X = col3X + colWidth;
  const boxContentY = currentY + 4.5;

  // Column 1: Guest Details
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(...slateText);
  doc.text("GUEST DETAILS", col1X, boxContentY);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...darkText);
  doc.text(data.guestName || "Guest", col1X, boxContentY + 5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...slateText);
  if (data.guestMobile) {
    doc.text(data.guestMobile, col1X, boxContentY + 9);
  }
  if (data.guestCity) {
    doc.text(data.guestCity, col1X, boxContentY + 13);
  }

  // Column 2: Room Accommodated
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(...slateText);
  doc.text("ROOM ACCOMMODATED", col2X, boxContentY);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...primaryBurgundy);
  doc.text(`Room ${data.roomNumber}`, col2X, boxContentY + 5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...darkText);
  doc.text(data.roomType, col2X, boxContentY + 9);

  doc.setFontSize(7);
  doc.setTextColor(...slateText);
  doc.text(`Rate: ₹${Number(data.roomRatePerNight || 0).toLocaleString("en-IN")}/night`, col2X, boxContentY + 13);

  // Column 3: Stay Period
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(...slateText);
  doc.text("STAY PERIOD", col3X, boxContentY);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...darkText);
  doc.text(`${data.numberOfNights} ${data.numberOfNights === 1 ? "Night" : "Nights"}`, col3X, boxContentY + 5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...slateText);
  doc.text(`${data.checkInDate} → ${data.checkOutDate}`, col3X, boxContentY + 9);

  const inTime = data.checkInTime || config?.checkInTime || "12:00 PM";
  const outTime = data.checkOutTime || config?.checkOutTime || "11:00 AM";
  doc.setFontSize(6.5);
  doc.text(`In: ${inTime} | Out: ${outTime}`, col3X, boxContentY + 13);

  // Column 4: Settlement Status
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(...slateText);
  doc.text("SETTLEMENT STATUS", col4X, boxContentY);

  const isSettled = data.isFullySettled || Number(data.balanceAmount) <= 0;
  if (isSettled) {
    doc.setFillColor(236, 253, 245); // emerald-50
    doc.setDrawColor(...emeraldGreen);
    doc.roundedRect(col4X, boxContentY + 2.5, 36, 6.5, 1, 1, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...emeraldGreen);
    doc.text("✓ Settled / Paid", col4X + 18, boxContentY + 6.8, { align: "center" });
  } else {
    doc.setFillColor(254, 242, 242); // rose-50
    doc.setDrawColor(...roseRed);
    doc.roundedRect(col4X, boxContentY + 2.5, 38, 6.5, 1, 1, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...roseRed);
    doc.text(`Due: ₹${Number(data.balanceAmount).toFixed(2)}`, col4X + 19, boxContentY + 6.8, { align: "center" });
  }

  currentY += boxHeight + 5;

  // 7. Charges & Tariff Table
  const tableRows: string[][] = [];

  // Primary room stay row
  tableRows.push([
    `Room Accommodation — Room ${data.roomNumber}\n${data.roomType} (${data.checkInDate} to ${data.checkOutDate})`,
    `${data.numberOfNights}`,
    `₹${Number(data.roomRatePerNight || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
    `₹${Number(data.roomCharges || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
  ]);

  // Additional items / service charges
  if (data.items && data.items.length > 0) {
    for (const it of data.items) {
      const extraDesc = it.category ? `${it.name} (${it.category})` : it.name;
      const dateInfo = it.date ? `\nDate: ${it.date}` : "";
      tableRows.push([
        `${extraDesc}${dateInfo}`,
        `${it.quantity}`,
        `₹${Number(it.unitPrice || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
        `₹${Number(it.totalAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
      ]);
    }
  }

  autoTable(doc, {
    startY: currentY,
    head: [["DESCRIPTION / ITEM PARTICULARS", "NIGHTS / QTY", "UNIT RATE (₹)", "TAXABLE AMOUNT (₹)"]],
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
      0: { cellWidth: 96 },
      1: { cellWidth: 26, halign: "center" },
      2: { cellWidth: 30, halign: "right" },
      3: { cellWidth: 30, halign: "right", fontStyle: "bold" },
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
    margin: { left: 14, right: 14 },
  });

  const finalTableY = (doc as any).lastAutoTable.finalY + 4;
  currentY = finalTableY;

  // 8. Totals & Tax Summary Breakdown (Two Column Box)
  const summaryBoxWidth = 88;
  const leftBoxX = 14;
  const rightBoxX = 196 - summaryBoxWidth;

  // Left Box: Charges Breakdown
  doc.setFillColor(...lightBg);
  doc.setDrawColor(...borderGray);
  doc.setLineWidth(0.3);
  doc.roundedRect(leftBoxX, currentY, summaryBoxWidth, 28, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(...slateText);
  doc.text("CHARGES BREAKDOWN SUMMARY", leftBoxX + 4, currentY + 5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...darkText);
  doc.text("Room Tariff Charges:", leftBoxX + 4, currentY + 11);
  doc.text(`₹${Number(data.roomCharges || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`, leftBoxX + summaryBoxWidth - 4, currentY + 11, { align: "right" });

  const extraTotal = data.items?.reduce((sum, item) => sum + Number(item.totalAmount || 0), 0) || 0;
  if (extraTotal > 0) {
    doc.text("Items & Extra Services:", leftBoxX + 4, currentY + 16);
    doc.text(`₹${extraTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`, leftBoxX + summaryBoxWidth - 4, currentY + 16, { align: "right" });
  }

  doc.setDrawColor(...borderGray);
  doc.line(leftBoxX + 4, currentY + 20, leftBoxX + summaryBoxWidth - 4, currentY + 20);
  doc.setFontSize(7);
  doc.setTextColor(...slateText);
  doc.text("Total Stay Duration:", leftBoxX + 4, currentY + 25);
  doc.text(`${data.numberOfNights} Nights`, leftBoxX + summaryBoxWidth - 4, currentY + 25, { align: "right" });

  // Right Box: Totals & Tax Calculations
  const taxPct = data.taxPercentage || 0;
  const taxAmt = data.taxAmount || 0;
  const halfRate = Math.round((taxPct / 2) * 100) / 100;
  const halfTax = Math.round((taxAmt / 2) * 100) / 100;
  const rightBoxHeight = isNonGst ? 36 : 48;

  doc.setFillColor(...lightBg);
  doc.setDrawColor(...borderGray);
  doc.setLineWidth(0.3);
  doc.roundedRect(rightBoxX, currentY, summaryBoxWidth, rightBoxHeight, 2, 2, "FD");

  let rightY = currentY + 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...slateText);
  doc.text("Subtotal (Tariff + Services):", rightBoxX + 4, rightY);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...darkText);
  doc.text(`₹${Number(data.subtotal || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`, rightBoxX + summaryBoxWidth - 4, rightY, { align: "right" });
  rightY += 5;

  if (data.discountAmount && data.discountAmount > 0) {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...emeraldGreen);
    doc.text("Promotional Discount:", rightBoxX + 4, rightY);
    doc.text(`-₹${Number(data.discountAmount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`, rightBoxX + summaryBoxWidth - 4, rightY, { align: "right" });
    rightY += 5;
  }

  if (!isNonGst) {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...slateText);
    doc.text(`CGST (${halfRate}%):`, rightBoxX + 4, rightY);
    doc.text(`₹${halfTax.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`, rightBoxX + summaryBoxWidth - 4, rightY, { align: "right" });
    rightY += 4.5;

    doc.text(`SGST (${halfRate}%):`, rightBoxX + 4, rightY);
    doc.text(`₹${halfTax.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`, rightBoxX + summaryBoxWidth - 4, rightY, { align: "right" });
    rightY += 4.5;

    doc.setFont("helvetica", "bold");
    doc.setTextColor(...darkText);
    doc.text(`Total GST (${taxPct}%):`, rightBoxX + 4, rightY);
    doc.text(`₹${Number(taxAmt).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`, rightBoxX + summaryBoxWidth - 4, rightY, { align: "right" });
    rightY += 5;
  }

  // Divider
  doc.setDrawColor(...borderGray);
  doc.line(rightBoxX + 4, rightY - 1, rightBoxX + summaryBoxWidth - 4, rightY - 1);

  // Final Bill Amount
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...primaryBurgundy);
  doc.text("Final Bill Amount:", rightBoxX + 4, rightY + 3.5);
  doc.text(`₹${Number(data.totalAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`, rightBoxX + summaryBoxWidth - 4, rightY + 3.5, { align: "right" });
  rightY += 7.5;

  // Advance & Paid
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...emeraldGreen);
  doc.text("Advance & Paid to Date:", rightBoxX + 4, rightY);
  doc.text(`₹${Number(data.totalPaid || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`, rightBoxX + summaryBoxWidth - 4, rightY, { align: "right" });
  rightY += 5;

  // Net Balance
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  if (isSettled) {
    doc.setTextColor(...emeraldGreen);
    doc.text("Balance (Settled):", rightBoxX + 4, rightY);
    doc.text("₹0.00", rightBoxX + summaryBoxWidth - 4, rightY, { align: "right" });
  } else {
    doc.setTextColor(...roseRed);
    doc.text("Net Balance Due:", rightBoxX + 4, rightY);
    doc.text(`₹${Number(data.balanceAmount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`, rightBoxX + summaryBoxWidth - 4, rightY, { align: "right" });
  }

  currentY += rightBoxHeight + 6;

  // 9. Terms & Hotel Policies + Authorized Signatory
  const termsY = currentY;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(...slateText);
  doc.text("TERMS & CONDITIONS & HOTEL POLICIES", 14, termsY);

  const defaultTerms = [
    "1. All guests must provide valid photo ID upon check-in.",
    "2. Room charges are non-refundable after standard cancellation period.",
    "3. Any damage to hotel property will be charged to the guest.",
    "4. Disputes are subject to local jurisdiction.",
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
  for (const t of termsList.slice(0, 4)) {
    doc.text(t, 14, termLineY);
    termLineY += 3.5;
  }
  doc.setFontSize(5.8);
  doc.text("Computer generated bill. No signature required if electronically verified.", 14, termLineY + 1);

  // Authorized Signatory on the right
  const sigX = 150;
  doc.setDrawColor(...borderGray);
  doc.setLineDashPattern([1, 1], 0);
  doc.line(sigX, termsY + 12, 196, termsY + 12);
  doc.setLineDashPattern([], 0);

  const sigTitle = data.signatoryTitle || data.signatoryText || config?.signatoryTitle || "Authorized Signatory";
  const sigDept = data.signatoryDepartment || config?.signatoryDepartment || "Front Office & Accounts";

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...darkText);
  doc.text(sigTitle, (sigX + 196) / 2, termsY + 16, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(...slateText);
  doc.text(sigDept, (sigX + 196) / 2, termsY + 19.5, { align: "center" });
  doc.text(hotelName, (sigX + 196) / 2, termsY + 23, { align: "center" });

  // 10. Warm Hospitality Greeting & Bottom Accent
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
