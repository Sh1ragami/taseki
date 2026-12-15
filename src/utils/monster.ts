import type { MonsterEquipment } from "./equipment";

// Procedural Monster Generator from GitHub Repository Data

export interface MonsterStats {
  lif: number; // Life
  pow: number; // Power
  int: number; // Intelligence
  acc: number; // Accuracy
  def: number; // Defense
  spd: number; // Speed
}

export interface Monster {
  name: string;
  repoOwner: string;
  repoName: string;
  language: string;
  species: string;
  description: string;
  
  // Stats
  stats: MonsterStats;
  maxStats: MonsterStats; // Growth limit
  
  // Age and lifecycle
  age: number; // in weeks
  lifespan: number; // in weeks
  growthType: "EARLY" | "NORMAL" | "LATE";
  
  // Condition
  fatigue: number; // 0 - 100
  stress: number; // 0 - 100
  loyalty: number; // 0 - 100
  weight: number; // training style status (-50 to 50, previously weight)
  
  // Pixel Art grid (12x12)
  pixelGrid: string[][]; 
  primaryColor: string;
  secondaryColor: string;
  eyeType: number;
  bodyType: string;
  
  // Model Path (GLB 3D model)
  modelPath: string;
  
  // Metadata
  stars: number;
  forks: number;
  size: number;
  grade: "E" | "D" | "C" | "B" | "A" | "S";
  popularity: number;

  // Cosmetic 3D Equipment (Head / Face / Aura)
  equipment?: MonsterEquipment;
}

// Seed hash function
function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const chr = str.charCodeAt(i);
    hash = (hash << 5) - hash + chr;
    hash |= 0; // Convert to 32bit integer
  }
  return hash;
}

// Seeded Random Class
class SeededRandom {
  private seed: number;
  constructor(seed: number) {
    this.seed = Math.abs(seed) || 1;
  }
  next(): number {
    const x = Math.sin(this.seed++) * 10000;
    return x - Math.floor(x);
  }
  nextInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }
}

