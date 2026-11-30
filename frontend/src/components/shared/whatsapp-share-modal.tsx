"use client";

import React, { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  Download,
  Copy,
  Check,
  Send,
  Loader2,
  FileText,
  Smartphone,
  MessageSquare,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  formatWhatsAppNumber,
  getWhatsAppUrl,
  WhatsAppIcon,
  getWhatsAppInvoiceMessage,
  InvoiceWhatsAppParams,
} from "@/lib/whatsapp";
import { InvoicePdfData, downloadInvoicePdf, generateInvoicePdfBlob } from "@/lib/invoice-pdf";
import { ReceiptDesignConfig } from "@/types";

export interface WhatsAppShareModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pdfData: InvoicePdfData;
  config?: ReceiptDesignConfig;
}

export function WhatsAppShareModal({
  open,
  onOpenChange,
  pdfData,
  config,
}: WhatsAppShareModalProps) {
  const [recipientNumber, setRecipientNumber] = useState(pdfData.guestMobile || "");
  const [customMessage, setCustomMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  // Initialize or update message when modal opens or pdfData changes
  useEffect(() => {
    if (open) {
      setRecipientNumber(pdfData.guestMobile || "");
      const params: InvoiceWhatsAppParams = {
        guestName: pdfData.guestName || "Valued Guest",
        mobileNumber: pdfData.guestMobile || "",
        invoiceNumber: pdfData.referenceNumber || "N/A",
        bookingNumber: pdfData.bookingNumber,
        roomNumber: pdfData.roomNumber,
        roomType: pdfData.roomType,
        checkInDate: pdfData.checkInDate,
        checkOutDate: pdfData.checkOutDate,
        numberOfNights: pdfData.numberOfNights,
        totalAmount: pdfData.totalAmount,
        totalPaid: pdfData.totalPaid,
        balanceAmount: pdfData.balanceAmount,
        isFullySettled: pdfData.isFullySettled,
        hotelName: pdfData.hotelName || config?.hotelName || "Hotel Radha Palace",
        hotelPhone: pdfData.phone || config?.phone || "+91 98765 43210",
      };
      setCustomMessage(getWhatsAppInvoiceMessage(params));
    }
  }, [open, pdfData, config]);

  const cleanPhone = formatWhatsAppNumber(recipientNumber);
  const isPhoneValid = cleanPhone.length >= 10;
  const fileName = `${(pdfData.referenceNumber || "INV-001").replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;

  // Handle Copy Message
  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(customMessage);
      setCopied(true);
      toast.success("WhatsApp message copied to clipboard!");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error("Failed to copy message to clipboard");
    }
  };

  // Handle Download PDF only
  const handleDownloadOnly = async () => {
    try {
      setIsDownloading(true);
      await downloadInvoicePdf(pdfData, config);
      toast.success(`PDF downloaded: ${fileName}`);
    } catch (err: any) {
      toast.error(`Error downloading PDF: ${err.message || "Failed"}`);
    } finally {
      setIsDownloading(false);
    }
  };

  // Handle Direct WhatsApp Chat (wa.me)
  const handleOpenDirectChat = () => {
    const cleanPhone = formatWhatsAppNumber(recipientNumber);
    if (!cleanPhone || cleanPhone.length < 10) {
      toast.error("Please enter a valid 10-digit customer mobile number");
      return;
    }
    const waUrl = getWhatsAppUrl(cleanPhone, customMessage);
    window.open(waUrl, "_blank", "noopener,noreferrer");
    toast.success(`Opening direct WhatsApp chat for ${cleanPhone}...`);
    onOpenChange(false);
  };

  // Handle Primary WhatsApp Share (Shares PDF File directly with message)
  const handleShareWhatsApp = async () => {
    const cleanPhone = formatWhatsAppNumber(recipientNumber);
    if (!cleanPhone || cleanPhone.length < 10) {
      toast.error("Please enter a valid 10-digit customer mobile number");
      return;
    }

    setIsProcessing(true);
    try {
      // 1. Generate the official PDF Blob & File
      const { file } = await generateInvoicePdfBlob(pdfData, config);

      // 2. Check if browser supports Web Share API with files (Shares PDF file directly)
      if (typeof navigator !== "undefined" && typeof navigator.canShare === "function") {
        try {
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: `${pdfData.hotelName || "Hotel Radha Palace"} - ${pdfData.referenceNumber}`,
              text: customMessage,
            });
            toast.success("Invoice PDF & message shared to WhatsApp!");
            onOpenChange(false);
            return;
          }
        } catch (shareErr: any) {
          if (shareErr.name === "AbortError") {
            setIsProcessing(false);
            return;
          }
        }
      }

      // 3. Fallback: Download the PDF & open customer WhatsApp chat directly
      await downloadInvoicePdf(pdfData, config);
      const waUrl = getWhatsAppUrl(cleanPhone, customMessage);
      window.open(waUrl, "_blank", "noopener,noreferrer");

      toast.success(
        `PDF downloaded! WhatsApp opened for ${pdfData.guestName || "Guest"}.`,
        { duration: 5000 }
      );

      onOpenChange(false);
    } catch (err: any) {
      toast.error(`WhatsApp sharing failed: ${err.message || "Unknown error"}`);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-white border-[#E8DDD8] shadow-2xl p-0 overflow-hidden">
        {/* Header */}
        <DialogHeader className="p-5 border-b border-[#E8DDD8] bg-[#F5F0EA]/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#25D366]/15 border border-[#25D366]/30 flex items-center justify-center shrink-0">
              <WhatsAppIcon className="w-5 h-5 text-[#25D366] fill-[#25D366]" />
            </div>
            <div>
              <DialogTitle className="text-lg font-serif font-bold text-[#59283A] flex items-center gap-2">
                <span>Share Bill &amp; PDF on WhatsApp</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-[#82747A] mt-0.5">
                Send official digital receipt &amp; PDF directly to customer&apos;s WhatsApp.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Content Body */}
        <div className="p-5 space-y-4 text-xs">
          {/* Summary Strip */}
          <div className="p-3 bg-[#F5F0EA] rounded-xl border border-[#E8DDD8] flex items-center justify-between flex-wrap gap-2">
            <div>
              <span className="text-[10px] uppercase font-bold text-[#8E7079] block">Guest &amp; Bill</span>
              <strong className="text-sm text-[#59283A] font-serif">{pdfData.guestName || "Guest"}</strong>
              <span className="text-xs text-[#82747A] block font-mono">
                {pdfData.referenceNumber} • Room {pdfData.roomNumber}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[10px] uppercase font-bold text-[#8E7079] block">Total Amount</span>
              <span className="text-sm font-bold text-[#59283A] font-mono">
                ₹{Number(pdfData.totalAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </span>
              <span
                className={`text-[10px] font-semibold block ${
                  Number(pdfData.balanceAmount || 0) <= 0 ? "text-[#32765B]" : "text-[#B54C44]"
                }`}
              >
                {Number(pdfData.balanceAmount || 0) <= 0 ? "Settled" : `Due: ₹${Number(pdfData.balanceAmount).toFixed(2)}`}
              </span>
            </div>
          </div>

          {/* Customer WhatsApp Number Input */}
          <div className="space-y-1.5">
            <label className="font-semibold text-[#59283A] flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-[#25D366]" />
                <span>Customer WhatsApp Number *</span>
              </span>
              {!isPhoneValid && (
                <span className="text-[10px] text-rose-600 font-normal flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> Valid 10-digit number required
                </span>
              )}
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-xs font-semibold">
                +91
              </span>
              <Input
                value={recipientNumber.replace(/^\+?91/, "")}
                onChange={(e) => setRecipientNumber(e.target.value)}
                placeholder="e.g. 9876543210"
                className="pl-11 h-9 text-xs font-mono font-bold tracking-wider border-[#E8DDD8]"
              />
            </div>
            <p className="text-[10px] text-[#82747A]">
              Pre-filled from guest profile. You can edit this number if sending to another contact.
            </p>
          </div>

          {/* Custom Message Preview & Edit */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-[#59283A] flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-[#C4A06A]" />
                <span>Custom WhatsApp Message</span>
              </label>
              <button
                type="button"
                onClick={handleCopyMessage}
                className="text-[11px] text-[#C4A06A] hover:text-[#59283A] font-semibold flex items-center gap-1 transition-colors"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? "Copied" : "Copy Message"}</span>
              </button>
            </div>
            <textarea
              value={customMessage}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setCustomMessage(e.target.value)}
              rows={6}
              className="w-full text-[11px] font-mono leading-relaxed border border-[#E8DDD8] rounded-md p-2 bg-white resize-none focus:outline-none focus:ring-1 focus:ring-[#C4A06A]"
              placeholder="Custom invoice message..."
            />
          </div>

          {/* PDF Attachment Indicator */}
          <div className="p-2.5 rounded-xl bg-white border border-[#E8DDD8] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <span className="font-bold text-[#59283A] text-xs font-mono block">{fileName}</span>
                <span className="text-[10px] text-[#82747A]">Official PDF Bill • Ready to share</span>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDownloading}
              onClick={handleDownloadOnly}
              className="h-7 text-xs border-[#C4A06A] text-[#59283A] hover:bg-[#F5F0EA] flex items-center gap-1"
            >
              {isDownloading ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Download className="w-3 h-3 text-[#C4A06A]" />
              )}
              <span>Download PDF</span>
            </Button>
          </div>
        </div>

        {/* Footer Actions */}
        <DialogFooter className="p-4 border-t border-[#E8DDD8] bg-white flex flex-col sm:flex-row items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="w-full sm:w-auto text-xs border-[#E8DDD8] text-[#59283A]"
          >
            Cancel
          </Button>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!isPhoneValid || isProcessing}
              onClick={handleOpenDirectChat}
              className="w-full sm:w-auto border-[#25D366] text-[#128C7E] hover:bg-emerald-50 text-xs font-semibold h-9 flex items-center justify-center gap-1.5"
              title="Open direct WhatsApp chat with customer phone number"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#25D366]" />
              <span>Direct Chat (wa.me)</span>
            </Button>

            <Button
              type="button"
              size="sm"
              disabled={!isPhoneValid || isProcessing}
              onClick={handleShareWhatsApp}
              className="w-full sm:w-auto bg-[#25D366] hover:bg-[#20ba5a] text-white text-xs font-semibold px-4 h-9 flex items-center justify-center gap-1.5 shadow-sm transition-all"
              title="Share PDF Document & Message directly to WhatsApp"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Preparing PDF &amp; WhatsApp...</span>
                </>
              ) : (
                <>
                  <WhatsAppIcon className="w-4 h-4 fill-white" />
                  <span>Share PDF on WhatsApp</span>
                </>
              )}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
