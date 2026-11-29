import { parseUmassEmail, UMASS_EMAIL_ERROR } from "./umass-email";

const ACCOUNT_ERROR = "Could not create the account. Check the details or try again later.";

type SignupError = { message?: string } | null;

export function signupErrorMessage(error: SignupError) {
  const message = error?.message?.trim();
  return message ? message : ACCOUNT_ERROR;
}

export function signupFieldError(fields: {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}) {
  const name = fields.name.trim();
  if (fields.password !== fields.confirmPassword) return "Passwords do not match.";
  if (fields.password.length < 12 || fields.password.length > 128 || !name) {
    return "Enter your name and a password between 12 and 128 characters.";
  }
  if (!parseUmassEmail(fields.email)) return UMASS_EMAIL_ERROR;
  return null;
}
