// Fired by the Settings page so the sidebar picks up a new display name without a reload
export const PROFILE_UPDATED_EVENT = "studybuddy:profile-updated"

// Fired after an action that uses a daily allowance, so "N left today" counters refresh
export const USAGE_UPDATED_EVENT = "studybuddy:usage-updated"

// The browser's IANA timezone. The backend stores it once, so daily limits follow the student's calendar day
export const TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone

// Fired after a card is reviewed, so "due today" counts refresh
export const REVIEW_UPDATED_EVENT = "studybuddy:review-updated"

// Fired when workspaces are created, renamed, archived or deleted, so the switcher refreshes its list
export const WORKSPACES_UPDATED_EVENT = "studybuddy:workspaces-updated"

// Fired when notebook pages are added, renamed, moved, trashed or restored, so the page tree refreshes
export const NOTEBOOK_UPDATED_EVENT = "studybuddy:notebook-updated"

// Fired when a favorite is saved or deleted, so lists and star buttons refresh
export const FAVORITES_UPDATED_EVENT = "studybuddy:favorites-updated"

// Fired when calendar events change, so upcoming reminders are looked up again
export const CALENDAR_UPDATED_EVENT = "studybuddy:calendar-updated"

// Fired when a mail check finds something, so the Mail page refreshes
export const MAIL_UPDATED_EVENT = "studybuddy:mail-updated"

// Fired when a service is connected, disconnected or its settings change
export const INTEGRATIONS_UPDATED_EVENT = "studybuddy:integrations-updated"

// Fired after homework and announcements were copied from Google Classroom
export const CLASSROOM_UPDATED_EVENT = "studybuddy:classroom-updated"