// Generate the 12x12 pixel grid for the monster based on seed
function generatePixelGrid(rng: SeededRandom, primaryColor: string, secondaryColor: string, bodyType: string, eyeType: number): string[][] {
  const grid: string[][] = Array(12).fill(null).map(() => Array(12).fill("transparent"));
  
  // Grid coordinates: 12x12
  // We mirror columns horizontally: column 0 matches 11, 1 matches 10, 2 matches 9, 3 matches 8, 4 matches 7, 5 matches 6
  // We only generate columns 0 to 5.
  
  const fillPixel = (r: number, c: number, color: string) => {
    if (r >= 0 && r < 12 && c >= 0 && c < 6) {
      grid[r][c] = color;
      grid[r][11 - c] = color; // mirror
    }
  };

  // 1. Draw body base shape
  if (bodyType === "Slime") {
    // Round shape
    for (let r = 3; r <= 9; r++) {
      let width = 0;
      if (r === 3 || r === 9) width = 2; // cols 3..5
      else if (r === 4 || r === 8) width = 4; // cols 1..5
      else width = 5; // cols 0..5
      
      for (let c = 5; c >= 6 - width; c--) {
        // Outline or fill
        const isOutline = (c === 6 - width || r === 3 || r === 9 || (r === 4 && c === 1) || (r === 8 && c === 1));
        fillPixel(r, c, isOutline ? "#000000" : primaryColor);
      }
    }
  } else if (bodyType === "Golem") {
    // Blocky rectangular shape
    for (let r = 2; r <= 10; r++) {
      let width = 0;
      if (r === 2 || r === 10) width = 4; // cols 2..5
      else width = 5; // cols 1..5
      
      for (let c = 5; c >= 6 - width; c--) {
        const isOutline = (c === 6 - width || r === 2 || r === 10);
        fillPixel(r, c, isOutline ? "#000000" : primaryColor);
      }
    }
  } else if (bodyType === "Serpent") {
    // S-curve vertical body
    for (let r = 1; r <= 10; r++) {
      let cStart = 3;
      let cEnd = 5;
      if (r <= 3) { // head
        cStart = 2; cEnd = 5;
      } else if (r <= 6) { // neck
        cStart = 3; cEnd = 4;
      } else { // base
        cStart = 1; cEnd = 5;
      }
      for (let c = cStart; c <= cEnd; c++) {
        const isOutline = (c === cStart || c === cEnd || r === 1 || r === 10);
        fillPixel(r, c, isOutline ? "#000000" : primaryColor);
      }
    }
  } else if (bodyType === "Pixie") {
    // Winged shape
    // Central body
    for (let r = 3; r <= 9; r++) {
      fillPixel(r, 5, "#000000");
      fillPixel(r, 4, primaryColor);
    }
    // Wings
    for (let r = 1; r <= 7; r++) {
      let wStart = 0;
      if (r === 1 || r === 7) wStart = 3;
      else if (r === 2 || r === 6) wStart = 1;
      else wStart = 0;
      
      for (let c = wStart; c <= 3; c++) {
        const isOutline = (c === wStart || r === 1 || r === 7);
        fillPixel(r, c, isOutline ? "#000000" : secondaryColor);
      }
    }
  } else { // Beast / Wolf
    // Horns/ears & blocky face
    for (let r = 1; r <= 10; r++) {
      let width = 0;
      if (r === 1) { // ears
        fillPixel(r, 2, "#000000");
        fillPixel(r, 1, "#000000");
        continue;
      }
      if (r === 2) {
        fillPixel(r, 2, "#000000");
        fillPixel(r, 1, secondaryColor);
        fillPixel(r, 3, "#000000");
        continue;
      }
      
      if (r <= 5) width = 4; // cols 2..5
      else if (r <= 8) width = 5; // cols 1..5
      else width = 3; // base/feet
      
      for (let c = 5; c >= 6 - width; c--) {
        const isOutline = (c === 6 - width || r === 10);
        fillPixel(r, c, isOutline ? "#000000" : primaryColor);
      }
    }
  }

  // 2. Draw Eyes
  if (eyeType === 1) {
    // Single Big Eye (Suezo style)
    fillPixel(5, 5, "#ffffff");
    fillPixel(6, 5, "#ffffff");
    fillPixel(5, 4, "#ffffff");
    fillPixel(6, 4, "#ffffff");
    
    // Pupil
    fillPixel(5, 5, secondaryColor);
  } else if (eyeType === 2) {
    // Two simple pixel eyes
    fillPixel(4, 3, "#000000");
  } else {
    // Glowing dots
    fillPixel(4, 3, secondaryColor);
    fillPixel(5, 3, secondaryColor);
  }

  // 3. Add details/accent marks (stripes or horns)
  if (rng.next() > 0.5) {
    // Chest pattern
    fillPixel(7, 5, secondaryColor);
    fillPixel(8, 5, secondaryColor);
  }

  return grid;
}

// Primary Programming Language map to Monster Species & Colors
interface LanguageSpecs {
  species: string;
  bodyType: string;
  primaryColor: string;
  secondaryColor: string;
}

