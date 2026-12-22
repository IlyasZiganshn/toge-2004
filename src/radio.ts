import {tr} from "./i18n"
import { get, set } from "idb-keyval";
import type { Sound } from "./audio";
const stations = ["FM  78.0", "FM  82.4", "FM  89.1"];
const tracks = ["AFTER RAIN", "LAKE MIST", "REDLINE"];
export class Radio {
  station = Number(localStorage.station) || 0;
  volume = (()=>{const n=Number(localStorage.volume??.75);return Number.isFinite(n)?Math.min(1,Math.max(0,n)):.75})();
  pausedByUser = localStorage.togeCDPaused === '1';
  private loaded: File | null = null;
  private objectURL='';
  private positions: Record<string,number> = (()=>{try{return JSON.parse(localStorage.togeCDTimes||'{}')||{}}catch{return {}}})();
  private id(f:File){return JSON.stringify([f.name,f.size,f.lastModified])}
  private remember(force=false){
    if(!this.loaded || this.player.readyState<1)return;
    const pos=this.player.currentTime,id=this.id(this.loaded);
    if(!Number.isFinite(pos)||(!force&&Math.abs((this.positions[id]||0)-pos)<2))return;
    this.positions[id]=this.player.ended?0:pos; try{localStorage.togeCDTimes=JSON.stringify(this.positions)}catch{}
  }
  private async savePlaylist(){try{await set("playlist",this.playlist)}catch{this.notice(tr("temporary"))}}
  private player = new Audio();
  private playlist: File[] = [];
  private current = -1;
  active = false;
  constructor(private refresh: () => void) {
    this.player.preload='metadata';
    this.player.ontimeupdate=()=>this.remember();
    window.addEventListener('pagehide',()=>this.remember(true));
    this.player.onloadedmetadata=()=>{if(!this.loaded)return;const t=this.positions[this.id(this.loaded)];if(t>0 && t<this.player.duration-.15)this.player.currentTime=t};
    this.player.onended = () => {this.remember(true);this.next(1)};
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
    this.pausedByUser = !this.pausedByUser; this.remember(true);
    this.refresh();
  }
  seek(ratio: number) {
    if (this.isExternal && isFinite(this.player.duration) && this.player.duration > 0) {
      this.player.currentTime = Math.max(0, Math.min(1, ratio)) * this.player.duration;this.remember(true);
    }
  }
  progress() {
    const dur = isFinite(this.player.duration) ? this.player.duration : 0;
    return { cur: this.player.currentTime || 0, dur, paused: this.pausedByUser };
  }
  async restore() {
    const saved=await get("playlist").catch(()=>[]);this.playlist=Array.isArray(saved)?saved.filter(f=>f instanceof File):[];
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
    const existing=new Map(this.playlist.map((f,i)=>[this.id(f),i]));let first=-1;
    for(const f of Array.from(files)){const k=this.id(f);let i=existing.get(k);if(i===undefined){i=this.playlist.length;existing.set(k,i);this.playlist.push(f)}if(first<0)first=i}
    this.select(3+first);await this.savePlaylist();
  }
  async remove(index:number){
    if(!Number.isInteger(index)||index<0||index>=this.playlist.length)return;
    this.remember(true);const [gone]=this.playlist.splice(index,1);delete this.positions[this.id(gone)];
    if(this.station===3+index){this.station=this.playlist.length?3+Math.min(index,this.playlist.length-1):0}
    else if(this.station>3+index)this.station--;
    this.refresh();await this.savePlaylist();
  }

  sync(paused: boolean, radio: boolean, preview = false, routedToBus = false) {
    try{localStorage.station = String(this.station);
    localStorage.volume = String(this.volume);
    localStorage.togeCDPaused=this.pausedByUser?'1':'0';}catch{}
    // Avoid squaring volume when Web Audio musicBus already scales the signal.
    this.player.volume = routedToBus ? 1 : this.volume;
    const target=this.isExternal?this.playlist[this.station-3]:null;
    if (this.loaded !== target || this.current !== this.station && !target) {
      this.remember(true);this.player.pause();
      this.loaded=target||null;
      if(this.objectURL){URL.revokeObjectURL(this.objectURL);this.objectURL=''}
      if(this.loaded){this.objectURL=URL.createObjectURL(this.loaded);this.player.src=this.objectURL}
      else if(this.player.hasAttribute('src')){this.player.removeAttribute('src');this.player.load()}
    }
    this.current=this.station;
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
