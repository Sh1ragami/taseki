use std::fs;
use std::path::Path;
use std::process::Command;
use walkdir::WalkDir;
use serde::{Serialize, Deserialize};
use tauri::Manager;

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct LocalRepoInfo {
    name: String,
    stargazers_count: u32,
    forks_count: u32,
    size: u64, // KB
    language: String,
    open_issues_count: u32,
    created_at: String,
    updated_at: String,
    description: String,
    commits_count: u32,
}

// Get total git commits count
fn get_commits_count(path: &Path) -> u32 {
    let output = Command::new("git")
        .args(&["-C", path.to_str().unwrap_or("."), "rev-list", "--count", "HEAD"])
        .output();
    
    if let Ok(out) = output {
        if out.status.success() {
            let s = String::from_utf8_lossy(&out.stdout);
            if let Ok(count) = s.trim().parse::<u32>() {
                return count;
            }
        }
    }
    0
}

// Get git creation and last commit date
fn get_git_dates(path: &Path) -> (String, String) {
    let now_str = "2026-07-24T00:00:00Z".to_string(); // Fallback
    
    let created = Command::new("git")
        .args(&["-C", path.to_str().unwrap_or("."), "log", "--reverse", "--format=%cI"])
        .output();
    
    let updated = Command::new("git")
        .args(&["-C", path.to_str().unwrap_or("."), "log", "-1", "--format=%cI"])
        .output();

    let created_str = if let Ok(out) = created {
        if out.status.success() {
            let s = String::from_utf8_lossy(&out.stdout);
            s.lines().next().unwrap_or(&now_str).trim().to_string()
        } else {
            now_str.clone()
        }
    } else {
        now_str.clone()
    };

    let updated_str = if let Ok(out) = updated {
        if out.status.success() {
            let s = String::from_utf8_lossy(&out.stdout);
            s.trim().to_string()
        } else {
            now_str.clone()
        }
    } else {
        now_str
    };

    (created_str, updated_str)
}

#[tauri::command]
async fn get_local_repo_info(path: String) -> Result<LocalRepoInfo, String> {
    tauri::async_runtime::spawn_blocking(move || get_local_repo_info_sync(path))
        .await
        .map_err(|e| format!("スキャン処理に失敗しました: {}", e))?
}

fn get_local_repo_info_sync(path: String) -> Result<LocalRepoInfo, String> {
    let repo_path = Path::new(&path);
    if !repo_path.exists() || !repo_path.is_dir() {
        return Err("指定されたパスは存在しないか、ディレクトリではありません。".to_string());
    }

    // Check if it is a git repo
    let git_dir = repo_path.join(".git");
    let is_git_repo = git_dir.exists();

    let name = repo_path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "local-repo".to_string());

    let commits_count = if is_git_repo {
        get_commits_count(repo_path)
    } else {
        0
    };

    let (created_at, updated_at) = if is_git_repo {
        get_git_dates(repo_path)
    } else {
        (
            "2026-07-24T00:00:00Z".to_string(),
            "2026-07-24T00:00:00Z".to_string()
        )
    };

    // Scan recursively (bounded & skipping heavy/binary dirs so scan finishes in <100ms!)
    let mut total_size_bytes = 0u64;
    let mut todo_count = 0u32;
    let mut lang_counts = std::collections::HashMap::new();
    let mut visited_files = 0usize;
    let mut todo_files_read = 0usize;

    for entry in WalkDir::new(repo_path)
        .max_depth(8)
        .into_iter()
        .filter_entry(|e| {
            let name = e.file_name().to_string_lossy();
            !matches!(
                name.as_ref(),
                ".git"
                    | "node_modules"
                    | "dist"
                    | "target"
                    | "build"
                    | ".venv"
                    | "venv"
                    | "__pycache__"
                    | ".next"
                    | ".nuxt"
                    | ".cache"
                    | "vendor"
                    | "out"
                    | "coverage"
                    | ".idea"
                    | ".vscode"
                    | "pkg"
            )
        })
        .filter_map(|e| e.ok())
    {
        if entry.file_type().is_file() {
            visited_files += 1;
            if visited_files > 2000 {
                break;
            }

            let file_len = entry.metadata().map(|m| m.len()).unwrap_or(0);
            total_size_bytes += file_len;

            let path_ref = entry.path();
            let mut is_source_file = false;
            if let Some(ext) = path_ref.extension() {
                let ext_str = ext.to_string_lossy().to_lowercase();

                let lang = match ext_str.as_str() {
                    "ts" | "tsx" => Some("TypeScript"),
                    "js" | "jsx" => Some("JavaScript"),
                    "py" => Some("Python"),
                    "c" | "h" => Some("C"),
                    "cpp" | "hpp" | "cc" | "cxx" => Some("C++"),
                    "go" => Some("Go"),
                    "rs" => Some("Rust"),
                    "html" | "htm" => Some("HTML"),
                    "css" => Some("CSS"),
                    "rb" => Some("Ruby"),
                    "java" => Some("Java"),
                    "s" | "asm" => Some("Assembly"),
                    _ => None,
                };

                if let Some(l) = lang {
                    is_source_file = true;
                    *lang_counts.entry(l.to_string()).or_insert(0) += 1;
                }
            }

            // Only scan reasonably small source files for TODO/FIXME comments (fast!)
            if is_source_file && file_len <= 128 * 1024 && todo_files_read < 180 {
                todo_files_read += 1;
                if let Ok(content) = fs::read_to_string(path_ref) {
                    let count = content.matches("TODO").count() + content.matches("FIXME").count();
                    todo_count += count as u32;
                }
            }
        }
    }

    let language = lang_counts
        .into_iter()
        .max_by_key(|&(_, count)| count)
        .map(|(lang, _)| lang)
        .unwrap_or_else(|| "Unknown".to_string());

    let size_kb = total_size_bytes / 1024;

    // Calculate stargazers and forks pseudo-deterministically
    let stargazers_count = (commits_count / 3) + (size_kb as u32 / 500) + 1;
    let forks_count = (commits_count / 10) + 1;
    let open_issues_count = todo_count.min(100);

    let description = format!(
        "ローカルリポジトリから召喚されたモンスター。ファイル規模: {}KB。TODO/FIXME課題数: {}件。",
        size_kb, todo_count
    );

    Ok(LocalRepoInfo {
        name,
        stargazers_count,
        forks_count,
        size: size_kb,
        language,
        open_issues_count,
        created_at,
        updated_at,
        description,
        commits_count,
    })
}