const LANGUAGE_MAP: Record<string, LanguageSpecs> = {
  TypeScript: { species: "サイバーモッチー (Cyber Mocchi)", bodyType: "Slime", primaryColor: "#3178c6", secondaryColor: "#f1e05a" },
  JavaScript: { species: "グリッチスライム (Glitch Slime)", bodyType: "Slime", primaryColor: "#f1e05a", secondaryColor: "#3178c6" },
  Python: { species: "パイソンドラゴン (Python Serpent)", bodyType: "Serpent", primaryColor: "#3572A5", secondaryColor: "#ffd43b" },
  C: { species: "アイアンゴーレム (Iron Golem)", bodyType: "Golem", primaryColor: "#555555", secondaryColor: "#a8b9cc" },
  "C++": { species: "メタルタイタン (Metal Titan)", bodyType: "Golem", primaryColor: "#f34b7d", secondaryColor: "#cccccc" },
  Go: { species: "ゴファードッグ (Gopher Hound)", bodyType: "Beast", primaryColor: "#00ADD8", secondaryColor: "#ffffff" },
  Rust: { species: "サビウルブズ (Rust Wolf)", bodyType: "Beast", primaryColor: "#dea584", secondaryColor: "#281b12" },
  HTML: { species: "カラーピクシー (Color Pixie)", bodyType: "Pixie", primaryColor: "#e34c26", secondaryColor: "#f16529" },
  CSS: { species: "プリズムフェアリー (Prism Fairy)", bodyType: "Pixie", primaryColor: "#563d7c", secondaryColor: "#264de4" },
  Ruby: { species: "ルビーカブト (Ruby Beetle)", bodyType: "Beast", primaryColor: "#701516", secondaryColor: "#ff3333" },
  Java: { species: "ウッドシェル (Wood Shell)", bodyType: "Golem", primaryColor: "#b07219", secondaryColor: "#e76f51" },
  Assembly: { species: "レトロアイボール (Retro Eyeball)", bodyType: "Slime", primaryColor: "#6e4a7e", secondaryColor: "#00ff00" }
};

// Language map to 3D GLB Models in public/models/
const LANGUAGE_MODEL_MAP: Record<string, string> = {
  TypeScript: "/models/model_01.glb",
  JavaScript: "/models/model_02.glb",
  Python: "/models/model_03.glb",
  "C++": "/models/model_04.glb",
  C: "/models/model_04.glb",
  "C#": "/models/model_04.glb",
  Java: "/models/model_05.glb",
  Kotlin: "/models/model_05.glb",
  Scala: "/models/model_05.glb",
  Go: "/models/model_06.glb",
  Rust: "/models/model_06.glb",
  HTML: "/models/model_07.glb",
  CSS: "/models/model_07.glb",
  Vue: "/models/model_07.glb",
  Svelte: "/models/model_07.glb",
  Ruby: "/models/model_06.glb",
  PHP: "/models/model_06.glb",
  Elixir: "/models/model_07.glb",
  Shell: "/models/model_06.glb",
  Assembly: "/models/model_04.glb",
};

export function getModelPathForLanguage(lang: string): string {
  if (lang && LANGUAGE_MODEL_MAP[lang]) {
    return LANGUAGE_MODEL_MAP[lang];
  }
  const hash = Math.abs(hashCode(lang || "Unknown"));
  const modelIndex = (hash % 7) + 1;
  const pad = modelIndex < 10 ? `0${modelIndex}` : `${modelIndex}`;
  return `/models/model_${pad}.glb`;
}

const DEFAULT_SPECS: LanguageSpecs = {
  species: "データオーブ (Data Orb)",
  bodyType: "Slime",
  primaryColor: "#4a5568",
  secondaryColor: "#00ffcc"
};

