# RepoFarm

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Tauri](https://img.shields.io/badge/Tauri-v2-24C8D8?logo=tauri&logoColor=white)](https://tauri.app/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)

RepoFarm は、GitHub リポジトリからモンスターを生成・育成し、対戦を通じて自分のプロジェクトをアピールできる「モンスターファーム風」のデスクトップゲームアプリです。

---

## コンセプト

日々の開発作業をゲーム感覚でより楽しくし、自身の作成したリポジトリの認知度を高めることを目指して開発されました。

- **開発体験のゲーム化**: コミットやリポジトリの成長がモンスターのステータスに反映され、モチベーション向上を支援します。
- **対戦によるプロジェクト宣伝**: 他の開発者とのモンスター対戦を通じて、自分のリポジトリやオープンソースプロジェクトをエンターテインメントとして紹介・拡散できます。

---

## 主な機能

- **リポジトリからの召喚 (Summon)**
  GitHub リポジトリの各種データやメトリクスを解析し、独自のパラメータを持ったモンスターを生成します。

- **モンスターの育成 (Train)**
  生成したモンスターのトレーニングや強化を行い、対戦に向けたパラメータ調整を行います。

- **対戦システム (Battle)**
  他リポジトリから生まれしモンスターたちとバトルを行い、リポジトリの強さや魅力をアピールできます。

---

## 技術スタック

| 分類 | 使用技術 / ツール |
| :--- | :--- |
| **Framework** | Tauri v2 (Rust) |
| **Frontend** | React 19, TypeScript |
| **Build Tool** | Vite 7 |
| **Styling** | Tailwind CSS v4 |
| **3D / Rendering** | Three.js |
| **UI Components** | Lucide React |

---

## 開発環境のセットアップ

### 前提条件

- [Node.js](https://nodejs.org/) (v18 以上推奨)
- [Rust](https://www.rust-lang.org/) (Tauri v2 のビルド環境)

### インストールと起動

1. **リポジトリのクローン**
   ```bash
   git clone https://github.com/Sh1ragami/taseki.git
   cd taseki
   ```

2. **依存パッケージのインストール**
   ```bash
   npm install
   ```

3. **開発サーバーの起動 (Tauri デスクトップ環境)**
   ```bash
   npm run tauri dev
   ```

   ※ Web フロントエンドのみをブラウザでプレビューする場合:
   ```bash
   npm run dev
   ```

4. **プロダクションビルド**
   ```bash
   npm run tauri build
   ```

---

## リソース & 関連リンク

- [Canva プレゼンテーション](https://canva.link/7kyeytxn9zkrw1e)
- [ProtoPedia プロトタイプページ](https://protopedia.net/prototype/private/3978a78e-77f9-4993-bd0a-cde837649c0d)

---

## 開発メンバー (Contributors)

<table>
  <tr>
    <td align="center" width="120px">
      <a href="https://github.com/Sh1ragami">
        <img src="https://github.com/Sh1ragami.png" width="80px;" alt="白神晴陽"/><br />
        <sub><b>白神 晴陽</b></sub>
      </a>
    </td>
    <td align="center" width="120px">
      <a href="https://github.com/miyuseki">
        <img src="https://github.com/miyuseki.png" width="80px;" alt="関美優"/><br />
        <sub><b>関 美優</b></sub>
      </a>
    </td>
    <td align="center" width="120px">
      <img src="https://github.com/identicons/azuma-ryusei.png" width="80px;" alt="東流生"/><br />
      <sub><b>東 流生</b></sub>
    </td>
    <td align="center" width="120px">
      <img src="https://github.com/identicons/uchino-manami.png" width="80px;" alt="内野愛美"/><br />
      <sub><b>内野 愛美</b></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="120px">
      <img src="https://github.com/identicons/kuroki-yota.png" width="80px;" alt="黒木耀太"/><br />
      <sub><b>黒木 耀太</b></sub>
    </td>
    <td align="center" width="120px">
      <img src="https://github.com/identicons/hayakawa-masaki.png" width="80px;" alt="早川政輝"/><br />
      <sub><b>早川 政輝</b></sub>
    </td>
    <td align="center" width="120px">
      <img src="https://github.com/identicons/masuzaki-tatsuya.png" width="80px;" alt="桝崎達也"/><br />
      <sub><b>桝崎 達也</b></sub>
    </td>
    <td align="center" width="120px">
      <img src="https://github.com/identicons/ishihara-kentaro.png" width="80px;" alt="石原健太郎"/><br />
      <sub><b>石原 健太郎</b></sub>
    </td>
  </tr>
</table>

---

## ライセンス

本プロジェクトは [MIT License](LICENSE) のもとで公開されています。
