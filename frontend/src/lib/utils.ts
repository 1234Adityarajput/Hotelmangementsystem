import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Comparator that sorts invoices from newest check-out to oldest check-out.
 * Uses booking.actualCheckOutAt first (nulls last), falling back to finalizedAt/createdAt/invoiceDate.
 */
export function compareInvoicesByCheckOutDesc(a: any, b: any): number {
  const getMeta = (inv: any) => {
    const checkOutStr = inv?.booking?.actualCheckOutAt || inv?.actualCheckOutAt;
    if (checkOutStr) {
      const t = new Date(checkOutStr).getTime();
      if (!isNaN(t)) return { hasCheckout: 1, time: t };
    }
    const fallbackStr = inv?.finalizedAt || inv?.createdAt || inv?.invoiceDate;
    if (fallbackStr) {
      const t = new Date(fallbackStr).getTime();
      if (!isNaN(t)) return { hasCheckout: 0, time: t };
    }
    return { hasCheckout: 0, time: 0 };
  };

  const metaA = getMeta(a);
  const metaB = getMeta(b);
  if (metaB.hasCheckout !== metaA.hasCheckout) {
    return metaB.hasCheckout - metaA.hasCheckout;
  }
  if (metaB.time !== metaA.time) {
    return metaB.time - metaA.time;
  }
  return new Date(b?.createdAt || 0).getTime() - new Date(a?.createdAt || 0).getTime();
}
