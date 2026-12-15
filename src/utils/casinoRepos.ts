// Curated real-world GitHub OSS repository catalog for Guild Casino "Star High & Low"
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
  { fullName: "tensorflow/tensorflow", language: "C++", stars: 189000, summary: "Google開発の大規模機械学習・深層学習フレームワーク" },
  { fullName: "microsoft/vscode", language: "TypeScript", stars: 169000, summary: "世界中の開発者が使うMicrosoft製コードエディタ" },
  { fullName: "flutter/flutter", language: "Dart", stars: 169500, summary: "単一コードでiOS/Android/Web/PCを動かすUIキット" },
  { fullName: "vercel/next.js", language: "JavaScript", stars: 131000, summary: "ReactベースのフルスタックWebフレームワーク" },
  { fullName: "golang/go", language: "Go", stars: 127000, summary: "Google設計のシンプル＆高速な並行処理プログラミング言語" },
  { fullName: "ollama/ollama", language: "Go", stars: 136000, summary: "手元のPCでローカルLLMを簡単に動かせるランタイム" },
  { fullName: "kubernetes/kubernetes", language: "Go", stars: 114000, summary: "コンテナ運用を自動化するクラウド基盤の事実上の標準" },
  { fullName: "rust-lang/rust", language: "Rust", stars: 103000, summary: "メモリ安全とC++並みの高速性を両立するシステム言語" },
  { fullName: "denoland/deno", language: "Rust", stars: 102000, summary: "セキュリティ重視のモダンTypeScript/JSランタイム" },
  { fullName: "godotengine/godot", language: "C++", stars: 95800, summary: "完全無料・オープンソースの2D/3Dゲームエンジン" },
  { fullName: "excalidraw/excalidraw", language: "TypeScript", stars: 96400, summary: "手描き風ダイアグラムを描けるオンラインホワイトボード" },
  { fullName: "tauri-apps/tauri", language: "Rust", stars: 91200, summary: "RustとWeb技術で超軽量なデスクトップアプリを作るFW" },
  { fullName: "neovim/neovim", language: "Vim Script", stars: 88200, summary: "拡張性と高速性を追求した次世代Vimエディタ" },
  { fullName: "tailwindlabs/tailwindcss", language: "TypeScript", stars: 86500, summary: "ユーティリティクラスで素早く組めるCSSフレームワーク" },
  { fullName: "shadcn-ui/ui", language: "TypeScript", stars: 84200, summary: "コピペで美しく組み込めるReact UIコンポーネント集" },
  { fullName: "sveltejs/svelte", language: "JavaScript", stars: 82100, summary: "仮想DOMを使わずコンパイルで高速化するUIフレームワーク" },
  { fullName: "fastapi/fastapi", language: "Python", stars: 83400, summary: "型ヒントで自動ドキュメント生成もできる高速Python API" },
  { fullName: "supabase/supabase", language: "TypeScript", stars: 80500, summary: "PostgreSQLベースのオープンソースFirebase代替BaaS" },
  { fullName: "oven-sh/bun", language: "Zig", stars: 77400, summary: "Zigで書かれた爆速JavaScriptランタイム＆バンドラ" },
  { fullName: "vitejs/vite", language: "TypeScript", stars: 72600, summary: "瞬時に起動・HMR更新できる次世代フロントエンドビルドツール" },
  { fullName: "junegunn/fzf", language: "Go", stars: 69400, summary: "コマンドラインで爆速あいまい検索ができる必須ツール" },
  { fullName: "zed-industries/zed", language: "Rust", stars: 56800, summary: "Rust製・GPU描画で超高速に動く次世代コードエディタ" },
  { fullName: "BurntSushi/ripgrep", language: "Rust", stars: 52100, summary: "gitignoreを考慮しながら爆速検索するRust製grep" },
  { fullName: "starship/starship", language: "Rust", stars: 48200, summary: "Git状態や言語バージョンを美しく表示する高速プロンプト" },
  { fullName: "astral-sh/uv", language: "Rust", stars: 47600, summary: "pipより10〜100倍速いRust製Pythonパッケージ管理ツール" },
  { fullName: "bigskysoftware/htmx", language: "JavaScript", stars: 43200, summary: "HTML属性だけでAJAXやSPA風更新を実現する軽量ライブラリ" },
  { fullName: "typst/typst", language: "Rust", stars: 39800, summary: "LaTeXより直感的で爆速コンパイルできる次世代組版システム" },
  { fullName: "ziglang/zig", language: "Zig", stars: 38100, summary: "C言語の置き換えを目指すシンプル＆低レイヤー言語" },
  { fullName: "astral-sh/ruff", language: "Rust", stars: 37400, summary: "Rust製で圧倒的な速度を誇るPythonリンター＆フォーマッタ" },
  { fullName: "honojs/hono", language: "TypeScript", stars: 23600, summary: "エッジ環境で超軽量・高速に動く日本発のWebフレームワーク" },
  { fullName: "gleam-lang/gleam", language: "Rust", stars: 19200, summary: "型安全で親切なBEAM/JS向け関数型プログラミング言語" },
  { fullName: "biomejs/biome", language: "Rust", stars: 18400, summary: "PrettierとESLintを統合したRust製超高速フォーマッタ" },
  { fullName: "blender/blender", language: "C++", stars: 14800, summary: "映画・ゲーム制作で使われる本格3Dモデリング＆レンダリングソフト" },
  // Hardcore Systems, Assembly, Compiler & Hardware OSS Repositories
  { fullName: "torvalds/linux", language: "C", stars: 191000, summary: "Linuxカーネル本体のソースツリー（OS・ドライバ・スケジューラ）" },
  { fullName: "NationalSecurityAgency/ghidra", language: "Java", stars: 55400, summary: "NSA開発のリバースエンジニアリング・逆アセンブラ統合基盤" },
  { fullName: "SerenityOS/serenity", language: "C++", stars: 30600, summary: "カーネルからGUI・ブラウザまでスクラッチ開発されたUNIX系OS" },
  { fullName: "llvm/llvm-project", language: "C++", stars: 31800, summary: "Clang・LLD・最適化コンパイラ基盤を提供するLLVMプロジェクト" },
  { fullName: "radareorg/radare2", language: "C", stars: 21400, summary: "バイナリ解析・逆アセンブル・デバッグ用フレームワーク" },
  { fullName: "qemu/qemu", language: "C", stars: 10900, summary: "x86/ARM/RISC-Vなど多アーキテクチャ対応CPUエミュレータ" },
  { fullName: "mit-pdos/xv6-riscv", language: "C", stars: 8200, summary: "MITのOS講義で使われるRISC-V向け教育用UNIXカーネル" },
  { fullName: "sqlite/sqlite", language: "C", stars: 7600, summary: "世界中で最も多く組み込まれている超堅牢なC言語製RDB" },
  { fullName: "YosysHQ/yosys", language: "C++", stars: 3700, summary: "Verilog HDLから論理ゲート回路を合成するオープンソースEDA" },
  { fullName: "verilator/verilator", language: "C++", stars: 3100, summary: "Verilogハードウェア記述を高速C++モデルへ変換するシミュレータ" },
  { fullName: "coreboot/coreboot", language: "C", stars: 2800, summary: "マザーボードの独自BIOSを置き換えるオープンソース・ファームウェア" },
  { fullName: "riscv-software-src/riscv-isa-sim", language: "C++", stars: 2950, summary: "RISC-V命令セットの公式リファレンスCPUシミュレータ（Spike）" },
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

