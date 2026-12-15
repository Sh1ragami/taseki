// Truly random, non-repeating GitHub OSS repository deck (Curated + Live GitHub API discovery!)
import { getModelPathForLanguage } from "./monster";

export interface CasinoRepoEntry {
  fullName: string;
  owner: string;
  name: string;
  language: string;
  stars: number;
  summary: string;
  url: string;
  modelPath: string;
}

const RAW_CASINO_REPOS: Array<{
  fullName: string;
  language: string;
  stars: number;
  summary: string;
}> = [
  { fullName: "freeCodeCamp/freeCodeCamp", language: "TypeScript", stars: 412000, summary: "無料で学べる世界最大級のプログラミング学習カリキュラム" },
  { fullName: "facebook/react", language: "JavaScript", stars: 234000, summary: "Meta製・Web UI構築の定番JavaScriptライブラリ" },
  { fullName: "vuejs/vue", language: "TypeScript", stars: 208000, summary: "直感的に書けるプログレッシブWebフロントエンドFW" },
  { fullName: "torvalds/linux", language: "C", stars: 191000, summary: "Linuxカーネル本体のソースツリー" },
  { fullName: "tensorflow/tensorflow", language: "C++", stars: 189000, summary: "Google開発の大規模機械学習フレームワーク" },
  { fullName: "flutter/flutter", language: "Dart", stars: 169500, summary: "単一コードでマルチプラットフォームを動かすUIキット" },
  { fullName: "microsoft/vscode", language: "TypeScript", stars: 169000, summary: "世界中の開発者が使うコードエディタ" },
  { fullName: "ollama/ollama", language: "Go", stars: 136000, summary: "手元のPCでローカルLLMを動かせるランタイム" },
  { fullName: "vercel/next.js", language: "JavaScript", stars: 131000, summary: "ReactベースのフルスタックWebフレームワーク" },
  { fullName: "golang/go", language: "Go", stars: 127000, summary: "シンプル＆高速な並行処理プログラミング言語" },
  { fullName: "kubernetes/kubernetes", language: "Go", stars: 114000, summary: "コンテナ運用を自動化するクラウド基盤" },
  { fullName: "rust-lang/rust", language: "Rust", stars: 103000, summary: "メモリ安全と高速性を両立するシステム言語" },
  { fullName: "denoland/deno", language: "Rust", stars: 102000, summary: "セキュリティ重視のTypeScript/JSランタイム" },
  { fullName: "excalidraw/excalidraw", language: "TypeScript", stars: 96400, summary: "手描き風ダイアグラムを描けるホワイトボード" },
  { fullName: "godotengine/godot", language: "C++", stars: 95800, summary: "完全無料・オープンソースの2D/3Dゲームエンジン" },
  { fullName: "tauri-apps/tauri", language: "Rust", stars: 91200, summary: "RustとWeb技術で軽量デスクトップアプリを作るFW" },
  { fullName: "neovim/neovim", language: "Vim Script", stars: 88200, summary: "拡張性と高速性を追求した次世代Vimエディタ" },
  { fullName: "tailwindlabs/tailwindcss", language: "TypeScript", stars: 86500, summary: "ユーティリティクラスで素早く組めるCSSフレームワーク" },
  { fullName: "shadcn-ui/ui", language: "TypeScript", stars: 84200, summary: "美しく組み込めるReact UIコンポーネント集" },
  { fullName: "fastapi/fastapi", language: "Python", stars: 83400, summary: "型ヒントで自動ドキュメント生成できる高速Python API" },
  { fullName: "sveltejs/svelte", language: "JavaScript", stars: 82100, summary: "コンパイルで高速化するUIフレームワーク" },
  { fullName: "supabase/supabase", language: "TypeScript", stars: 80500, summary: "PostgreSQLベースのオープンソースBaaS" },
  { fullName: "oven-sh/bun", language: "Zig", stars: 77400, summary: "Zigで書かれた爆速JavaScriptランタイム" },
  { fullName: "vitejs/vite", language: "TypeScript", stars: 72600, summary: "瞬時に起動できる次世代フロントエンドビルドツール" },
  { fullName: "junegunn/fzf", language: "Go", stars: 69400, summary: "コマンドラインで爆速あいまい検索ができるツール" },
  { fullName: "zed-industries/zed", language: "Rust", stars: 56800, summary: "Rust製・GPU描画で超高速に動く次世代エディタ" },
  { fullName: "NationalSecurityAgency/ghidra", language: "Java", stars: 55400, summary: "NSA開発のリバースエンジニアリング・逆アセンブラ基盤" },
  { fullName: "BurntSushi/ripgrep", language: "Rust", stars: 52100, summary: "爆速検索するRust製grep" },
  { fullName: "starship/starship", language: "Rust", stars: 48200, summary: "Git状態や言語バージョンを表示する高速プロンプト" },
  { fullName: "astral-sh/uv", language: "Rust", stars: 47600, summary: "Rust製超高速Pythonパッケージ管理ツール" },
  { fullName: "bigskysoftware/htmx", language: "JavaScript", stars: 43200, summary: "HTML属性だけでAJAXやSPA風更新を実現" },
  { fullName: "typst/typst", language: "Rust", stars: 39800, summary: "LaTeXより直感的で爆速な次世代組版システム" },
  { fullName: "ziglang/zig", language: "Zig", stars: 38100, summary: "C言語の置き換えを目指す低レイヤー言語" },
  { fullName: "astral-sh/ruff", language: "Rust", stars: 37400, summary: "Rust製超高速Pythonリンター＆フォーマッタ" },
  { fullName: "llvm/llvm-project", language: "C++", stars: 31800, summary: "Clang・最適化コンパイラ基盤のLLVMプロジェクト" },
  { fullName: "SerenityOS/serenity", language: "C++", stars: 30600, summary: "スクラッチ開発されたUNIX系OS" },
  { fullName: "honojs/hono", language: "TypeScript", stars: 23600, summary: "エッジ環境で超軽量に動く日本発のWebフレームワーク" },
  { fullName: "radareorg/radare2", language: "C", stars: 21400, summary: "バイナリ解析・逆アセンブルフレームワーク" },
  { fullName: "gleam-lang/gleam", language: "Rust", stars: 19200, summary: "型安全で親切なBEAM/JS向け関数型言語" },
  { fullName: "biomejs/biome", language: "Rust", stars: 18400, summary: "PrettierとESLintを統合したRust製フォーマッタ" },
  { fullName: "blender/blender", language: "C++", stars: 14800, summary: "本格3Dモデリング＆レンダリングソフト" },
  { fullName: "qemu/qemu", language: "C", stars: 10900, summary: "多アーキテクチャ対応CPUエミュレータ" },
  { fullName: "mit-pdos/xv6-riscv", language: "C", stars: 8200, summary: "RISC-V向け教育用UNIXカーネル" },
  { fullName: "sqlite/sqlite", language: "C", stars: 7600, summary: "世界で最も広く組み込まれるC言語製RDB" },
  { fullName: "YosysHQ/yosys", language: "C++", stars: 3700, summary: "Verilog HDLから論理ゲート回路を合成するEDA" },
  { fullName: "verilator/verilator", language: "C++", stars: 3100, summary: "Verilogハードウェア記述の高速シミュレータ" },
  { fullName: "riscv-software-src/riscv-isa-sim", language: "C++", stars: 2950, summary: "RISC-V公式リファレンスCPUシミュレータ" },
  { fullName: "coreboot/coreboot", language: "C", stars: 2800, summary: "オープンソース・マザーボードファームウェア" },
];

export const CASINO_REPOS: CasinoRepoEntry[] = RAW_CASINO_REPOS.map((r) => {
  const [owner, name] = r.fullName.split("/");
  return {
    fullName: r.fullName,
    owner,
    name,
    language: r.language,
    stars: r.stars,
    summary: r.summary,
    url: `https://github.com/${r.fullName}`,
    modelPath: getModelPathForLanguage(r.language),
  };
});

// Live shuffled deck that mixes curated OSS + live GitHub random pages so repeats NEVER happen until full cycle!
let livePool: CasinoRepoEntry[] = [...CASINO_REPOS];
let shuffledDeck: CasinoRepoEntry[] = [];
let hasFetchedLiveBatch = false;

function fisherYates<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function refillDeck(excludeNames: Set<string>) {
  const fresh = livePool.filter((r) => !excludeNames.has(r.fullName));
  shuffledDeck = fisherYates(fresh.length >= 2 ? fresh : livePool);
}

/** Asynchronously enrich the deck with completely random real GitHub OSS repos across random star bands & sorts */
export async function enrichCasinoDeckFromGitHub(): Promise<void> {
  if (hasFetchedLiveBatch) return;
  hasFetchedLiveBatch = true;
  try {
    const starBands = [
      "stars:200..1500",
      "stars:1500..8000",
      "stars:8000..35000",
      "stars:35000..180000",
    ];
    const sorts = ["stars", "forks", "updated"];
    const band = starBands[Math.floor(Math.random() * starBands.length)];
    const sort = sorts[Math.floor(Math.random() * sorts.length)];
    const page = 1 + Math.floor(Math.random() * 6);
    const res = await fetch(
      `https://api.github.com/search/repositories?q=${encodeURIComponent(band)}&sort=${sort}&order=desc&per_page=30&page=${page}`
    );
    if (!res.ok) return;
    const data = await res.json();
    if (!Array.isArray(data.items)) return;

    const existing = new Set(livePool.map((r) => r.fullName));
    const added: CasinoRepoEntry[] = [];
    for (const item of data.items) {
      if (!item?.full_name || existing.has(item.full_name)) continue;
      if (typeof item.stargazers_count !== "number" || item.stargazers_count < 50) continue;
      const lang = item.language || "TypeScript";
      added.push({
        fullName: item.full_name,
        owner: item.owner?.login || item.full_name.split("/")[0],
        name: item.name || item.full_name.split("/")[1],
        language: lang,
        stars: item.stargazers_count,
        summary: item.description ? String(item.description).slice(0, 90) : "GitHub上の公開オープンソースプロジェクト",
        url: item.html_url || `https://github.com/${item.full_name}`,
        modelPath: getModelPathForLanguage(lang),
      });
      existing.add(item.full_name);
    }
    if (added.length > 0) {
      livePool = [...livePool, ...added];
      // Splice newly discovered repos randomly into the remaining deck!
      shuffledDeck = fisherYates([...shuffledDeck, ...added]);
    }
  } catch {
    // Offline / rate-limited: curated deck works seamlessly
  }
}

