export type EditorThemeId = "dark_plus" | "monokai" | "nord" | "light_plus";

export interface EditorPrefs {
  theme: EditorThemeId;
  fontSize: number; // 12 | 13 | 14 | 16 | 18
  showLineNumbers: boolean;
  wordWrap: boolean;
}

export const DEFAULT_EDITOR_PREFS: EditorPrefs = {
  theme: "dark_plus",
  fontSize: 13,
  showLineNumbers: true,
  wordWrap: true,
};

const STORAGE_KEY = "repofarm_editor_prefs";

export function loadEditorPrefs(): EditorPrefs {
  if (typeof window === "undefined") return DEFAULT_EDITOR_PREFS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_EDITOR_PREFS;
    const parsed = JSON.parse(raw);
    return {
      theme: (["dark_plus", "monokai", "nord", "light_plus"].includes(parsed.theme)
        ? parsed.theme
        : "dark_plus") as EditorThemeId,
      fontSize: [12, 13, 14, 16, 18].includes(Number(parsed.fontSize))
        ? Number(parsed.fontSize)
        : 13,
      showLineNumbers: typeof parsed.showLineNumbers === "boolean" ? parsed.showLineNumbers : true,
      wordWrap: typeof parsed.wordWrap === "boolean" ? parsed.wordWrap : true,
    };
  } catch {
    return DEFAULT_EDITOR_PREFS;
  }
}

export function saveEditorPrefs(prefs: EditorPrefs) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {}
}

export interface EditorThemePalette {
  id: EditorThemeId;
  name: string;
  editorBg: string;
  sidebarBg: string;
  titleBarBg: string;
  tabInactiveBg: string;
  border: string;
  text: string;
  mutedText: string;
  lineNum: string;
  hoverBg: string;
  activeTabBg: string;
  statusBarBg: string;
  // Syntax colors
  comment: string;
  string: string;
  keywordCtrl: string;
  keywordDecl: string;
  type: string;
  func: string;
  number: string;
}

export const EDITOR_THEMES: Record<EditorThemeId, EditorThemePalette> = {
  dark_plus: {
    id: "dark_plus",
    name: "Dark+ (VS Code)",
    editorBg: "#1e1e1e",
    sidebarBg: "#252526",
    titleBarBg: "#181818",
    tabInactiveBg: "#2d2d2d",
    border: "#2b2b2b",
    text: "#d4d4d4",
    mutedText: "#969696",
    lineNum: "#6e7681",
    hoverBg: "#2a2d2e",
    activeTabBg: "#1e1e1e",
    statusBarBg: "#007acc",
    comment: "#6A9955",
    string: "#CE9178",
    keywordCtrl: "#C586C0",
    keywordDecl: "#569CD6",
    type: "#4EC9B0",
    func: "#DCDCAA",
    number: "#B5CEA8",
  },
  monokai: {
    id: "monokai",
    name: "Monokai",
    editorBg: "#272822",
    sidebarBg: "#1e1f1c",
    titleBarBg: "#171814",
    tabInactiveBg: "#34352f",
    border: "#3e3d32",
    text: "#f8f8f2",
    mutedText: "#90908a",
    lineNum: "#75715e",
    hoverBg: "#3e3d32",
    activeTabBg: "#272822",
    statusBarBg: "#75715e",
    comment: "#75715e",
    string: "#e6db74",
    keywordCtrl: "#f92672",
    keywordDecl: "#66d9ef",
    type: "#a6e22e",
    func: "#a6e22e",
    number: "#ae81ff",
  },
  nord: {
    id: "nord",
    name: "Nord",
    editorBg: "#2e3440",
    sidebarBg: "#272c36",
    titleBarBg: "#222730",
    tabInactiveBg: "#353c4a",
    border: "#3b4252",
    text: "#eceff4",
    mutedText: "#9aa5b8",
    lineNum: "#616e88",
    hoverBg: "#3b4252",
    activeTabBg: "#2e3440",
    statusBarBg: "#5e81ac",
    comment: "#616e88",
    string: "#a3be8c",
    keywordCtrl: "#81a1c1",
    keywordDecl: "#81a1c1",
    type: "#8fbcbb",
    func: "#88c0d0",
    number: "#b48ead",
  },
  light_plus: {
    id: "light_plus",
    name: "Light+ (明るい)",
    editorBg: "#ffffff",
    sidebarBg: "#f3f3f3",
    titleBarBg: "#e8e8e8",
    tabInactiveBg: "#ececec",
    border: "#d4d4d4",
    text: "#1f2328",
    mutedText: "#57606a",
    lineNum: "#8c959f",
    hoverBg: "#eaf2fb",
    activeTabBg: "#ffffff",
    statusBarBg: "#007acc",
    comment: "#008000",
    string: "#a31515",
    keywordCtrl: "#af00db",
    keywordDecl: "#0000ff",
    type: "#267f99",
    func: "#795e26",
    number: "#098658",
  },
};