#[tauri::command]
fn save_game(app_handle: tauri::AppHandle, slot: u32, data: String) -> Result<(), String> {
    let app_dir = app_handle.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&app_dir).map_err(|e| e.to_string())?;
    let file_path = app_dir.join(format!("save_slot_{}.json", slot));
    if data.is_empty() {
        if file_path.exists() {
            fs::remove_file(file_path).map_err(|e| e.to_string())?;
        }
    } else {
        fs::write(file_path, data).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[derive(serde::Serialize, serde::Deserialize, Clone, Debug)]
pub struct LocalRepoPath {
    name: String,
    path: String,
}

#[tauri::command]
async fn find_local_repos() -> Result<Vec<LocalRepoPath>, String> {
    tauri::async_runtime::spawn_blocking(find_local_repos_sync)
        .await
        .map_err(|e| format!("ローカルリポジトリ検索に失敗しました: {}", e))?
}

fn find_local_repos_sync() -> Result<Vec<LocalRepoPath>, String> {
    let home = dirs::home_dir().ok_or_else(|| "ホームディレクトリが見つかりません。".to_string())?;

    // Targeted roots with safe depth limits so we never freeze/OOM scanning huge home folders
    let scan_roots: Vec<(std::path::PathBuf, usize)> = vec![
        (home.join("dev"), 3),
        (home.join("projects"), 3),
        (home.join("repos"), 3),
        (home.join("workspace"), 3),
        (home.join("study"), 3),
        (home.join("Desktop"), 2),
        (home.join("Documents"), 2),
        (home.clone(), 1),
    ];

    let skip_dirs = [
        "node_modules", ".git", "target", "build", "dist", "out",
        "venv", ".venv", "__pycache__", "Downloads", "Pictures",
        "Videos", "Music", "snap", "Android", "go", "Library",
    ];

    let mut repos = Vec::new();
    let mut visited = 0usize;
    const MAX_VISITED: usize = 8000;
    const MAX_REPOS: usize = 60;

    'roots: for (root, depth) in scan_roots {
        if !root.exists() || !root.is_dir() {
            continue;
        }

        let mut walker = WalkDir::new(&root)
            .max_depth(depth)
            .follow_links(false)
            .into_iter();

        while let Some(entry_res) = walker.next() {
            visited += 1;
            if visited > MAX_VISITED || repos.len() >= MAX_REPOS {
                break 'roots;
            }

            let entry = match entry_res {
                Ok(e) => e,
                Err(_) => continue,
            };

            if !entry.file_type().is_dir() {
                continue;
            }

            let d = entry.depth();
            if d > 0 {
                let name = entry.file_name().to_string_lossy();
                if name.starts_with('.') || skip_dirs.contains(&name.as_ref()) {
                    walker.skip_current_dir();
                    continue;
                }
            }

            let path = entry.path();
            if path != home.as_path() && path.join(".git").is_dir() {
                let name = path
                    .file_name()
                    .map(|n| n.to_string_lossy().to_string())
                    .unwrap_or_else(|| "unknown".to_string());

                repos.push(LocalRepoPath {
                    name,
                    path: path.to_string_lossy().to_string(),
                });
                // Once a git repo root is found, don't recurse deeper inside it
                walker.skip_current_dir();
            }
        }
    }

    repos.sort_by(|a, b| a.path.cmp(&b.path));
    repos.dedup_by(|a, b| a.path == b.path);

    Ok(repos)
}

