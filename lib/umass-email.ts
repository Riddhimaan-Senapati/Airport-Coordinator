const umassEmailPattern = /^[^@\s]+@umass\.edu$/;

export const UMASS_EMAIL_ERROR = "Use a valid @umass.edu email address.";

export function parseUmassEmail(value: string): string | null {
  const email = value.trim().toLowerCase();
  return umassEmailPattern.test(email) ? email : null;
}
