const umassAddress = /^(?:[a-z0-9_'+-]+\.)*[a-z0-9_'+-]*[a-z0-9_+-]@umass\.edu$/;

export const UMASS_EMAIL_ERROR = "Use a valid @umass.edu email address.";

export function parseUmassEmail(value: string) {
  const email = value.trim().toLowerCase();
  return umassAddress.test(email) ? email : null;
}
