// Fired by the Settings page so the sidebar picks up a new display name without a reload
export const PROFILE_UPDATED_EVENT = "studybuddy:profile-updated"

// Fired after an action that uses a daily allowance, so "N left today" counters refresh
export const USAGE_UPDATED_EVENT = "studybuddy:usage-updated"

// The browser's IANA timezone. The backend stores it once, so daily limits follow the student's calendar day
export const TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone
