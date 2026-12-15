import type { CupId, RivalEntry } from "./battle";
import { RIVAL_ROSTER } from "./battle";

export type ExploreCategory = "CORE" | "OPTIMIZE" | "TECH";

export interface RepoFileNode {
  path: string;
  name: string;
  folder: string;
  language: string;
  lines: string[];
}

export interface ExploreTarget {
  id: string;
  category: ExploreCategory;
  badge: string;
  label: string;
  missionHint: string;
  filePath: string;
  targetLine: number; // 1-based line number
  explanation: string;
  improvementTip: string;
  baseScore: number;
}

export interface RepoExploreMap {
  repoFullName: string;
  repoOwner: string;
  repoName: string;
  description: string;
  language: string;
  stars: number;
  repoUrl: string;
  readmeText: string;
  files: RepoFileNode[];
  targets: ExploreTarget[];
  isLiveGitHub: boolean;
}

export const CATEGORY_META: Record<
  ExploreCategory,
  { icon: string; name: string; color: string; bg: string; border: string }
> = {
  CORE: {
    icon: "CORE",
    name: "コア中枢",
    color: "#38bdf8",
    bg: "rgba(56, 189, 248, 0.16)",
    border: "rgba(56, 189, 248, 0.55)",
  },
  OPTIMIZE: {
    icon: "PERF",
    name: "改善スポット",
    color: "#fbbf24",
    bg: "rgba(251, 191, 36, 0.18)",
    border: "rgba(251, 191, 36, 0.6)",
  },
  TECH: {
    icon: "STACK",
    name: "技術スタック",
    color: "#34d399",
    bg: "rgba(52, 211, 153, 0.16)",
    border: "rgba(52, 211, 153, 0.55)",
  },
};

function makeFile(path: string, language: string, content: string): RepoFileNode {
  const parts = path.split("/");
  const name = parts[parts.length - 1];
  const folder = parts.length > 1 ? parts.slice(0, -1).join("/") : "/";
  return {
    path,
    name,
    folder,
    language,
    lines: content.replace(/\r\n/g, "\n").split("\n").slice(0, 75),
  };
}

/**
 * Curated, authentic multi-file repository maps tailored to language/project style.
 * Used as instant offline/rate-limit fallback so 60s Exploration Duel NEVER fails!
 */