/** Pick a fresh opponent repository that has a different star count and was not recently shown */
export function pickNextCasinoRepo(
  current: CasinoRepoEntry,
  recentNames: string[]
): CasinoRepoEntry {
  const candidates = CASINO_REPOS.filter(
    (r) =>
      r.fullName !== current.fullName &&
      r.stars !== current.stars &&
      !recentNames.includes(r.fullName)
  );
  const pool = candidates.length > 0
    ? candidates
    : CASINO_REPOS.filter((r) => r.fullName !== current.fullName && r.stars !== current.stars);

  // Tighter high-difficulty star-ratio matchmaking (0.55x .. 1.85x) so every round is a genuine challenge!
  const closePool = pool.filter((r) => {
    const ratio = r.stars / Math.max(1, current.stars);
    return ratio >= 0.55 && ratio <= 1.85;
  });
  const finalPool = closePool.length >= 2 && Math.random() < 0.85 ? closePool : pool;
  return finalPool[Math.floor(Math.random() * finalPool.length)];
}

export function pickInitialCasinoPair(): [CasinoRepoEntry, CasinoRepoEntry] {
  const first = CASINO_REPOS[Math.floor(Math.random() * CASINO_REPOS.length)];
  const second = pickNextCasinoRepo(first, [first.fullName]);
  return [first, second];
}

export function getMultiplierForStreak(streak: number): number {
  const table = [1.0, 1.5, 2.2, 3.2, 4.5, 6.5, 9.0, 12.0, 16.0, 22.0];
  if (streak < table.length) return table[streak];
  return Math.round(table[table.length - 1] * Math.pow(1.3, streak - table.length + 1));
}
