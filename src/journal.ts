import {tr} from "./i18n"
import { get, update } from "idb-keyval";
type Entry = {
  id: string;
  mode: string;eventId?:string;
  pilot?: string;
  seed: number;
  meters: number;
  seconds: number;
  hits: number;
  weather: number;
  finished: boolean;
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
  seed:number,eventId:string,
) {
  let rows: Entry[] = (await get("trips").catch(() => [])) || [];
  if (ranked)
    rows = rows
      .filter((r) => (r.eventId??String(r.seed))===eventId && r.finished)
      .sort((a, b) => a.seconds - b.seconds);
  root.replaceChildren();
  if (!rows.length) {
    root.textContent = ranked
      ? tr("emptyRank")+" " + seed
      : tr("empty");
    return;
  }
  rows.forEach((r, i) => {
    const line = document.createElement("div");
    const name = tr(r.mode==="up"||r.mode==="down"||r.mode==="daily"?r.mode:r.mode==="sprint"?"sprint":r.mode==="endless"?"shortEndless":"shortFree");
    for (const value of [
      ranked ? "#" + (i + 1) + (r.pilot ? " " + r.pilot : "") : name + (r.pilot ? " · " + r.pilot : ""),
      String(r.seed),
      (r.meters / 1000).toFixed(2) + " "+tr("km"),
      r.seconds.toFixed(2) + " "+tr("sec"),
      String(r.hits),
    ]) {
      const cell = document.createElement("span");
      cell.textContent = value;
      line.append(cell);
    }
    root.append(line);
  });
}
