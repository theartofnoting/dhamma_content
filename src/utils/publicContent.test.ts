import assert from "node:assert/strict";
import test from "node:test";
import type { ActivityEvent, GoogleFormTab } from "../types/archive";
import { getUsableForms, isPastEvent, todayKey } from "./publicContent";

const event = (over: Partial<ActivityEvent>): ActivityEvent => ({
  id: "e",
  title: "Sitting",
  eventType: "Group Sitting",
  startDate: "2026-11-22",
  endDate: "2026-11-22",
  timeRange: "",
  locationOrLink: "",
  teacher: "",
  status: "Registration Open",
  description: "",
  ...over,
});

test("an event ends after its last day, whatever its saved status says", () => {
  assert.equal(isPastEvent(event({}), "2026-11-22"), false);
  assert.equal(isPastEvent(event({}), "2026-11-23"), true);
  assert.equal(
    isPastEvent(event({ endDate: "2026-12-31" }), "2026-12-24"),
    false
  );
  assert.equal(isPastEvent(event({ endDate: "" }), "2026-12-24"), true);
  assert.equal(isPastEvent(event({ status: "Completed" }), "2026-01-01"), true);
});

test("todayKey uses the local calendar day", () => {
  assert.equal(todayKey(new Date(2026, 0, 5, 23, 59)), "2026-01-05");
});

test("forms without a Google Form link are not offered to visitors", () => {
  const form = (id: string, url: string): GoogleFormTab => ({
    id,
    label: id,
    description: "",
    rawUrl: url,
    embedUrl: "",
    heightPx: 700,
  });
  const usable = getUsableForms([
    form("empty", ""),
    form("bad", "https://example.com/x"),
    form("ok", "https://docs.google.com/forms/d/e/1FAIpQLSabc123/viewform"),
  ]);
  assert.deepEqual(
    usable.map((f) => f.id),
    ["ok"]
  );
});
