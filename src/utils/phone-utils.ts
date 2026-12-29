/** A contact's numbers without blanks or the same number written twice ("0912 345 678" and "0912345678"). */
export function getPhoneChoices(numbers: string[]): string[] {
  const seen = new Set<string>();
  return numbers
    .map(number => number.trim())
    .filter(number => {
      const key = number.replace(/[^\d+]/g, '');
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}