#[derive(serde::Serialize, serde::Deserialize, Clone, Debug)]
pub struct LocalTodo {
    number: usize,
    file: String,
    line: usize,
    title: String,
    body: String,
}

#[tauri::command]
async fn get_local_todos(path: String) -> Result<Vec<LocalTodo>, String> {
    tauri::async_runtime::spawn_blocking(move || get_local_todos_sync(path))
        .await
        .map_err(|e| format!("TODOスキャンに失敗しました: {}", e))?
}

fn get_local_todos_sync(path: String) -> Result<Vec<LocalTodo>, String> {
    let root = Path::new(&path);
    let mut todos = Vec::new();
    let mut count = 0;

    let walker = WalkDir::new(root)
        .max_depth(4)
        .into_iter()
        .filter_entry(|e| {
            if e.depth() == 0 {
                return true;
            }
            let name = e.file_name().to_string_lossy();
            name != "node_modules"
                && name != ".git"
                && name != "target"
                && name != "build"
                && name != "dist"
                && name != ".cache"
                && name != "venv"
                && !name.starts_with('.')
        })
        .filter_map(|e| e.ok());

    for entry in walker {
        let p = entry.path();
        if p.is_file() {
            let ext = p.extension().map(|e| e.to_string_lossy().to_string()).unwrap_or_default();
            let ext_lower = ext.to_lowercase();
            if !matches!(ext_lower.as_str(), "rs" | "js" | "ts" | "jsx" | "tsx" | "py" | "go" | "c" | "cpp" | "h" | "java" | "md" | "txt" | "html" | "css") {
                continue;
            }

            if let Ok(content) = fs::read_to_string(p) {
                for (idx, line) in content.lines().enumerate() {
                    if line.contains("TODO") || line.contains("FIXME") {
                        count += 1;
                        let file_rel = p.strip_prefix(root)
                            .unwrap_or(p)
                            .to_string_lossy()
                            .to_string();
                        
                        let clean_line = line.trim()
                            .replace("//", "")
                            .replace("/*", "")
                            .replace("*/", "")
                            .replace("#", "")
                            .trim()
                            .to_string();

                        todos.push(LocalTodo {
                            number: count,
                            file: file_rel.clone(),
                            line: idx + 1,
                            title: format!("{} (L{})", file_rel, idx + 1),
                            body: clean_line,
                        });

                        if todos.len() >= 30 {
                            break;
                        }
                    }
                }
            }
        }
        if todos.len() >= 30 {
            break;
        }
    }

    if todos.is_empty() {
        todos.push(LocalTodo {
            number: 1,
            file: "README.md".to_string(),
            line: 1,
            title: "リポジトリの品質向上 (自動検出)".to_string(),
            body: "コード全体のリファクタリングを行ってアーキテクチャを改善する".to_string(),
        });
    }

    Ok(todos)
}

#[derive(serde::Serialize, serde::Deserialize, Clone, Debug)]
pub struct LocalPR {
    number: usize,
    title: String,
    author: String,
    additions: usize,
    deletions: usize,
    changed_files: usize,
}

#[tauri::command]
async fn get_local_prs(path: String) -> Result<Vec<LocalPR>, String> {
    tauri::async_runtime::spawn_blocking(move || get_local_prs_sync(path))
        .await
        .map_err(|e| format!("PR履歴の取得に失敗しました: {}", e))?
}