export function generateMonster(repo: {
  name: string;
  owner?: { login: string };
  stargazers_count: number;
  forks_count: number;
  size: number;
  language: string | null;
  open_issues_count: number;
  created_at: string;
  updated_at: string;
  description: string | null;
  commits_count?: number; // Explicit commits count support
}): Monster {
  const repoName = repo.name;
  const repoOwner = repo.owner?.login || "anonymous";
  const seed = hashCode(`${repoOwner}/${repoName}`);
  const rng = new SeededRandom(seed);

  // Language mapping
  const lang = repo.language || "Unknown";
  const specs = LANGUAGE_MAP[lang] || DEFAULT_SPECS;

  // Stats calculation
  const stars = repo.stargazers_count || 0;
  const forks = repo.forks_count || 0;
  const size = repo.size || 0;
  const issues = repo.open_issues_count || 0;

  // Calculate commits_count if undefined (deterministic based on size & forks)
  const commits = repo.commits_count !== undefined 
    ? repo.commits_count 
    : Math.max(12, Math.floor((hashCode(repoName) % 800) + (size / 100) + forks * 3));

  // Logarithmic scaling for balanced progression
  const logSize = Math.log10(size + 1);       // 0 to ~7
  const logForks = Math.log10(forks + 1);     // 0 to ~5
  const logStars = Math.log10(stars + 1);     // 0 to ~6
  const logCommits = Math.log10(commits + 1); // 1 to ~6

  // Stats strongly correlated to Github metrics:
  // 1. LIF (ライフ) = Size + Commits
  const lif = Math.min(250, Math.max(80, Math.floor(90 + logSize * 15 + logCommits * 12)));

  // 2. POW (ちから) = Commits + Forks
  const pow = Math.min(250, Math.max(80, Math.floor(90 + logCommits * 18 + logForks * 10)));

  // 3. INT (かしこさ) = Stars + Language type
  const int = Math.min(250, Math.max(80, Math.floor(90 + logStars * 24 + (lang !== "Unknown" ? 20 : 0))));

  // 4. ACC (命中) = Star/Issue Bug Ratio (Many bugs/issues reduce accuracy)
  const bugRatio = issues / (stars + issues + 1);
  const acc = Math.min(250, Math.max(80, Math.floor(120 + logStars * 10 - bugRatio * 40)));

  // 5. DEF (丈夫さ) = Size + Issues count (having many issues builds defense)
  const def = Math.min(250, Math.max(80, Math.floor(90 + logSize * 12 + Math.log10(issues + 1) * 12)));

  // 6. SPD (回避) = Forks - Size (huge size slows down, forks increase velocity)
  const spd = Math.min(250, Math.max(80, Math.floor(100 + logForks * 20 - logSize * 5)));

  const baseStats: MonsterStats = { lif, pow, int, acc, def, spd };

  // Growth limits
  const maxStats: MonsterStats = {
    lif: Math.min(999, Math.floor(baseStats.lif * 3.5)),
    pow: Math.min(999, Math.floor(baseStats.pow * 3.5)),
    int: Math.min(999, Math.floor(baseStats.int * 3.5)),
    acc: Math.min(999, Math.floor(baseStats.acc * 3.5)),
    def: Math.min(999, Math.floor(baseStats.def * 3.5)),
    spd: Math.min(999, Math.floor(baseStats.spd * 3.5))
  };

  // Determine lifespan and type
  const createdDate = new Date(repo.created_at || Date.now());
  const ageInYears = (Date.now() - createdDate.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
  
  let growthType: "EARLY" | "NORMAL" | "LATE" = "NORMAL";
  let lifespan = rng.nextInt(160, 210); // 160-210 weeks base

  // Higher commit frequency prolongs lifespan
  lifespan += Math.floor(logCommits * 8);

  if (ageInYears > 5) {
    growthType = "LATE";
    lifespan += rng.nextInt(20, 45); // Late bloomers live longer
  } else if (ageInYears < 1.5) {
    growthType = "EARLY";
    lifespan -= rng.nextInt(10, 25);
  }

  // Draw eye style and generate grid
  const eyeType = rng.nextInt(1, 3);
  const pixelGrid = generatePixelGrid(rng, specs.primaryColor, specs.secondaryColor, specs.bodyType, eyeType);

  const monsterDescription = repo.description || `リポジトリ ${repoName} から生まれたモンスター。言語は ${lang}。`;

  const totalStats = baseStats.lif + baseStats.pow + baseStats.int + baseStats.acc + baseStats.def + baseStats.spd;
  let grade: "E" | "D" | "C" | "B" | "A" | "S" = "E";
  if (totalStats >= 1100) grade = "S";
  else if (totalStats >= 950) grade = "A";
  else if (totalStats >= 800) grade = "B";
  else if (totalStats >= 650) grade = "C";
  else if (totalStats >= 500) grade = "D";

  // Popularity directly correlates with Stars count
  const popularity = Math.min(100, Math.max(10, Math.floor(15 + logStars * 14)));

  return {
    name: repoName.toUpperCase().slice(0, 10), // Limit name length like NES
    repoOwner,
    repoName,
    language: lang,
    species: specs.species,
    grade,
    description: monsterDescription,
    stats: baseStats,
    maxStats,
    age: 0,
    lifespan,
    growthType,
    fatigue: 0,
    stress: 0,
    loyalty: 30, // Starts at 30 loyalty
    popularity,
    weight: 0,
    pixelGrid,
    primaryColor: specs.primaryColor,
    secondaryColor: specs.secondaryColor,
    eyeType,
    bodyType: specs.bodyType,
    modelPath: getModelPathForLanguage(lang),
    stars,
    forks,
    size
  };
}

// Generate high quality mock repositories for players who don't want to type their Github
export function getMockRepositories(): any[] {
  return [
    {
      name: "linux",
      owner: { login: "torvalds" },
      stargazers_count: 175000,
      forks_count: 53000,
      size: 4500000,
      language: "C",
      open_issues_count: 23,
      commits_count: 1150000,
      created_at: "2011-09-04T23:30:19Z",
      updated_at: new Date().toISOString(),
      description: "Linux kernel source tree. A legendary iron golem of epic stability."
    },
    {
      name: "react",
      owner: { login: "facebook" },
      stargazers_count: 220000,
      forks_count: 46000,
      size: 380000,
      language: "JavaScript",
      open_issues_count: 900,
      commits_count: 16800,
      created_at: "2013-05-24T16:15:54Z",
      updated_at: new Date().toISOString(),
      description: "A declarative, efficient, and flexible JavaScript library for building user interfaces."
    },
    {
      name: "doom-classic",
      owner: { login: "id-Software" },
      stargazers_count: 15000,
      forks_count: 3200,
      size: 6500,
      language: "Assembly",
      open_issues_count: 4,
      commits_count: 920,
      created_at: "1993-12-10T12:00:00Z",
      updated_at: new Date().toISOString(),
      description: "Classic DOOM engine source code. A mysterious, ancient eyeballs monster."
    },
    {
      name: "fastapi",
      owner: { login: "tiangolo" },
      stargazers_count: 72000,
      forks_count: 6500,
      size: 18000,
      language: "Python",
      open_issues_count: 350,
      commits_count: 4800,
      created_at: "2018-12-08T08:00:00Z",
      updated_at: new Date().toISOString(),
      description: "FastAPI framework, high performance, easy to learn, fast to code. Summon a green python serpent!"
    },
    {
      name: "rust-lang-rust",
      owner: { login: "rust-lang" },
      stargazers_count: 95000,
      forks_count: 12000,
      size: 980000,
      language: "Rust",
      open_issues_count: 8500,
      commits_count: 110000,
      created_at: "2010-06-16T12:00:00Z",
      updated_at: new Date().toISOString(),
      description: "Empowering everyone to build reliable and efficient software. A rusty mecha wolf!"
    },
    {
      name: "tailwind-css",
      owner: { login: "tailwindlabs" },
      stargazers_count: 80000,
      forks_count: 4200,
      size: 25000,
      language: "CSS",
      open_issues_count: 12,
      commits_count: 3400,
      created_at: "2017-10-15T09:00:00Z",
      updated_at: new Date().toISOString(),
      description: "A utility-first CSS framework for rapid UI development. Summons a prism wing fairy."
    },
    {
      name: "pokemon-decomp",
      owner: { login: "pret" },
      stargazers_count: 8500,
      forks_count: 2200,
      size: 12000,
      language: "Assembly",
      open_issues_count: 1,
      commits_count: 1600,
      created_at: "2015-05-18T10:00:00Z",
      updated_at: new Date().toISOString(),
      description: "Decompilation of Pokémon Red and Blue. Highly accurate, retro assembly monster."
    }
  ];
}
