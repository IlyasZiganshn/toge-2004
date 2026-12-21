import { get, update } from "idb-keyval";
type Entry = {
  id: string;
  mode: string;
  seed: number;
  meters: number;
  seconds: number;
  hits: number;
  weather: number;
  finished: boolean;
};
const names: Record<string, string> = {
  free: "Свободная",
  endless: "Бесконечная",
  sprint: "Спринт",
};
export function record(entry: Entry) {
  if (entry.meters < 1) return;
  void update<Entry[]>("trips", (old) =>
    [entry, ...(old || []).filter((r) => r.id !== entry.id)].slice(0, 100),
  ).catch(() => {});
}
export async function journal(
  root: HTMLElement,
  ranked: boolean,
  seed: number,
) {
  let rows: Entry[] = (await get("trips").catch(() => [])) || [];
  if (ranked)
    rows = rows
      .filter((r) => r.seed === seed && r.finished)
      .sort((a, b) => a.seconds - b.seconds);
  root.replaceChildren();
  if (!rows.length) {
    root.textContent = ranked
      ? "Завершите спринт на маршруте " + seed
      : "Здесь появятся ваши поездки";
    return;
  }
  rows.forEach((r, i) => {
    const line = document.createElement("div");
    for (const value of [
      ranked ? "#" + (i + 1) : names[r.mode],
      String(r.seed),
      (r.meters / 1000).toFixed(2) + " км",
      r.seconds.toFixed(2) + " с",
      String(r.hits),
    ]) {
      const cell = document.createElement("span");
      cell.textContent = value;
      line.append(cell);
    }
    root.append(line);
  });
}
