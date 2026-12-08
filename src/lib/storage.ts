import type { ApiProfile } from "@/types/studio";

const PROFILES_KEY = "ai_image_studio_api_profiles_v1";
const ACTIVE_PROFILE_KEY = "ai_image_studio_active_profile_v1";

export function loadApiProfiles(): ApiProfile[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveApiProfiles(profiles: ApiProfile[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
}

export function loadActiveProfileId(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(ACTIVE_PROFILE_KEY);
}

export function saveActiveProfileId(id: string | null): void {
  if (typeof window === "undefined") return;
  if (id) {
    window.localStorage.setItem(ACTIVE_PROFILE_KEY, id);
  } else {
    window.localStorage.removeItem(ACTIVE_PROFILE_KEY);
  }
}

export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (trimmed.length <= 10) return "••••••••";
  return `${trimmed.slice(0, 6)}••••••${trimmed.slice(-4)}`;
}
