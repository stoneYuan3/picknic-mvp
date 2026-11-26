// Retail barcodes (GTIN): EAN-8, UPC-A (12), EAN-13 and GTIN-14

export function digitsOnly(text: string): string {
  return text.replace(/\D/g, '').slice(0, 14);
}

// The last digit is a check digit: weights 3,1,3,1,... from the right (excluding the check digit itself)
export function isValidGtin(code: string): boolean {
  if (!/^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(code)) return false;
  const digits = code.split('').map(Number);
  const check = digits.pop()!;
  const sum = digits.reverse().reduce((total, digit, i) => total + digit * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

// UPC-E (8 digits, small packages) -> the UPC-A it abbreviates, or null if it isn't a valid UPC-E.
// Its check digit belongs to the UPC-A form, so an EAN-8 check would wrongly reject it.
export function expandUpcE(code: string): string | null {
  if (!/^[01]\d{7}$/.test(code)) return null;
  const [s, d1, d2, d3, d4, d5, d6, check] = code.split('');
  let body: string;
  if (d6 <= '2') body = `${s}${d1}${d2}${d6}0000${d3}${d4}${d5}`;
  else if (d6 === '3') body = `${s}${d1}${d2}${d3}00000${d4}${d5}`;
  else if (d6 === '4') body = `${s}${d1}${d2}${d3}${d4}00000${d5}`;
  else body = `${s}${d1}${d2}${d3}${d4}${d5}0000${d6}`;
  const upcA = body + check;
  return isValidGtin(upcA) ? upcA : null;
}

// What the form stores: UPC-E is expanded to UPC-A (the form OFF uses); everything else is kept as is
export function normalizeBarcode(code: string): string {
  if (code.length === 8 && !isValidGtin(code)) return expandUpcE(code) ?? code;
  return code;
}

// UPC-A (12 digits) and EAN-13 (the same code with a leading 0) both appear in Open Food Facts
export function candidateCodes(code: string): string[] {
  const candidates = [code];
  if (code.length === 12) candidates.push(`0${code}`);
  if (code.length === 13 && code.startsWith('0')) candidates.push(code.slice(1));
  return candidates;
}
