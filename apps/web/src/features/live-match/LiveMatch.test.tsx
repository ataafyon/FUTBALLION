// @vitest-environment jsdom
import { DEMO_SCRIPT } from "@futballion/match-script";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { placeDemoLineups } from "../live-match-data/lineups";
import { LiveMatch } from "./LiveMatch";

vi.mock("next/dynamic", () => ({ default: () => () => null }));
vi.mock("../match-3d/audio/MatchAudio", () => ({
  MatchAudio: ({ playing }: { playing: boolean }) => <output aria-label="Maç sesi" data-playing={playing} />,
}));

const script = placeDemoLineups(DEMO_SCRIPT);
const celebration = script.actions.find((action) => action.kind === "celebration")!;
const replayStart = celebration.t + celebration.duration;
const now = 1_800_000_000_000;

function advance(ms: number) {
  act(() => vi.advanceTimersByTime(ms));
}

describe("canlı maçta gol tekrarı", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(now);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("etiketi gösterir, skoru korur ve maç sesini durdurur", () => {
    render(<LiveMatch script={script} />);
    advance(replayStart - 500);
    expect(screen.getByLabelText("Skor 1 – 0")).toBeTruthy();
    expect(screen.queryByText("TEKRAR")).toBeNull();
    advance(750);
    expect(screen.getByText("TEKRAR")).toBeTruthy();
    expect(screen.getByLabelText("Skor 1 – 0")).toBeTruthy();
    expect(screen.getByLabelText("Maç sesi").getAttribute("data-playing")).toBe("false");
    advance(12_000);
    expect(screen.queryByText("TEKRAR")).toBeNull();
    expect(screen.getByLabelText("Maç sesi").getAttribute("data-playing")).toBe("true");
  });

  it("gol tekrarları kapalıyken kesintisiz oynatır", () => {
    render(<LiveMatch script={script} />);
    screen.getByText("Yayın ayarları").closest("details")!.open = true;
    fireEvent.click(screen.getByRole("button", { name: "Gol tekrarları: Açık" }));
    expect(screen.getByRole("button", { name: "Gol tekrarları: Kapalı" }).getAttribute("aria-pressed")).toBe("false");
    advance(replayStart + 1000);
    expect(screen.queryByText("TEKRAR")).toBeNull();
    expect(screen.getByLabelText("Skor 1 – 0")).toBeTruthy();
  });

  it("sarınca açık tekrarı atlar", () => {
    render(<LiveMatch script={script} />);
    advance(replayStart + 250);
    expect(screen.getByText("TEKRAR")).toBeTruthy();
    fireEvent.change(screen.getByRole("slider", { name: "Oynatma konumu" }), {
      target: { value: String(replayStart + 1000) },
    });
    expect(screen.queryByText("TEKRAR")).toBeNull();
    advance(1000);
    expect(screen.queryByText("TEKRAR")).toBeNull();
  });

  it("yayın güncellenirken tekrarı korur ve canlıya dönüşte gecikmeyi atlar", () => {
    const { rerender } = render(<LiveMatch script={script} startAt={now} serverNow={now} liveIsGrowing />);
    advance(replayStart + 1000);
    expect(screen.getByText("TEKRAR")).toBeTruthy();
    rerender(<LiveMatch script={{ ...script }} startAt={now} serverNow={Date.now()} liveIsGrowing />);
    expect(screen.getByText("TEKRAR")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Canlıya dön" }));
    expect(screen.queryByText("TEKRAR")).toBeNull();
    expect(screen.getByLabelText("Skor 1 – 0")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Canlı" }).hasAttribute("disabled")).toBe(true);
  });
});
