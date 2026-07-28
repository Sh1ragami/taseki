<div align="center">
  
<img width="500" alt="title" src="https://github.com/user-attachments/assets/1b91e8f7-b7a0-4726-b80b-1c09345d0d70" />

</div>

<br>
<div align="center">
  
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Tauri](https://img.shields.io/badge/Tauri-v2-24C8D8?logo=tauri&logoColor=white)](https://tauri.app/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)

</div>

<br>
<div align="center">
  
 ## [ブラウザですぐ試せるデモサイトはこちら](https://taseki.vercel.app/) 
  
 ※一部機能に制限あり
</div>
<br>

RepoFarm は、GitHub リポジトリからモンスターを生成・育成し、対戦を通じて自分のプロジェクトをアピールできる「モンスターファーム風」のデスクトップゲームアプリです。
<img width="1920" height="1080" alt="16" src="https://github.com/user-attachments/assets/1c6a8d2d-ec17-427c-9f2a-3f1193e38fcc" />

<br>

---

## コンセプト

日々の開発作業をゲーム感覚でより楽しくし、自身の作成したリポジトリの認知度を高めることを目指して開発されました。

- **開発体験のゲーム化**: コミットやリポジトリの成長がモンスターのステータスに反映され、モチベーション向上を支援します。
- **対戦によるプロジェクト宣伝**: 他の開発者とのモンスター対戦を通じて、自分のリポジトリやオープンソースプロジェクトをエンターテインメントとして紹介・拡散できます。


---

## 主な機能

- **リポジトリからモンスターを生成**
  GitHub リポジトリの各種データやメトリクスを解析し、独自のパラメータを持ったモンスターを生成します。
<table>
  <tr>
    <td align="center" valign="middle">
      <img src="https://github.com/user-attachments/assets/f53324d2-c8fe-4f2b-b3d2-4b100dd4de57" height="250px">
      <br><sub>生成モデル</sub>
    </td>
    <td align="center" valign="middle">
      <img src="https://github.com/user-attachments/assets/8e23ca06-655d-4cb9-ba91-ee4b2bdd028c" height="250px">
      <br><sub>実装済みモンスター</sub>
    </td>
  </tr>
</table>


- **モンスターの育成**
  生成したモンスターのトレーニングや強化を行い、対戦に向けたパラメータ調整を行います。

- **対戦システム (未実施)**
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

---

## リソース & 関連リンク

- [ProtoPedia](https://protopedia.net/prototype/8968)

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
      <img src="https://github.com/identicons/ruihigashi.png" width="80px;" alt="東流生"/><br />
      <sub><b>東 流生</b></sub>
    </td>
    <td align="center" width="120px">
      <img src="https://github.com/identicons/uchinomanami.png" width="80px;" alt="内野愛美"/><br />
      <sub><b>内野 愛美</b></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="120px">
      <img src="https://github.com/identicons/yo-ta0016.png" width="80px;" alt="黒木耀太"/><br />
      <sub><b>黒木 耀太</b></sub>
    </td>
    <td align="center" width="120px">
      <img src="https://github.com/identicons/2301038.png" width="80px;" alt="早川政輝"/><br />
      <sub><b>早川 政輝</b></sub>
    </td>
    <td align="center" width="120px">
      <img src="https://github.com/identicons/Su-3214.png" width="80px;" alt="桝崎達也"/><br />
      <sub><b>桝崎 達也</b></sub>
    </td>
    <td align="center" width="120px">
      <img src="https://github.com/identicons/ishihara0212.png" width="80px;" alt="石原健太郎"/><br />
      <sub><b>石原 健太郎</b></sub>
    </td>
  </tr>
</table>

---

## ライセンス

本プロジェクトは [MIT License](LICENSE) のもとで公開されています。