function buildCuratedExploreMap(rival: RivalEntry): RepoExploreMap {
  const owner = rival.repoData.owner?.login || "oss";
  const name = rival.repoData.name || "project";
  const lang = rival.repoData.language || "TypeScript";
  const fullName = `${owner}/${name}`;
  const lowerLang = lang.toLowerCase();

  if (lowerLang === "python") {
    const files: RepoFileNode[] = [
      makeFile(
        "README.md",
        "Markdown",
        `# ${name}\n\n${rival.tagline}\n\n## Architecture\n- Fast async API router in \`app/main.py\`\n- Data deduplication pipeline in \`app/services/matcher.py\`\n- Dependency manifest in \`pyproject.toml\``
      ),
      makeFile(
        "pyproject.toml",
        "TOML",
        `[project]\nname = "${name}"\nversion = "2.4.0"\nrequires-python = ">=3.11"\ndependencies = [\n  "fastapi>=0.115.0",\n  "pydantic>=2.9.0",\n  "uvicorn[standard]>=0.32.0",\n]`
      ),
      makeFile(
        "app/main.py",
        "Python",
        `from fastapi import FastAPI\nfrom app.services.matcher import find_shared_repos\n\napp = FastAPI(title="${name}")\n\n@app.get("/health")\nasync def health_check():\n    return {"status": "ok"}\n\n@app.post("/match")\nasync def match_endpoint(a: list[str], b: list[str]):\n    return {"matches": find_shared_repos(a, b)}`
      ),
      makeFile(
        "app/services/matcher.py",
        "Python",
        `def normalize_tag(tag: str) -> str:\n    return tag.strip().lower()\n\ndef find_shared_repos(left: list[str], right: list[str]) -> list[str]:\n    result = []\n    for item in left:\n        # O(N*M) linear scan inside loop!\n        if item in right and item not in result:\n            result.append(item)\n    return result\n\ndef score_repo(stars: int, forks: int) -> int:\n    return stars * 2 + forks`
      ),
      makeFile(
        "app/models/schema.py",
        "Python",
        `from pydantic import BaseModel\n\nclass RepoSummary(BaseModel):\n    owner: str\n    name: str\n    stars: int = 0\n    language: str = "Python"`
      ),
      makeFile(
        "tests/test_matcher.py",
        "Python",
        `from app.services.matcher import find_shared_repos\n\ndef test_shared_basic():\n    assert find_shared_repos(["a", "b"], ["b", "c"]) == ["b"]`
      ),
    ];

    return {
      repoFullName: fullName,
      repoOwner: owner,
      repoName: name,
      description: rival.tagline,
      language: lang,
      stars: rival.repoData.stargazers_count,
      repoUrl: rival.repoUrl,
      readmeText: files[0]?.lines.join("\n") || `# ${name}\n\n${rival.tagline}`,
      files,
      isLiveGitHub: false,
      targets: [
        {
          id: "core",
          category: "CORE",
          badge: "コア中枢",
          label: "アプリ起動・APIエントリーポイント",
          missionHint: "FastAPIアプリを生成して起動している中枢ファイルを探せ",
          filePath: "app/main.py",
          targetLine: 4,
          explanation: "`app/main.py` の `FastAPI(...)` が全リクエストの入り口となる中枢ノードです。",
          improvementTip: "初見のPythonリポジトリは `app/main.py` や `src/__init__.py` から辿ると全体像が最速で掴めます。",
          baseScore: 950,
        },
        {
          id: "opt",
          category: "OPTIMIZE",
          badge: "改善スポット",
          label: "計算量 O(N×M) のリスト線形検索",
          missionHint: "サービス層にあるループ内の遅い線形検索（`in list`）を見つけろ",
          filePath: "app/services/matcher.py",
          targetLine: 8,
          explanation: "ループ内で `item in right` を行うと O(N×M) になり、要素数が増えると急激に遅くなります。",
          improvementTip: "改善例: `right_set = set(right)` に変換すれば `O(N + M)` へ劇的に高速化できます。",
          baseScore: 1100,
        },
        {
          id: "tech",
          category: "TECH",
          badge: "技術スタック",
          label: "主要依存ライブラリ定義",
          missionHint: "プロジェクトの主要パッケージ一覧が宣言されている設定ファイルを探せ",
          filePath: "pyproject.toml",
          targetLine: 6,
          explanation: "`pyproject.toml` の `dependencies` を見ると使用フレームワークとPython要件が一目で分かります。",
          improvementTip: "依存定義ファイルを最初に見るだけで、技術構成の8割を10秒以内に把握できます。",
          baseScore: 850,
        },
      ],
    };
  }

  if (lowerLang === "c" || lowerLang === "c++" || lowerLang === "assembly" || lowerLang === "verilog") {
    const files: RepoFileNode[] = [
      makeFile(
        "README.md",
        "Markdown",
        `# ${name}\n\n${rival.tagline}\n\n## Architecture\n- \`boot/entry.S\` — RISC-V 64-bit cold boot & stack setup\n- \`rtl/alu_core.v\` — 32-bit hardware ALU Verilog module\n- \`kernel/mm/page_alloc.c\` — physical frame allocator\n- \`kernel/sched/task.c\` — cooperative round-robin scheduler\n- \`Makefile\` — cross-compiler toolchain & linker flags`
      ),
      makeFile(
        "Makefile",
        "Makefile",
        `ARCH ?= riscv64\nCC := $(ARCH)-unknown-elf-gcc\nLD := $(ARCH)-unknown-elf-ld\nCFLAGS := -O2 -Wall -ffreestanding -nostdlib -mcmodel=medany\nLDFLAGS := -T linker.ld -z max-page-size=4096\n\nTARGET := build/${name}.elf\nOBJS := boot/entry.o kernel/mm/page_alloc.o kernel/sched/task.o\n\nall: $(TARGET)\n\t$(LD) $(LDFLAGS) -o $@ $(OBJS)`
      ),
      makeFile(
        "boot/entry.S",
        "Assembly",
        `.section .text.boot\n.global _start\n\n_start:\n    # Disable machine interrupts during early boot\n    csrw mie, zero\n    csrw mip, zero\n\n    # Setup 16KB per-hart kernel stack pointer\n    la sp, _boot_stack_top\n    csrr t0, mhartid\n    slli t1, t0, 14\n    sub sp, sp, t1\n\n    # Zero BSS segment before jumping to C kernel\n    la a0, _bss_start\n    la a1, _bss_end\n1:\n    bgeu a0, a1, 2f\n    sd zero, 0(a0)\n    addi a0, a0, 8\n    j 1b\n2:\n    call kernel_main\n    wfi\n    j 2b`
      ),
      makeFile(
        "rtl/alu_core.v",
        "Verilog",
        `module alu_core #(\n    parameter WIDTH = 32\n) (\n    input  wire [WIDTH-1:0] a,\n    input  wire [WIDTH-1:0] b,\n    input  wire [2:0]       op,\n    output reg  [WIDTH-1:0] y,\n    output wire             zero\n);\n    always @(*) begin\n        case (op)\n            3'b000: y = a + b;\n            3'b001: y = a - b;\n            3'b010: y = a & b;\n            3'b011: y = a | b;\n            3'b100: y = a ^ b;\n            3'b101: y = a << b[4:0];\n            default: y = {WIDTH{1'b0}};\n        endcase\n    end\n    assign zero = (y == {WIDTH{1'b0}});\nendmodule`
      ),
      makeFile(
        "kernel/mm/page_alloc.c",
        "C",
        `#include <stdint.h>\n#include <stddef.h>\n\n#define MAX_FRAMES 4096\nstatic uint8_t frame_bitmap[MAX_FRAMES];\n\n/* Linear O(N^2) contiguous frame scan — bottleneck under high fragmentation! */\nint alloc_contiguous_pages(size_t count) {\n    for (size_t i = 0; i + count <= MAX_FRAMES; i++) {\n        size_t ok = 1;\n        for (size_t j = 0; j < count; j++) {\n            if (frame_bitmap[i + j] != 0) {\n                ok = 0;\n                break;\n            }\n        }\n        if (ok) {\n            for (size_t j = 0; j < count; j++) frame_bitmap[i + j] = 1;\n            return (int)i;\n        }\n    }\n    return -1;\n}\n\nvoid free_pages(size_t start, size_t count) {\n    for (size_t i = 0; i < count && start + i < MAX_FRAMES; i++) {\n        frame_bitmap[start + i] = 0;\n    }\n}`
      ),
      makeFile(
        "kernel/sched/task.c",
        "C",
        `#include <stdint.h>\n\ntypedef struct {\n    uint64_t pid;\n    uint64_t sp;\n    uint8_t  state;\n} task_t;\n\nstatic task_t tasks[32];\nstatic uint32_t current_idx = 0;\n\nvoid schedule_next(void) {\n    current_idx = (current_idx + 1) & 31;\n    if (tasks[current_idx].state == 1) {\n        /* context_switch(&tasks[prev], &tasks[current_idx]); */\n    }\n}`
      ),
    ];

    return {
      repoFullName: fullName,
      repoOwner: owner,
      repoName: name,
      description: rival.tagline,
      language: lang,
      stars: rival.repoData.stargazers_count,
      repoUrl: rival.repoUrl,
      readmeText: files[0].lines.join("\n"),
      files,
      isLiveGitHub: false,
      targets: [
        {
          id: "core",
          category: "CORE",
          badge: "コア中枢",
          label: "アセンブリ起動エントリー (_start → kernel_main)",
          missionHint: "BSS初期化のあと C カーネル本体 `kernel_main` を呼び出すアセンブリ行を探せ",
          filePath: "boot/entry.S",
          targetLine: 23,
          explanation: "`boot/entry.S` でスタック初期化とBSSゼロクリアを終えた直後に `call kernel_main` でC世界へ遷移します。",
          improvementTip: "OS・組み込みリポジトリでは `.S` の `_start` から `call` 先を追うのが最速の起点です。",
          baseScore: 1050,
        },
        {
          id: "optimize",
          category: "OPTIMIZE",
          badge: "改善スポット",
          label: "O(N^2) 連続ページフレーム探索",
          missionHint: "物理メモリ確保で二重ループ線形スキャンを行っている `alloc_contiguous_pages` を探せ",
          filePath: "kernel/mm/page_alloc.c",
          targetLine: 9,
          explanation: "ビットマップを毎回先頭から二重ループ探索しており、バディアロケータやフリーリストで O(log N) 化できます。",
          improvementTip: "低レイヤーではビットマップ線形探索やロック競合が最大の性能ボトルネックになります。",
          baseScore: 1200,
        },
        {
          id: "tech",
          category: "TECH",
          badge: "技術スタック",
          label: "クロスコンパイラ＆リンカスクリプト定義",
          missionHint: "ターゲットアーキテクチャと `-ffreestanding` ビルド設定が書かれたファイルを探せ",
          filePath: "Makefile",
          targetLine: 4,
          explanation: "`Makefile` の `ARCH` と `CFLAGS` を見ることで、RISC-V ベアメタル環境向けビルド構成が一目で分かります。",
          improvementTip: "C/ハードウェア系リポでは `Makefile` / `CMakeLists.txt` が技術スタックの地図になります。",
          baseScore: 900,
        },
      ],
    };
  }

  if (lowerLang === "rust") {
    const files: RepoFileNode[] = [
      makeFile(
        "README.md",
        "Markdown",
        `# ${name}\n\n${rival.tagline}\n\n## Layout\n- \`Cargo.toml\` — crate metadata & dependencies\n- \`src/main.rs\` — binary entrypoint\n- \`src/engine/index.rs\` — search & indexing core`
      ),
      makeFile(
        "Cargo.toml",
        "TOML",
        `[package]\nname = "${name}"\nversion = "1.8.0"\nedition = "2021"\n\n[dependencies]\ntokio = { version = "1", features = ["full"] }\nserde = { version = "1", features = ["derive"] }`
      ),
      makeFile(
        "src/main.rs",
        "Rust",
        `mod engine;\n\n#[tokio::main]\nasync fn main() {\n    let engine = engine::index::SearchIndex::new();\n    println!("Booting {} with {} entries", "${name}", engine.len());\n}`
      ),
      makeFile(
        "src/engine/index.rs",
        "Rust",
        `pub struct SearchIndex {\n    items: Vec<String>,\n}\n\nimpl SearchIndex {\n    pub fn new() -> Self { Self { items: Vec::new() } }\n    pub fn len(&self) -> usize { self.items.len() }\n\n    pub fn find_duplicates(&self, incoming: &[String]) -> Vec<String> {\n        let mut dup = Vec::new();\n        for k in incoming {\n            // Nested scan O(N*M) + unnecessary clone!\n            if self.items.iter().any(|x| x == k) {\n                dup.push(k.clone());\n            }\n        }\n        dup\n    }\n}`
      ),
      makeFile(
        "src/engine/mod.rs",
        "Rust",
        `pub mod index;\npub mod metrics;`
      ),
      makeFile(
        "src/engine/metrics.rs",
        "Rust",
        `pub fn throughput_per_sec(ops: u64, ms: u64) -> f64 {\n    if ms == 0 { return 0.0; }\n    (ops as f64) / (ms as f64 / 1000.0)\n}`
      ),
    ];

    return {
      repoFullName: fullName,
      repoOwner: owner,
      repoName: name,
      description: rival.tagline,
      language: lang,
      stars: rival.repoData.stargazers_count,
      repoUrl: rival.repoUrl,
      readmeText: files[0]?.lines.join("\n") || `# ${name}\n\n${rival.tagline}`,
      files,
      isLiveGitHub: false,
      targets: [
        {
          id: "core",
          category: "CORE",
          badge: "コア中枢",
          label: "バイナリ起動エントリーポイント",
          missionHint: "非同期ランタイムを起動する `main` 関数を探せ",
          filePath: "src/main.rs",
          targetLine: 4,
          explanation: "`#[tokio::main] async fn main()` がこのRustプロジェクトの起動中枢です。",
          improvementTip: "Rustクレートは `src/main.rs` または `src/lib.rs` の `mod` 宣言からモジュール構造を追えます。",
          baseScore: 950,
        },
        {
          id: "opt",
          category: "OPTIMIZE",
          badge: "改善スポット",
          label: "O(N×M) ネスト探索＋不要クローン",
          missionHint: "`engine` 内の重複チェックで二重スキャンになっている行を突け",
          filePath: "src/engine/index.rs",
          targetLine: 13,
          explanation: "`Vec::iter().any(...)` をループ内で回すと O(N×M) の計算量になります。",
          improvementTip: "改善例: `HashSet<&str>` を使えば探索が平均 O(1) になり、余分な `.clone()` も削減できます。",
          baseScore: 1100,
        },
        {
          id: "tech",
          category: "TECH",
          badge: "技術スタック",
          label: "クレート依存関係マニフェスト",
          missionHint: "`tokio` や `serde` が定義されているマニフェストを探せ",
          filePath: "Cargo.toml",
          targetLine: 7,
          explanation: "`Cargo.toml` の `[dependencies]` で非同期ランタイムやシリアライズ基盤を即確認できます。",
          improvementTip: "フィーチャーフラグ（features = ['full']）は必要な機能だけに絞るとビルドも高速化します。",
          baseScore: 850,
        },
      ],
    };
  }

  // Default: TypeScript / JavaScript / Go / Web OSS structure
  const files: RepoFileNode[] = [
    makeFile(
      "README.md",
      "Markdown",
      `# ${name}\n\n${rival.tagline}\n\n## Project Structure\n- \`package.json\` — scripts & core dependencies\n- \`src/index.ts\` — application bootstrap\n- \`src/core/diffEngine.ts\` — matching & scoring pipeline\n- \`src/ui/renderCard.ts\` — preview renderer`
    ),
    makeFile(
      "package.json",
      "JSON",
      `{\n  "name": "${name}",\n  "version": "3.1.0",\n  "type": "module",\n  "dependencies": {\n    "react": "^19.0.0",\n    "typescript": "^5.7.0",\n    "vite": "^7.0.0"\n  }\n}`
    ),
    makeFile(
      "src/index.ts",
      "TypeScript",
      `import { computeHotspots } from "./core/diffEngine";\nimport { renderSummary } from "./ui/renderCard";\n\nexport function bootstrapApp(commits: string[], watched: string[]) {\n  const hits = computeHotspots(commits, watched);\n  return renderSummary("${name}", hits.length);\n}`
    ),
    makeFile(
      "src/core/diffEngine.ts",
      "TypeScript",
      `export function normalizePath(p: string): string {\n  return p.trim().replace(/^\\.\\//, "");\n}\n\nexport function computeHotspots(commits: string[], watched: string[]): string[] {\n  const matched: string[] = [];\n  for (const file of commits) {\n    // Bottleneck: O(N*M) array.includes inside loop!\n    if (watched.includes(file) && !matched.includes(file)) {\n      matched.push(file);\n    }\n  }\n  return matched;\n}`
    ),
    makeFile(
      "src/ui/renderCard.ts",
      "TypeScript",
      `export function renderSummary(title: string, count: number): string {\n  const safeTitle = title.replace(/[<>]/g, "");\n  return \`[\${safeTitle}] Active hotspots: \${count}\`;\n}`
    ),
    makeFile(
      "src/utils/cache.ts",
      "TypeScript",
      `export class LruCache<K, V> {\n  private map = new Map<K, V>();\n  constructor(private limit = 32) {}\n  get(k: K) { return this.map.get(k); }\n  set(k: K, v: V) {\n    if (this.map.size >= this.limit) {\n      const first = this.map.keys().next().value;\n      if (first !== undefined) this.map.delete(first);\n    }\n    this.map.set(k, v);\n  }\n}`
    ),
  ];

  return {
    repoFullName: fullName,
    repoOwner: owner,
    repoName: name,
    description: rival.tagline,
    language: lang,
    stars: rival.repoData.stargazers_count,
    repoUrl: rival.repoUrl,
    readmeText: files[0]?.lines.join("\n") || `# ${name}\n\n${rival.tagline}`,
    files,
    isLiveGitHub: false,
    targets: [
      {
        id: "core",
        category: "CORE",
        badge: "コア中枢",
        label: "アプリ起動・ブートストラップ処理",
        missionHint: "`src/` 直下でアプリ全体を起動しているエントリー関数を探せ",
        filePath: "src/index.ts",
        targetLine: 4,
        explanation: "`src/index.ts` の `bootstrapApp` がコアエンジンとUIを繋ぐ司令塔になっています。",
        improvementTip: "TS/JSリポジトリは `src/index.ts` や `src/main.tsx` の import 関係を見ると設計が一瞬で読めます。",
        baseScore: 950,
      },
      {
        id: "opt",
        category: "OPTIMIZE",
        badge: "改善スポット",
        label: "ループ内 `.includes()` の O(N×M) 計算量",
        missionHint: "`core` フォルダ内のファイルで、ループ中に配列検索している遅い行を突け",
        filePath: "src/core/diffEngine.ts",
        targetLine: 9,
        explanation: "`for` ループ内で `watched.includes(file)` を呼ぶと O(N×M) になり、大規模リポジトリで詰まります。",
        improvementTip: "改善例: `const watchedSet = new Set(watched)` に変えれば O(1) ルックアップで O(N + M) に改善できます。",
        baseScore: 1100,
      },
      {
        id: "tech",
        category: "TECH",
        badge: "技術スタック",
        label: "依存ライブラリ・フレームワーク宣言",
        missionHint: "使用している主要フレームワークが書かれた設定ファイルを探せ",
        filePath: "package.json",
        targetLine: 6,
        explanation: "`package.json` の `dependencies` から React / TypeScript / Vite 構成を即座に把握できます。",
        improvementTip: "初見プロジェクトでは最初に `package.json` の `scripts` と `dependencies` を読むのが鉄則です。",
        baseScore: 850,
      },
    ],
  };
}

