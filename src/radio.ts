import {tr} from "./i18n"
import { get, set } from "idb-keyval";
import type { Sound } from "./audio";
const stations = ["FM  78.0", "FM  82.4", "FM  89.1"];
const tracks = ["AFTER RAIN", "LAKE MIST", "REDLINE"];
export class Radio {
  station = Number(localStorage.station) || 0;
  volume = Number(localStorage.volume ?? 0.75);
  pausedByUser = false;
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
      this.notice(tr("unsupported"));
    };
  }
  get isExternal() {
    return this.station >= 3;
  }
  get mediaElement() {
    return this.player;
  }
  get playlistNames() {
    return this.playlist.map((f) => f.name.replace(/\.[^.]+$/, ""));
  }
  select(index: number) {
    const count = 3 + this.playlist.length;
    this.station = Math.max(0, Math.min(count - 1, index));
    this.pausedByUser = false;
    this.refresh();
  }
  togglePause() {
    this.pausedByUser = !this.pausedByUser;
    this.refresh();
  }
  seek(ratio: number) {
    if (this.isExternal && isFinite(this.player.duration) && this.player.duration > 0) {
      this.player.currentTime = Math.max(0, Math.min(1, ratio)) * this.player.duration;
    }
  }
  progress() {
    const dur = isFinite(this.player.duration) ? this.player.duration : 0;
    return { cur: this.player.currentTime || 0, dur, paused: this.pausedByUser };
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
    this.pausedByUser = false;
    this.refresh();
  }
  async load(files: FileList) {
    if (!files.length) return;
    this.playlist = Array.from(files);
    this.current = -1;
    this.station = 3;
    this.pausedByUser = false;
    this.refresh();
    try {
      await set("playlist", this.playlist);
    } catch {
      this.notice(tr("temporary"));
    }
  }
  sync(paused: boolean, radio: boolean, preview = false, routedToBus = false) {
    localStorage.station = String(this.station);
    localStorage.volume = String(this.volume);
    // Avoid squaring volume when Web Audio musicBus already scales the signal.
    this.player.volume = routedToBus ? 1 : this.volume;
    if (this.current !== this.station) {
      this.player.pause();
      if (this.player.src) URL.revokeObjectURL(this.player.src);
      this.current = this.station;
      if (this.station >= 3)
        this.player.src = URL.createObjectURL(this.playlist[this.station - 3]);
    }
    this.active = (!paused || preview) && radio && !this.pausedByUser && this.station >= 3;
    if (!this.active) this.player.pause();
    else if (this.player.paused) void this.player.play().catch(() => {});
    this.notice(this.source + "   /   " + this.title + (this.pausedByUser ? " [PAUSE]" : ""));
  }
  update(sound: Sound, enabled: boolean) {
    sound.attachMedia(this.player);
    sound.station = Math.min(this.station, 2);
    sound.volume = this.volume;
    return enabled && !this.pausedByUser && this.station < 3;
  }
}
