import { CALENDAR_UPDATED_EVENT } from "@/lib/events";
import type { CalendarColor, CalendarEvent, CalendarEventFields, CalendarLayers, ChangeScope, EventReminder, StudentCalendar } from "@/types/type.ts";
import instance from "./instance";

const changed = <T,>(value: T): T => {
    window.dispatchEvent(new Event(CALENDAR_UPDATED_EVENT));
    return value;
};

const calendarUrl = (id: string) => `/calendar/calendars/${encodeURIComponent(id)}`;
const eventUrl = (id: string) => `/calendar/events/${encodeURIComponent(id)}`;

const CalendarService = {
    calendars: async (): Promise<StudentCalendar[]> => {
        const { data } = await instance.get<{ calendars: StudentCalendar[] }>("/calendar/calendars", { silent: true });
        return data.calendars;
    },

    saveCalendar: async (id: string | null, body: { name: string; color: CalendarColor }): Promise<void> => {
        await (id ? instance.patch(calendarUrl(id), body, { silent: true }) : instance.post("/calendar/calendars", body, { silent: true }));
    },

    removeCalendar: async (id: string, params: { move_to?: string; delete_events?: boolean }): Promise<void> => {
        await instance.delete(calendarUrl(id), { params, silent: true });
        changed(undefined);
    },

    // Days as YYYY-MM-DD, both included
    events: async (from: string, to: string): Promise<CalendarEvent[]> => {
        const { data } = await instance.get<{ events: CalendarEvent[] }>("/calendar/events", { params: { from, to }, silent: true });
        return data.events;
    },

    layers: async (from: string, to: string): Promise<CalendarLayers> => {
        const { data } = await instance.get<CalendarLayers>("/calendar/layers", { params: { from, to }, silent: true });
        return data;
    },

    create: async (fields: CalendarEventFields): Promise<void> => {
        await instance.post("/calendar/events", fields, { silent: true });
        changed(undefined);
    },

    update: async (event: Pick<CalendarEvent, "id" | "version" | "day">, scope: ChangeScope, fields: CalendarEventFields): Promise<void> => {
        await instance.put(eventUrl(event.id), { ...fields, version: event.version, day: event.day, scope }, { silent: true });
        changed(undefined);
    },

    remove: async (event: Pick<CalendarEvent, "id" | "version" | "day">, scope: ChangeScope): Promise<void> => {
        await instance.delete(eventUrl(event.id), { params: { version: event.version, day: event.day, scope }, silent: true });
        changed(undefined);
    },

    reminders: async (from: Date, to: Date): Promise<EventReminder[]> => {
        const params = { from: from.toISOString(), to: to.toISOString() };
        const { data } = await instance.get<{ reminders: EventReminder[] }>("/calendar/reminders", { params, silent: true });
        return data.reminders;
    },
};

export default CalendarService;
