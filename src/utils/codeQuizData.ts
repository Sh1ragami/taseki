// Curated idiomatic code snippets for the Guild Casino "What Language Is This?" speed quiz

export interface CodeQuizQuestion {
  id: string;
  language: string;
  choices: [string, string, string, string];
  snippet: string;
  hint: string;
}

export const CODE_QUIZ_POOL: CodeQuizQuestion[] = [
  {
    id: "rust-1",
    language: "Rust",
    choices: ["Rust", "Go", "C++", "Swift"],
    snippet: `fn main() {\n    let nums = vec![1, 2, 3, 4];\n    let sum: i32 = nums.iter().sum();\n    println!("sum = {}", sum);\n}`,
    hint: "fn・vec!・println! マクロと i32 型注釈が Rust の特徴です。",
  },
  {
    id: "go-1",
    language: "Go",
    choices: ["Go", "Rust", "C", "Kotlin"],
    snippet: `package main\nimport "fmt"\n\nfunc main() {\n    ch := make(chan string, 1)\n    ch <- "ready"\n    fmt.Println(<-ch)\n}`,
    hint: ":= の短縮宣言と chan / <- によるチャネル通信が Go 固有です。",
  },
  {
    id: "ts-1",
    language: "TypeScript",
    choices: ["TypeScript", "JavaScript", "Java", "C#"],
    snippet: `interface Monster {\n  readonly id: string;\n  power: number;\n}\n\nexport const boost = (m: Monster): number => m.power * 2;`,
    hint: "interface・readonly・アロー関数の引数/戻り値型注釈が TypeScript です。",
  },
  {
    id: "py-1",
    language: "Python",
    choices: ["Python", "Ruby", "Lua", "Nim"],
    snippet: `def top_repos(items: list[dict]) -> list[str]:\n    return [r["name"] for r in items if r["stars"] >= 1000]`,
    hint: "def と内包表記 [x for x in ... if ...] が Python の定番構文です。",
  },
  {
    id: "rb-1",
    language: "Ruby",
    choices: ["Ruby", "Python", "Elixir", "Crystal"],
    snippet: `repos = %w[rails sinatra sidekiq]\nrepos.each_with_index do |name, i|\n  puts "#{i + 1}: #{name.upcase}"\nend`,
    hint: "%w[...]・do |x| ... end・puts と式展開 #{...} が Ruby です。",
  },
  {
    id: "swift-1",
    language: "Swift",
    choices: ["Swift", "Kotlin", "TypeScript", "Dart"],
    snippet: `struct Player {\n    let name: String\n    var score: Int = 0\n}\nguard let first = players.first else { return }`,
    hint: "guard let ... else { return } は Swift 特有の安全なアンラップ構文です。",
  },
  {
    id: "cpp-1",
    language: "C++",
    choices: ["C++", "C", "Rust", "C#"],
    snippet: `#include <iostream>\n#include <vector>\nint main() {\n    std::vector<int> v{10, 20, 30};\n    std::cout << v.size() << "\\n";\n}`,
    hint: "std::vector・std::cout << 演算子が C++ の代表的な記述です。",
  },
  {
    id: "kt-1",
    language: "Kotlin",
    choices: ["Kotlin", "Swift", "Scala", "Java"],
    snippet: `data class Repo(val name: String, val stars: Int)\n\nfun main() {\n    val top = repos.maxByOrNull { it.stars }\n    println(top?.name ?: "none")\n}`,
    hint: "data class・val・it 暗黙引数とエルビス演算子 ?: が Kotlin です。",
  },
  {
    id: "sql-1",
    language: "SQL",
    choices: ["SQL", "GraphQL", "Bash", "TOML"],
    snippet: `SELECT owner, COUNT(*) AS repo_count\nFROM repositories\nWHERE stars >= 500\nGROUP BY owner\nORDER BY repo_count DESC;`,
    hint: "SELECT / FROM / WHERE / GROUP BY はデータベース操作の SQL です。",
  },
  {
    id: "zig-1",
    language: "Zig",
    choices: ["Zig", "Rust", "C", "Go"],
    snippet: `const std = @import("std");\npub fn main() !void {\n    const stdout = std.io.getStdOut().writer();\n    try stdout.print("Hello, {s}!\\n", .{"Zig"});\n}`,
    hint: "@import(...)・!void（エラー共用体）・.{...} が Zig の特徴です。",
  },
  {
    id: "ex-1",
    language: "Elixir",
    choices: ["Elixir", "Ruby", "Erlang", "OCaml"],
    snippet: `"repo_farm"\n|> String.split("_")\n|> Enum.map(&String.capitalize/1)\n|> Enum.join(" ")`,
    hint: "パイプ演算子 |> と関数キャプチャ &Mod.func/1 が Elixir です。",
  },
  {
    id: "css-1",
    language: "CSS",
    choices: ["CSS", "SCSS", "JSON", "YAML"],
    snippet: `.arena-card:hover {\n  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n  transform: translateY(-2px);\n}`,
    hint: "セレクタ:hover と display: grid / transform が CSS です。",
  },
  {
    id: "rust-2",
    language: "Rust",
    choices: ["Rust", "Scala", "Swift", "Haskell"],
    snippet: `match result {\n    Ok(val) if val > 0 => println!("+{val}"),\n    Ok(_) => println!("zero"),\n    Err(e) => eprintln!("error: {e}"),\n}`,
    hint: "Result の Ok / Err パターンマッチと eprintln! が Rust です。",
  },
  {
    id: "py-2",
    language: "Python",
    choices: ["Python", "TypeScript", "Kotlin", "Go"],
    snippet: `from dataclasses import dataclass\n\n@dataclass\nclass Card:\n    rank: int\n    suit: str`,
    hint: "@dataclass デコレータとインデントブロックが Python です。",
  },
  {
    id: "go-2",
    language: "Go",
    choices: ["Go", "C", "Rust", "Zig"],
    snippet: `func fetch(url string) ([]byte, error) {\n    resp, err := http.Get(url)\n    if err != nil {\n        return nil, err\n    }\n    defer resp.Body.Close()\n    return io.ReadAll(resp.Body)\n}`,
    hint: "多値戻り値 ([]byte, error) と defer による後処理が Go の象徴です。",
  },
  {
    id: "ts-2",
    language: "TypeScript",
    choices: ["TypeScript", "Dart", "Swift", "C#"],
    snippet: `type Status = "idle" | "running" | "done";\n\nfunction next<T extends { status: Status }>(x: T): T {\n  return { ...x, status: "done" };\n}`,
    hint: "文字列リテラルユニオン型とスプレッド構文 {...x} が TypeScript です。",
  },
];

export function pickQuizSet(count = 5): CodeQuizQuestion[] {
  const copy = [...CODE_QUIZ_POOL];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count).map((q) => {
    const shuffled = [...q.choices];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return { ...q, choices: shuffled as [string, string, string, string] };
  });
}
