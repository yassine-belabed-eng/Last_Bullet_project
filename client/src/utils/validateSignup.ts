import type { SignupPayload } from "../api/types";

export type SignupFields = Omit<SignupPayload, "consent">;
export type SignupErrors = Partial<Record<keyof SignupPayload, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Validation côté client (mêmes règles que le serveur). */
export function validateSignup(v: SignupFields, consent: boolean): SignupErrors {
  const errors: SignupErrors = {};
  if (!v.userFirstName.trim()) errors.userFirstName = "Indiquez votre prénom.";
  else if (v.userFirstName.trim().length > 32) errors.userFirstName = "32 caractères maximum.";
  if (!v.userLastName.trim()) errors.userLastName = "Indiquez votre nom.";
  else if (v.userLastName.trim().length > 32) errors.userLastName = "32 caractères maximum.";
  if (!EMAIL_RE.test(v.userEmail.trim())) errors.userEmail = "Adresse mail invalide.";
  if (v.userPassword.length < 8) errors.userPassword = "8 caractères minimum.";
  if (v.userPasswordConf !== v.userPassword)
    errors.userPasswordConf = "Les mots de passe ne correspondent pas.";
  if (!consent) errors.consent = "Vous devez accepter la politique de confidentialité.";
  return errors;
}
