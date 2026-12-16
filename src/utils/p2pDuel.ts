/**
 * サーバー代完全0円・自立型 P2P オンライン対戦モジュール
 * - 同一Wi-Fi / 近くのPC同士: WebRTC DataChannel（招待コードのコピペだけで直接接続・シグナリングサーバー不要）
 * - 同一PCの別ウィンドウ同士: BroadcastChannel による即時自動接続
 */

export type P2PRole = "HOST" | "GUEST";

export interface P2PPeerProfile {
  name: string;
  language: string;
  modelPath: string;
}

export type P2PMessage =
  | { type: "HELLO"; profile: P2PPeerProfile }
  | {
      type: "ARENA_INIT";
      walls: string[];
      hazards: string[];
      items: { x: number; y: number; type: "ENERGY" | "HEAL" | "OVERDRIVE" }[];
      drones: { id: number; x: number; y: number }[];
    }
  | { type: "START_MATCH" }
  | { type: "CODE_UPDATE"; lines: string[] }
  | { type: "HACK_INJECT"; lineIdx: number; payload: string }
  | {
      type: "STATE_SYNC";
      tick: number;
      hostBot: any;
      guestBot: any;
      items: any[];
      drones: any[];
      lasers: any[];
      hostHack: number;
      guestHack: number;
      finished?: { hostWon: boolean };
    };

function encodeSignal(obj: RTCSessionDescriptionInit): string {
  const json = JSON.stringify({ t: obj.type, s: obj.sdp });
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

function decodeSignal(code: string): RTCSessionDescriptionInit {
  const clean = code.trim().replace(/\s+/g, "");
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const parsed = JSON.parse(new TextDecoder().decode(bytes));
  if (!parsed?.t || !parsed?.s) throw new Error("招待コードの形式が正しくありません");
  return { type: parsed.t, sdp: parsed.s };
}

function waitIceComplete(pc: RTCPeerConnection, timeoutMs = 4500): Promise<void> {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve) => {
    const timer = window.setTimeout(resolve, timeoutMs);
    const check = () => {
      if (pc.iceGatheringState === "complete") {
        window.clearTimeout(timer);
        pc.removeEventListener("icegatheringstatechange", check);
        resolve();
      }
    };
    pc.addEventListener("icegatheringstatechange", check);
  });
}

export class ServerlessP2PDuel {
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private bc: BroadcastChannel | null = null;
  private peerId = Math.random().toString(36).slice(2, 10);
  public role: P2PRole = "HOST";
  public connected = false;

  private onOpenCb: (() => void) | null = null;
  private onMessageCb: ((msg: P2PMessage) => void) | null = null;
  private onCloseCb: (() => void) | null = null;

  public onOpen(cb: () => void) {
    this.onOpenCb = cb;
  }
  public onMessage(cb: (msg: P2PMessage) => void) {
    this.onMessageCb = cb;
  }
  public onClose(cb: () => void) {
    this.onCloseCb = cb;
  }

  private createPC(): RTCPeerConnection {
    return new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
    });
  }

  private wireChannel(ch: RTCDataChannel) {
    this.dc = ch;
    ch.onopen = () => {
      this.connected = true;
      this.onOpenCb?.();
    };
    ch.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data) as P2PMessage;
        this.onMessageCb?.(msg);
      } catch {
        // ignore malformed packet
      }
    };
    ch.onclose = () => {
      this.connected = false;
      this.onCloseCb?.();
    };
  }

  /** ホスト: 招待コード（Offer）を生成 */
  public async createRoom(): Promise<string> {
    this.close();
    this.role = "HOST";
    this.pc = this.createPC();
    const ch = this.pc.createDataChannel("repofarm-duel", { ordered: true });
    this.wireChannel(ch);

    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);
    await waitIceComplete(this.pc);
    if (!this.pc.localDescription) throw new Error("招待コードの生成に失敗しました");
    return encodeSignal(this.pc.localDescription);
  }

  /** ゲスト: ホストの招待コードから応答コード（Answer）を生成 */
  public async joinRoom(offerCode: string): Promise<string> {
    this.close();
    this.role = "GUEST";
    this.pc = this.createPC();
    this.pc.ondatachannel = (ev) => {
      this.wireChannel(ev.channel);
    };

    const offer = decodeSignal(offerCode);
    await this.pc.setRemoteDescription(offer);
    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);
    await waitIceComplete(this.pc);
    if (!this.pc.localDescription) throw new Error("応答コードの生成に失敗しました");
    return encodeSignal(this.pc.localDescription);
  }

  /** ホスト: ゲストの応答コードを貼り付けてP2P接続完了 */
  public async acceptAnswer(answerCode: string): Promise<void> {
    if (!this.pc) throw new Error("ルームが作成されていません");
    const answer = decodeSignal(answerCode);
    await this.pc.setRemoteDescription(answer);
  }

  /** 同一PCの別ウィンドウ同士で即座にローカル対戦接続（BroadcastChannel） */
  public connectLocalWindow(): void {
    this.close();
    const bc = new BroadcastChannel("repofarm_local_duel_v1");
    this.bc = bc;
    bc.onmessage = (ev) => {
      const data = ev.data;
      if (!data || data.sender === this.peerId) return;
      if (data.sys === "SEEK") {
        // Become HOST and answer with ACCEPT
        if (!this.connected) {
          this.role = "HOST";
          this.connected = true;
          bc.postMessage({ sender: this.peerId, sys: "ACCEPT" });
          this.onOpenCb?.();
        }
        return;
      }
      if (data.sys === "ACCEPT") {
        if (!this.connected) {
          this.role = "GUEST";
          this.connected = true;
          this.onOpenCb?.();
        }
        return;
      }
      if (data.msg) {
        this.onMessageCb?.(data.msg as P2PMessage);
      }
    };
    // Announce presence
    bc.postMessage({ sender: this.peerId, sys: "SEEK" });
  }

  public send(msg: P2PMessage) {
    if (this.dc && this.dc.readyState === "open") {
      this.dc.send(JSON.stringify(msg));
    } else if (this.bc && this.connected) {
      this.bc.postMessage({ sender: this.peerId, msg });
    }
  }

  public close() {
    this.connected = false;
    try {
      this.dc?.close();
    } catch {}
    try {
      this.pc?.close();
    } catch {}
    try {
      this.bc?.close();
    } catch {}
    this.dc = null;
    this.pc = null;
    this.bc = null;
  }
}
