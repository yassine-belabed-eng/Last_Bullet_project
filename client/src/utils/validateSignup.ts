import type { SignupPayload } from "../api/types";
import { fr } from "../i18n/fr";
import type { Messages } from "../i18n/types";

export type SignupFields = Omit<SignupPayload, "consent">;
export type SignupErrors = Partial<Record<keyof SignupPayload, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Validation côté client (mêmes règles que le serveur). */
export function validateSignup(
  v: SignupFields,
  consent: boolean,
  messages: Messages["validation"] = fr.validation,
): SignupErrors {
  const errors: SignupErrors = {};
  if (!v.userFirstName.trim()) errors.userFirstName = messages.firstNameRequired;
  else if (v.userFirstName.trim().length > 32) errors.userFirstName = messages.firstNameMax;
  if (!v.userLastName.trim()) errors.userLastName = messages.lastNameRequired;
  else if (v.userLastName.trim().length > 32) errors.userLastName = messages.lastNameMax;
  if (!EMAIL_RE.test(v.userEmail.trim())) errors.userEmail = messages.emailInvalid;
  if (v.userPassword.length < 8) errors.userPassword = messages.passwordMin;
  if (v.userPasswordConf !== v.userPassword) errors.userPasswordConf = messages.passwordMismatch;
  if (!consent) errors.consent = messages.consentRequired;
  return errors;
}
