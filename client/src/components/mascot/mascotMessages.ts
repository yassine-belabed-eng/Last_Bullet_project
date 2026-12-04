import type { Messages } from "../../i18n/types";
import type { MascotEvent } from "./mascotStore";

export interface MascotText {
  text: string;
  /** Lien interne proposé avec le message (React Router). */
  action?: { label: string; to: string };
}

/** Texte traduit d'un événement de la mascotte (aucun texte en dur). */
export function describeMascotEvent(event: MascotEvent, t: Messages): MascotText {
  const m = t.mascot.messages;
  const a = t.mascot.actions;
  switch (event.type) {
    case "welcome":
      return { text: m.welcome, action: { label: a.addSession, to: "/activite" } };
    case "reactivated":
      return { text: m.reactivated };
    case "reaction":
      return { text: t.mascot.clicks[event.index % t.mascot.clicks.length] ?? "" };
    case "dance":
      return { text: t.mascot.danceLine };
    case "loginSuccess":
      return {
        text: m.loginSuccess(event.firstName),
        action: { label: a.addSession, to: "/activite" },
      };
    case "signupSuccess":
      return { text: m.signupSuccess(event.firstName) };
    case "formInvalid":
      return { text: m.formInvalid(event.count) };
    case "saveFailed":
      return { text: m.saveFailed };
    case "activitySaved":
      return {
        text: m.activitySaved,
        action: { label: a.viewMyActivities, to: "/mes-activites" },
      };
    case "activityUpdated":
      return { text: m.activityUpdated };
    case "activityDeleted":
      return { text: m.activityDeleted };
    case "profileSaved":
      return { text: m.profileSaved };
    case "passwordChanged":
      return { text: m.passwordChanged };
    case "achievement": {
      const title = t.dashboard.items[event.key]?.title ?? t.dashboard.achievementsTitle;
      return { text: m.achievement(title, event.count - 1) };
    }
    case "navigation":
      return { text: m.navigation[event.page] };
    case "inactivity":
      return { text: m.inactivity, action: { label: a.viewStats, to: "/statistiques" } };
    case "clippy":
      return { text: m.clippy, action: { label: a.viewBeaches, to: "/plages" } };
  }
}