/** Draw the next completely random, non-repeating repository from the shuffled deck */
export function pickNextCasinoRepo(
  current: CasinoRepoEntry,
  recentNames: string[]
): CasinoRepoEntry {
  const exclude = new Set([...recentNames, current.fullName]);
  if (shuffledDeck.length === 0) {
    refillDeck(exclude);
  }
  const idx = shuffledDeck.findIndex(
    (r) => r.fullName !== current.fullName && r.stars !== current.stars
  );
  if (idx !== -1) {
    const [picked] = shuffledDeck.splice(idx, 1);
    return picked;
  }
  refillDeck(new Set([current.fullName]));
  return shuffledDeck.pop() || livePool[0];
}

export function pickInitialCasinoPair(): [CasinoRepoEntry, CasinoRepoEntry] {
  // Kick off background live GitHub random discovery
  void enrichCasinoDeckFromGitHub();
  if (shuffledDeck.length < 2) {
    refillDeck(new Set());
  }
  const first = shuffledDeck.pop() || livePool[0];
  const second = pickNextCasinoRepo(first, [first.fullName]);
  return [first, second];
}

export function getMultiplierForStreak(streak: number): number {
  const table = [1.0, 1.5, 2.2, 3.2, 4.5, 6.5, 9.0, 12.0, 16.0, 22.0];
  if (streak < table.length) return table[streak];
  return Math.round(table[table.length - 1] * Math.pow(1.3, streak - table.length + 1));
}
