import { get, set } from "idb-keyval";
import type { Sound } from "./audio";
const stations = ["FM  78.0", "FM  82.4", "FM  89.1"];
const tracks = ["AFTER RAIN", "LAKE MIST", "REDLINE"];
export class Radio {
  station = Number(localStorage.station) || 0;
  volume = Number(localStorage.volume ?? 0.75);
  private player = new Audio();
  private playlist: File[] = [];
  private current = -1;
  active = false;
  constructor(private refresh: () => void) {
    this.player.onended = () => this.next(1);
    this.player.onerror = () => {
      this.active = false;
      this.station = 0;
      this.refresh();
      this.notice("Формат записи не поддерживается");
    };
  }
  async restore() {
    this.playlist = (await get("playlist").catch(() => [])) || [];
    if (this.station >= 3 + this.playlist.length) this.station = 0;
    this.refresh();
  }
  private notice(t: string) {
    document.getElementById("track")!.textContent = t;
  }
  get source() {
    return (
      stations[this.station] ||
      "CD " + String(this.station - 2).padStart(2, "0")
    );
  }
  get title() {
    return (
      tracks[this.station] ??
      this.playlist[this.station - 3]?.name.replace(/\.[^.]+$/, "") ??
      ""
    );
  }
  next(delta: number) {
    const count = 3 + this.playlist.length;
    this.station = (this.station + delta + count) % count;
    this.refresh();
  }
  async load(files: FileList) {
    if (!files.length) return;
    this.playlist = Array.from(files);
    this.current = -1;
    this.station = 3;
    this.refresh();
    try {
      await set("playlist", this.playlist);
    } catch {
      this.notice("Записи доступны до закрытия страницы");
    }
  }
  sync(paused: boolean, radio: boolean) {
    localStorage.station = String(this.station);
    localStorage.volume = String(this.volume);
    this.player.volume = this.volume;
    if (this.current !== this.station) {
      this.player.pause();
      if (this.player.src) URL.revokeObjectURL(this.player.src);
      this.current = this.station;
      if (this.station >= 3)
        this.player.src = URL.createObjectURL(this.playlist[this.station - 3]);
    }
    this.active = !paused && radio && this.station >= 3;
    if (!this.active) this.player.pause();
    else if (this.player.paused) void this.player.play().catch(() => {});
    this.notice(this.source + "   /   " + this.title);
  }
  update(sound: Sound, enabled: boolean) {
    sound.station = Math.min(this.station, 2);
    sound.volume = this.volume;
    return enabled && this.station < 3;
  }
}
