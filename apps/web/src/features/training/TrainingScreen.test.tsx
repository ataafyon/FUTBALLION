// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { TrainingScreen } from "./TrainingScreen";
import { loadTrainingCalendar, saveTrainingCalendar } from "./lib/actions";
import { addDays, localDay, weekStart, type Calendar } from "./lib/calendar";

vi.mock("./lib/actions", () => ({
  loadTrainingCalendar: vi.fn(),
  saveTrainingCalendar: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("seansı ekler ve düzenler, maç saatini gösterir", async () => {
  const day = addDays(localDay(new Date()), 1);
  const start = `${day}T14:00:00+03:00`;
  const calendar: Calendar = {
    players: [{ id: "p", first_name: "Deniz", last_name: "Kaya" }],
    matches: [{ id: "m", name: "Gölge Birlik", kickoff_at: start }],
    sessions: [],
    schedule: { weekdays: [1, 2, 3, 4, 5, 6, 7], start_minute: 300, duration: 90, player_ids: [], focus: "attack", intensity: "medium" },
  };
  vi.mocked(loadTrainingCalendar).mockResolvedValue(calendar);
  vi.mocked(saveTrainingCalendar).mockImplementation(async (kind, form) => {
    expect(kind).toBe("session");
    calendar.sessions = [{
      id: "s", starts_at: start, duration: Number(form.get("duration")),
      player_ids: form.getAll("players").map(String), intensity: "medium", focus: "attack",
    }];
    vi.mocked(loadTrainingCalendar).mockResolvedValue({ ...calendar });
    return null;
  });

  render(createElement(TrainingScreen));
  if (day > addDays(weekStart(new Date()), 6)) {
    fireEvent.click(await screen.findByRole("button", { name: "Sonraki hafta" }));
  }
  fireEvent.click(await screen.findByRole("button", { name: "Seans ekle" }));
  expect(screen.getByText(/Isınma 13:30/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Tarih"), { target: { value: day } });
  fireEvent.change(screen.getByLabelText("Saat"), { target: { value: "14:00" } });
  fireEvent.click(screen.getByLabelText("Deniz Kaya"));
  fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));
  fireEvent.click(await screen.findByRole("button", { name: "Düzenle" }));
  expect((screen.getByLabelText("Deniz Kaya") as HTMLInputElement).checked).toBe(true);
  fireEvent.change(screen.getByLabelText("Süre"), { target: { value: "120" } });
  fireEvent.click(screen.getByRole("button", { name: "Kaydet" }));

  await waitFor(() => expect(saveTrainingCalendar).toHaveBeenCalledTimes(2));
  expect(vi.mocked(saveTrainingCalendar).mock.calls[1]?.[1].get("session")).toBe("s");
  expect(calendar.sessions[0]?.duration).toBe(120);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(screen.queryByText(/çakışma|öneri|uygun saat/i)).toBeNull();
});