/**
 * Lightweight static detector on real fetched GitHub files to find genuine
 * CORE / OPTIMIZE / TECH target lines!
 */
function detectTargetsFromLiveFiles(files: RepoFileNode[]): ExploreTarget[] | null {
  if (files.length < 3) return null;

  // 1. TECH target: manifest file (package.json / Cargo.toml / pyproject.toml / go.mod / README.md)
  const techFile =
    files.find((f) =>
      /^(package\.json|Cargo\.toml|pyproject\.toml|go\.mod|composer\.json|Gemfile)$/i.test(f.name)
    ) || files.find((f) => f.name.toLowerCase() === "readme.md");

  // 2. CORE target: main / index / app / lib file
  const coreFile =
    files.find(
      (f) =>
        f !== techFile &&
        /(^|\/)(main|index|app|lib|server|cli)\.(ts|tsx|js|jsx|py|rs|go|c|cpp)$/i.test(f.path)
    ) || files.find((f) => f !== techFile && !f.name.endsWith(".md") && !f.name.endsWith(".json"));

  // 3. OPTIMIZE target: scan code files for real patterns (TODO, nested loop/includes, any, catch, innerHTML)
  const codeFiles = files.filter((f) => f !== techFile && !f.name.endsWith(".md") && !f.name.endsWith(".json"));
  let optFile: RepoFileNode | null = null;
  let optLine = 1;
  let optLabel = "主要ロジック・リファクタ注目行";
  let optReason = "この処理ブロックはリポジトリの主要ロジックであり、計算量やエラー処理の設計ポイントになっています。";
  let optTip = "ループ処理や境界条件を意識してレビューすると、実務でのバグ予防・高速化につながります。";

  const patterns: Array<{
    re: RegExp;
    label: string;
    reason: string;
    tip: string;
  }> = [
    {
      re: /\.includes\(|\.indexOf\(|\.find\(/,
      label: "配列線形検索（計算量チェック箇所）",
      reason: "配列の線形検索（O(N)）が使われています。ループ内や高頻度呼び出しの場合はボトルネックになり得ます。",
      tip: "呼び出し頻度が高い場合は `Set` や `Map` に置き換えることで O(1) 検索へ高速化できます。",
    },
    {
      re: /TODO|FIXME|HACK|XXX/i,
      label: "未解決 TODO / FIXME マーカー",
      reason: "開発者が残した `TODO / FIXME` コメントを発見しました。将来のバグや技術的負債のヒントです。",
      tip: "Issue化してタスクに落とすことで、チーム全体の品質と開発スピードが向上します。",
    },
    {
      re: /:\s*any\b|as\s+any\b/,
      label: "型安全の抜け道（any型）",
      reason: "`any` 型によりコンパイラの型チェックが無効化されており、実行時エラーの温床になりやすい箇所です。",
      tip: "`unknown`＋型ガードや明確な interface 定義に置き換えると保守性が大きく上がります。",
    },
    {
      re: /catch\s*\([^)]*\)\s*\{\s*\}|catch\s*\{\s*\}/,
      label: "空の例外握りつぶし（Empty Catch）",
      reason: "エラーを何も記録せず握りつぶしているため、障害発生時に原因追跡が困難になります。",
      tip: "最低限のエラーログ出力やフォールバック処理の明示を行うと堅牢になります。",
    },
    {
      re: /innerHTML|dangerouslySetInnerHTML|eval\(/,
      label: "セキュリティ要注意API（DOM/動的評価）",
      reason: "XSSやコードインジェクションのリスクを伴うAPIが使用されています。",
      tip: "入力値のサニタイズや安全なテキストAPI（`textContent` 等）の利用を検討しましょう。",
    },
  ];

  outer: for (const cf of codeFiles) {
    for (let i = 0; i < cf.lines.length; i++) {
      const line = cf.lines[i];
      for (const pat of patterns) {
        if (pat.re.test(line)) {
          optFile = cf;
          optLine = i + 1;
          optLabel = pat.label;
          optReason = pat.reason;
          optTip = pat.tip;
          break outer;
        }
      }
    }
  }

  if (!optFile) {
    optFile = codeFiles.find((f) => f !== coreFile) || codeFiles[0] || coreFile || null;
    if (optFile) {
      const fnIdx = optFile.lines.findIndex((l) => /function |def |fn |class |export /.test(l));
      optLine = fnIdx >= 0 ? fnIdx + 1 : Math.min(5, optFile.lines.length);
    }
  }

  if (!techFile || !coreFile || !optFile) return null;

  const techLineIdx = techFile.lines.findIndex((l) => /dependencies|require|import|## /i.test(l));
  const coreLineIdx = coreFile.lines.findIndex((l) => /export |function |def |fn |class |const /i.test(l));

  return [
    {
      id: "core",
      category: "CORE",
      badge: "コア中枢",
      label: `中枢ロジック (${coreFile.name})`,
      missionHint: `\`${coreFile.folder === "/" ? "ルート" : coreFile.folder}\` 付近にある中枢ファイルを開いてエントリー関数を探せ`,
      filePath: coreFile.path,
      targetLine: coreLineIdx >= 0 ? coreLineIdx + 1 : 1,
      explanation: `\`${coreFile.path}\` はこのリポジトリの中枢処理を担う重要ファイルです。`,
      improvementTip: "実リポジトリのエントリーポイントから import を辿るのが最速のコードリーディング術です。",
      baseScore: 950,
    },
    {
      id: "opt",
      category: "OPTIMIZE",
      badge: "改善スポット",
      label: optLabel,
      missionHint: `コードファイル内を探索し、「${optLabel}」に該当する行をロックオンせよ`,
      filePath: optFile.path,
      targetLine: optLine,
      explanation: optReason,
      improvementTip: optTip,
      baseScore: 1100,
    },
    {
      id: "tech",
      category: "TECH",
      badge: "技術スタック",
      label: `技術構成・マニフェスト (${techFile.name})`,
      missionHint: "依存関係や技術スタックが書かれた設定ファイル（またはREADME）を探せ",
      filePath: techFile.path,
      targetLine: techLineIdx >= 0 ? techLineIdx + 1 : 1,
      explanation: `\`${techFile.path}\` からこのプロジェクトの依存ライブラリと構成方針を読み取れます。`,
      improvementTip: "設定ファイル→コア→詳細ロジックの順に読むと、初見リポジトリでも1分で全体像が掴めます。",
      baseScore: 850,
    },
  ];
}

/**
 * Fetches live repository tree & key files from GitHub API (with fast timeout),
 * falling back seamlessly to rich authentic curated repository maps if offline/rate-limited.
 */
export async function buildExploreMapForRival(rival: RivalEntry): Promise<RepoExploreMap> {
  const owner = rival.repoData.owner?.login;
  const repo = rival.repoData.name;
  const fallback = buildCuratedExploreMap(rival);

  if (!owner || !repo || owner === "local" || owner === "anonymous") {
    return fallback;
  }

  try {
    const token =
      typeof window !== "undefined"
        ? localStorage.getItem("github_access_token") || localStorage.getItem("mf_github_token") || ""
        : "";
    const headers: Record<string, string> = { Accept: "application/vnd.github+json" };
    if (token) headers.Authorization = `Bearer ${token}`;

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3200);

    const treeRes = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/git/trees/HEAD?recursive=1`,
      { headers, signal: controller.signal }
    );
    window.clearTimeout(timer);

    if (!treeRes.ok) return fallback;
    const treeJson = await treeRes.json();
    const allBlobs: Array<{ path: string; size?: number }> = (treeJson.tree || []).filter(
      (n: any) => n.type === "blob" && (n.size || 0) > 40 && (n.size || 0) < 28000
    );

    // Pick 6 representative files (manifest + README + core + 3 source files)
    const pickedPaths: string[] = [];
    const pickFirst = (re: RegExp) => {
      const found = allBlobs.find((b) => re.test(b.path) && !pickedPaths.includes(b.path));
      if (found) pickedPaths.push(found.path);
    };

    pickFirst(/^(package\.json|Cargo\.toml|pyproject\.toml|go\.mod)$/i);
    pickFirst(/^README\.md$/i);
    pickFirst(/(^|\/)(main|index|app|lib)\.(ts|tsx|js|jsx|py|rs|go)$/i);

    for (const b of allBlobs) {
      if (pickedPaths.length >= 6) break;
      if (
        /\.(ts|tsx|js|jsx|py|rs|go|c|cpp)$/i.test(b.path) &&
        !b.path.includes("test") &&
        !b.path.includes("spec") &&
        !b.path.includes("min.") &&
        !pickedPaths.includes(b.path)
      ) {
        pickedPaths.push(b.path);
      }
    }

    if (pickedPaths.length < 3) return fallback;

    const fetched = await Promise.all(
      pickedPaths.map(async (p) => {
        try {
          const c2 = new AbortController();
          const t2 = window.setTimeout(() => c2.abort(), 2500);
          const r = await fetch(
            `https://raw.githubusercontent.com/${owner}/${repo}/HEAD/${p}`,
            { signal: c2.signal }
          );
          window.clearTimeout(t2);
          if (!r.ok) return null;
          const text = await r.text();
          const ext = p.split(".").pop()?.toUpperCase() || "TEXT";
          return makeFile(p, ext, text);
        } catch {
          return null;
        }
      })
    );

    const liveFiles = fetched.filter((f): f is RepoFileNode => f !== null && f.lines.length >= 3);
    const liveTargets = detectTargetsFromLiveFiles(liveFiles);
    if (!liveTargets) return fallback;

    const readmeNode = liveFiles.find((f) => f.name.toLowerCase() === "readme.md");
    const readmeText =
      readmeNode?.lines.join("\n") ||
      `# ${owner}/${repo}\n\n${rival.tagline}\n\n- Language: ${rival.repoData.language}\n- Stars: ★ ${rival.repoData.stargazers_count.toLocaleString()}`;

    return {
      repoFullName: `${owner}/${repo}`,
      repoOwner: owner,
      repoName: repo,
      description: rival.tagline,
      language: rival.repoData.language || "Code",
      stars: rival.repoData.stargazers_count,
      repoUrl: rival.repoUrl,
      readmeText,
      files: liveFiles,
      targets: liveTargets,
      isLiveGitHub: true,
    };
  } catch {
    return fallback;
  }
}

