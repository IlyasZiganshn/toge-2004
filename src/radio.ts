import {tr} from "./i18n"
import { get, set } from "idb-keyval";

const stations = ["FM  78.0", "FM  82.4", "FM  89.1"];
const tracks = ["AFTER RAIN", "LAKE MIST", "REDLINE"];
export class Radio {
  station = Number(localStorage.station) || 0;
  volume = Math.max(0, Math.min(1, Number(localStorage.volume ?? 0.75) || 0));
  pausedByUser = false;
  private player = new Audio();
  private playlist: File[] = [];
  private current = -1;
  active = false;
  private playRequested = false;
  constructor(private refresh: () => void) {
    this.player.onended = () => this.next(1, false);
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
  next(delta: number, manual = true) {
    if (manual) this.pausedByUser = false;
    const count = 3 + this.playlist.length;
    this.station = (this.station + delta + count) % count;
    this.refresh();
  }
  async load(files: FileList) {
    if (!files.length) return;
    this.playlist = Array.from(files);
    this.pausedByUser = false;
    this.current = -1;
    this.station = 3;
    this.refresh();
    try {
      await set("playlist", this.playlist);
    } catch {
      this.notice(tr("temporary"));
    }
  }
  sync(readyToPlay: boolean, radio: boolean, routed = false, directMusicLevel = 1) {
    localStorage.station = String(this.station);
    localStorage.volume = String(this.volume);
    this.player.volume = routed ? 1 : this.volume * directMusicLevel;
    if (this.current !== this.station) {
      this.player.pause();
      if (this.player.src) URL.revokeObjectURL(this.player.src);
      this.current = this.station;
      this.playRequested = false;
      if (this.station >= 3)
        this.player.src = URL.createObjectURL(this.playlist[this.station - 3]);
      else
        this.player.removeAttribute("src");
    }
    this.active = readyToPlay && radio && !this.pausedByUser && this.isExternal;
    this.notice(this.source + "   /   " + this.title + (this.pausedByUser || !radio ? " [PAUSE]" : ""));
    if (!this.active) {
      this.playRequested = false;
      this.player.pause();
    } else if (this.player.paused && !this.playRequested) {
      this.playRequested = true;
      const source = this.player.src;
      void this.player.play().catch((error: unknown) => {
        if (this.player.src !== source || !this.active) return;
        this.playRequested = false;
        if (error instanceof DOMException && error.name === "AbortError") return;
        this.notice(tr("audioBlocked"));
      });
    }
  }
}