fn get_local_prs_sync(path: String) -> Result<Vec<LocalPR>, String> {
    let output = Command::new("git")
        .args(&[
            "log",
            "--merges",
            "-n", "20",
            "--pretty=format:PR:%s|%an|%h",
            "--shortstat",
        ])
        .current_dir(Path::new(&path))
        .output()
        .map_err(|e| e.to_string())?;

    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).to_string());
    }

    let log_str = String::from_utf8_lossy(&output.stdout);
    let mut prs = Vec::new();
    let mut count = 0;
    let mut current_pr: Option<LocalPR> = None;

    for line in log_str.lines() {
        let line = line.trim();
        if line.is_empty() {
            continue;
        }

        if line.starts_with("PR:") {
            if let Some(p) = current_pr.take() {
                prs.push(p);
            }
            let parts: Vec<&str> = line["PR:".len()..].split('|').collect();
            if parts.len() >= 3 {
                count += 1;
                let pr_title = parts[0].to_string();
                let mut pr_num = count;
                if let Some(hash_pos) = pr_title.find('#') {
                    let after_hash = &pr_title[hash_pos + 1..];
                    if let Some(space_pos) = after_hash.find(' ') {
                        if let Ok(n) = after_hash[..space_pos].parse::<usize>() {
                            pr_num = n;
                        }
                    }
                }
                current_pr = Some(LocalPR {
                    number: pr_num,
                    title: pr_title,
                    author: parts[1].to_string(),
                    additions: 0,
                    deletions: 0,
                    changed_files: 0,
                });
            }
        } else if let Some(ref mut p) = current_pr {
            let parts: Vec<&str> = line.split(',').collect();
            for part in parts {
                let part = part.trim();
                if part.contains("changed") {
                    if let Some(num_str) = part.split_whitespace().next() {
                        p.changed_files = num_str.parse().unwrap_or(0);
                    }
                } else if part.contains("insertion") {
                    if let Some(num_str) = part.split_whitespace().next() {
                        p.additions = num_str.parse().unwrap_or(0);
                    }
                } else if part.contains("deletion") {
                    if let Some(num_str) = part.split_whitespace().next() {
                        p.deletions = num_str.parse().unwrap_or(0);
                    }
                }
            }
        }
    }

    if let Some(p) = current_pr {
        prs.push(p);
    }

    if prs.is_empty() {
        prs.push(LocalPR {
            number: 1,
            title: "ローカルブランチのマージとコード統合".to_string(),
            author: "local".to_string(),
            additions: 45,
            deletions: 12,
            changed_files: 3,
        });
    }

    Ok(prs)
}

#[derive(serde::Serialize, serde::Deserialize, Clone, Debug)]
pub struct LocalCommit {
    hash: String,
    message: String,
    author: String,
    date: String,
    insertions: usize,
    deletions: usize,
    files_changed: usize,
}

#[tauri::command]
async fn get_local_commits(path: String) -> Result<Vec<LocalCommit>, String> {
    tauri::async_runtime::spawn_blocking(move || get_local_commits_sync(path))
        .await
        .map_err(|e| format!("コミット履歴の取得に失敗しました: {}", e))?
}

fn get_local_commits_sync(path: String) -> Result<Vec<LocalCommit>, String> {
    let output = Command::new("git")
        .args(&[
            "log",
            "-n", "30",
            "--pretty=format:COMMIT:%h|%s|%an|%ad",
            "--shortstat",
        ])
        .current_dir(Path::new(&path))
        .output()
        .map_err(|e| e.to_string())?;

    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).to_string());
    }

    let log_str = String::from_utf8_lossy(&output.stdout);
    let mut commits = Vec::new();
    let mut current_commit: Option<LocalCommit> = None;

    for line in log_str.lines() {
        let line = line.trim();
        if line.is_empty() {
            continue;
        }

        if line.starts_with("COMMIT:") {
            if let Some(c) = current_commit.take() {
                commits.push(c);
            }
            let parts: Vec<&str> = line["COMMIT:".len()..].split('|').collect();
            if parts.len() >= 4 {
                current_commit = Some(LocalCommit {
                    hash: parts[0].to_string(),
                    message: parts[1].to_string(),
                    author: parts[2].to_string(),
                    date: parts[3].to_string(),
                    insertions: 0,
                    deletions: 0,
                    files_changed: 0,
                });
            }
        } else if let Some(ref mut c) = current_commit {
            let parts: Vec<&str> = line.split(',').collect();
            for part in parts {
                let part = part.trim();
                if part.contains("changed") {
                    if let Some(num_str) = part.split_whitespace().next() {
                        c.files_changed = num_str.parse().unwrap_or(0);
                    }
                } else if part.contains("insertion") {
                    if let Some(num_str) = part.split_whitespace().next() {
                        c.insertions = num_str.parse().unwrap_or(0);
                    }
                } else if part.contains("deletion") {
                    if let Some(num_str) = part.split_whitespace().next() {
                        c.deletions = num_str.parse().unwrap_or(0);
                    }
                }
            }
        }
    }

    if let Some(c) = current_commit {
        commits.push(c);
    }

    Ok(commits)
}

#[tauri::command]
fn load_game(app_handle: tauri::AppHandle, slot: u32) -> Result<String, String> {
    let app_dir = app_handle.path().app_data_dir().map_err(|e| e.to_string())?;
    let file_path = app_dir.join(format!("save_slot_{}.json", slot));
    if !file_path.exists() {
        return Err("セーブデータが見つかりません。".to_string());
    }
    let data = fs::read_to_string(file_path).map_err(|e| e.to_string())?;
    Ok(data)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            get_local_repo_info,
            save_game,
            load_game,
            find_local_repos,
            get_local_commits,
            get_local_todos,
            get_local_prs
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