/**
 * Fetches a genuinely random high-quality OSS repository from GitHub Search API
 * filtered by minimum stars and optional language (with instant curated fallback).
 */
export async function fetchRandomOssRival(options: {
  language: string;
  minStars: number;
  cup: CupId;
}): Promise<RivalEntry> {
  const { language, minStars, cup } = options;

  try {
    const token =
      typeof window !== "undefined"
        ? localStorage.getItem("github_access_token") || localStorage.getItem("mf_github_token") || ""
        : "";
    const headers: Record<string, string> = { Accept: "application/vnd.github+json" };
    if (token) headers.Authorization = `Bearer ${token}`;

    const langQuery = language && language !== "ALL" ? `+language:${encodeURIComponent(language)}` : "";
    const randomPage = 1 + Math.floor(Math.random() * 3);
    const url = `https://api.github.com/search/repositories?q=stars:>=${minStars}${langQuery}+archived:false+fork:false&sort=updated&order=desc&per_page=25&page=${randomPage}`;

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    const res = await fetch(url, { headers, signal: controller.signal });
    window.clearTimeout(timer);

    if (res.ok) {
      const json = await res.json();
      const spamPattern = /(vpn|v2ray|clash|shadowsocks|fanqiang|tizi|jichang|free-?node|proxy-?pool|ssr|trojan|科学上网|翻墙|梯子|机场)/i;
      const items: any[] = (json.items || []).filter(
        (it: any) =>
          it &&
          it.full_name &&
          it.language &&
          !it.archived &&
          (it.size || 0) > 80 &&
          (it.size || 0) < 250000 &&
          !spamPattern.test(`${it.full_name} ${it.description || ""}`)
      );
      if (items.length > 0) {
        const picked = items[Math.floor(Math.random() * items.length)];
        return {
          id: `oss-${picked.id || picked.full_name}-${Date.now()}`,
          cup,
          cupLabel: "ランダムOSS",
          title: "ランダムOSS",
          dropItem: "COFFEE",
          tagline: picked.description || "GitHubからランダムに選出された公開OSSリポジトリ！",
          repoUrl: picked.html_url || `https://github.com/${picked.full_name}`,
          rankPoints: Math.min(2500, Math.round(200 + Math.log10((picked.stargazers_count || 10) + 1) * 380)),
          wins: Math.max(2, Math.floor((picked.forks_count || 5) / 10)),
          losses: 1,
          rewardGold: minStars >= 5000 ? 750 : minStars >= 1000 ? 550 : 420,
          rewardRp: 24,
          repoData: {
            name: picked.name,
            owner: { login: picked.owner?.login || "oss" },
            language: picked.language || (language !== "ALL" ? language : "TypeScript"),
            stargazers_count: picked.stargazers_count || minStars,
            forks_count: picked.forks_count || 10,
            open_issues_count: picked.open_issues_count || 5,
            commits_count: Math.max(40, Math.round((picked.size || 300) / 15)),
            size: picked.size || 600,
            created_at: picked.created_at || "2022-01-01T00:00:00Z",
            updated_at: picked.updated_at || new Date().toISOString(),
            description: picked.description || "",
          },
        };
      }
    }
  } catch {
    // Fallback below
  }

  // Fallback: filter RIVAL_ROSTER by language & stars
  const matched = RIVAL_ROSTER.filter((r) => {
    const langOk = language === "ALL" || r.repoData.language.toLowerCase() === language.toLowerCase();
    const starOk = r.repoData.stargazers_count >= Math.min(minStars, 1000);
    return langOk && starOk;
  });
  const pool = matched.length > 0 ? matched : RIVAL_ROSTER;
  return pool[Math.floor(Math.random() * pool.length)];
}
