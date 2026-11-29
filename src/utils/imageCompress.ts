export async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxWidth = 880;
        const maxHeight = 660;
        let { width, height } = img;

        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.fillStyle = '#EFEFEA';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let quality = 0.82;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > 260000 && quality > 0.35) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(isoDate: string, daysToAdd: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + daysToAdd));
  return dt.toISOString().slice(0, 10);
}

export interface RentalQuote {
  isValidRange: boolean;
  days: number;
  dates: string[];
  rentalSubtotal: number;
  depositAmount: number;
  totalAmount: number;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function calculateDateDaySpan(startIso: string, endIso: string): number {
  if (!ISO_DATE_RE.test(startIso) || !ISO_DATE_RE.test(endIso)) return 0;
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const endUtc = Date.UTC(ey, em - 1, ed);
  if (Number.isNaN(startUtc) || Number.isNaN(endUtc) || endUtc < startUtc) return 0;
  return Math.floor((endUtc - startUtc) / 86400000) + 1;
}

export function enumerateDateRange(startIso: string, endIso: string): string[] {
  const span = calculateDateDaySpan(startIso, endIso);
  if (span <= 0 || span > 95) return [];
  const dates: string[] = [];
  let cursor = startIso;
  let guard = 0;
  while (cursor <= endIso && guard < 95) {
    dates.push(cursor);
    cursor = addDaysIso(cursor, 1);
    guard += 1;
  }
  return dates;
}

export function calculateRentalQuote(
  startIso: string,
  endIso: string,
  rentPricePerDay: number,
  originalPrice: number,
  maxDays = 90
): RentalQuote {
  const span = calculateDateDaySpan(startIso, endIso);
  const isValidRange = span >= 1 && span <= maxDays;
  const dates = isValidRange ? enumerateDateRange(startIso, endIso) : [];
  const days = isValidRange ? span : 0;
  const safeDailyRate = Math.max(0, Number(rentPricePerDay) || 0);
  const safeOriginal = Math.max(0, Number(originalPrice) || 0);
  const rentalSubtotal = days * safeDailyRate;
  const depositAmount = isValidRange
    ? Math.min(Math.round(safeOriginal * 0.15), 2000000)
    : 0;
  const totalAmount = rentalSubtotal + depositAmount;

  return {
    isValidRange,
    days,
    dates,
    rentalSubtotal,
    depositAmount,
    totalAmount,
  };
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

export function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

