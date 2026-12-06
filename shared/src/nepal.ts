/** Kathmandu Valley districts (usually a cheaper, faster delivery zone). */
export const KATHMANDU_VALLEY_DISTRICTS = ["Kathmandu", "Lalitpur", "Bhaktapur"] as const;

/**
 * Nepali mobile numbers: 10 digits starting 96, 97 or 98, optionally prefixed with +977 / 977.
 * Spaces and dashes are ignored before matching.
 */
export const NEPAL_MOBILE_PATTERN = /^(?:\+?977)?9[678]\d{8}$/;

/** A Nepali mobile number as checkout takes it: exactly 10 digits, starting 96, 97 or 98. */
export const NEPAL_MOBILE_DIGITS = /^9[678]\d{8}$/;

/** Digits in a Nepali mobile number. */
export const NEPAL_MOBILE_LENGTH = 10;

/**
 * What a mobile number field keeps of what's typed or pasted: digits only, without Nepal's
 * +977 code, and no more than 10 of them.
 */
export function mobileInput(value: string): string {
  const digits = value.replace(/\D/g, "");
  const local = digits.length > NEPAL_MOBILE_LENGTH && digits.startsWith("977") ? digits.slice(3) : digits;
  return local.slice(0, NEPAL_MOBILE_LENGTH);
}
