// Sanctioning bodies a league or tournament can list. Must match the check on leagues.sanctioned_by.
export const SANCTIONS = ["USA Lacrosse", "NLL", "Other"] as const;
export const sanctionValue = (v: unknown) => (SANCTIONS as readonly string[]).includes(String(v)) ? String(v) : null;
