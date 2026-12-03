import { type Calendar } from "../lib/calendar";

const day = "2030-01-08";
const calendar: Calendar = {
  players: [
    { id: "p", first_name: "Deniz", last_name: "Kaya", position: "MF" },
    { id: "k", first_name: "Emre", last_name: "Taş", position: "GK" },
  ],
  matches: [{ id: "m", name: "Gölge Birlik", kickoff_at: `${day}T14:00:00+03:00` }],
  sessions: [],
  schedule: {
    weekdays: [1, 2, 3, 4, 5, 6, 7], start_minute: 300, duration: 90,
    player_ids: [], focus: "attack", intensity: "medium",
  },
};

export async function loadTrainingCalendar() {
  return structuredClone(calendar);
}

export async function saveTrainingCalendar(kind: string, form: FormData) {
  if (kind !== "session") throw new Error("Seans işlemi bekleniyordu.");
  const id = String(form.get("session")) || String(calendar.sessions.length + 1);
  const session: Calendar["sessions"][number] = {
    id,
    starts_at: `${form.get("day")}T${form.get("time")}:00+03:00`,
    duration: Number(form.get("duration")),
    player_ids: form.getAll("players").map(String),
    intensity: String(form.get("intensity")) as Calendar["sessions"][number]["intensity"],
    focus: String(form.get("focus")) as Calendar["sessions"][number]["focus"],
  };
  calendar.sessions = [...calendar.sessions.filter((row) => row.id !== id), session];
  return null;
}

