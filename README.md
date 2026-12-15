<div align="center">

<img width="760" alt="RepoFarm Title" src="docs/media/01_title.jpg" />

# RepoFarm

**GitHubリポジトリを3Dモンスターとして召喚・育成し、60秒コード探索デュエルやギルドカジノで遊ぶ「モンスターファーム風」開発者向けデスクトップゲーム**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Tauri](https://img.shields.io/badge/Tauri-v2-24C8D8?logo=tauri&logoColor=white)](https://tauri.app/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-3D-000000?logo=threedotjs&logoColor=white)](https://threejs.org/)

### [ブラウザですぐ試せるデモサイトはこちら](https://taseki.vercel.app/)
<sub>※デスクトップ版（Tauri）ではローカルGitスキャン・高速描画などの全機能が利用できます</sub>

</div>

---

## コンセプト

日々の開発作業をゲーム感覚で楽しく続け、作ったリポジトリや気になるOSSとの出会いを広げることを目指して開発しました。

- **開発体験のゲーミフィケーション**: 普段の Git コミット・PR をスキルツリー形式で修練に反映し、ゴールド・人気度・3D装備・必殺技を解放できます。
- **実力勝負の60秒コード探索デュエル**: VS Code 風エディタで未知の公開OSSリポジトリへ潜入し、60秒以内にコードの中枢や改善箇所を見つけ出す競技バトル。育成差による不公平をなくし、純粋な読解力・探索力で勝負します。
- **カジュアルに遊べるギルドカジノ**: スター数当て「ハイ＆ロー」、3リール「ラッキースロット」、4択「このコード何語？」の3つのミニゲームで息抜きしながらOSS知識やゴールドを獲得できます。

---

## プレイ映像（GIF / 動画）

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/media/demo_battle.gif" alt="60秒コード探索デュエル" width="100%" />
      <br />
      <b>OZアリーナ：60秒コード探索デュエル</b>
      <br />
      <sub><a href="docs/media/demo_battle.mp4">フル動画（MP4）を見る</a></sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/media/demo_wardrobe.gif" alt="3Dきせかえ＆ショップ" width="100%" />
      <br />
      <b>3D装備ショップ＆きせかえ・必殺技</b>
      <br />
      <sub><a href="docs/media/demo_wardrobe.mp4">フル動画（MP4）を見る</a></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/media/demo_summon.gif" alt="円盤石の神殿 召喚" width="100%" />
      <br />
      <b>円盤石の神殿：リポジトリ召喚</b>
      <br />
      <sub><a href="docs/media/demo_summon.mp4">フル動画（MP4）を見る</a></sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/media/demo_ranch.gif" alt="マイ牧場＆スキルツリー修練" width="100%" />
      <br />
      <b>マイ牧場＆コミット・スキルツリー修練</b>
      <br />
      <sub><a href="docs/media/demo_ranch.mp4">フル動画（MP4）を見る</a></sub>
    </td>
  </tr>
</table>

---

## 主な機能

### 1. 円盤石の神殿（リポジトリ召喚＆モンスター管理）
ローカルの Git リポジトリや GitHub リポジトリを解析し、主要言語や規模に応じて3Dモンスターを召喚します。新しいモンスターを召喚しても前の相棒は自動で「控え（冬眠）」に保存され、いつでも交代できます。

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/media/10_summon_altar.jpg" alt="円盤石の祭壇" width="100%" />
      <br /><sub>円盤石の祭壇での召喚演出</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/media/02_ranch.jpg" alt="マイ牧場" width="100%" />
      <br /><sub>マイ牧場（3D装備をまとった相棒）</sub>
    </td>
  </tr>
</table>

### 2. コミット／PR スキルツリー修練
実際の開発履歴（コミット・Pull Request）を辿ってスキルツリーを解放します。修練を進めることで **ゴールド・宣伝力・専用3D装備・必殺技スタイル（全5種）** がアンロックされます。

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/media/07_skill_tree.jpg" alt="スキルツリー修練" width="100%" />
      <br /><sub>コミット・PR連動スキルツリー</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/media/09_promotion.jpg" alt="宣伝掲示板" width="100%" />
      <br /><sub>宣伝掲示板＆ブリーダー証カード</sub>
    </td>
  </tr>
</table>

### 3. 3D装備ショップ＆きせかえ・必殺技カスタム
街の **「ショップ・コルト」** では毎週品揃えが入れ替わる3D装備（頭・顔・背中オーラ 全36種）を購入できます。牧場小屋の **「きせかえ」** では360°回転プレビューしながら装備の着脱や、戦闘用 **必殺技スタイル（5種）** の実演・付け替えが可能です。

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/media/05_wardrobe.jpg" alt="きせかえ" width="100%" />
      <br /><sub>きせかえ（3D装備＆必殺技プレビュー）</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/media/06_shop.jpg" alt="ショップ・コルト" width="100%" />
      <br /><sub>ショップ・コルト（週替わり3D装備）</sub>
    </td>
  </tr>
</table>

### 4. OZアリーナ（60秒コード探索デュエル）
ランダムな公開OSSや指定リポジトリへ潜入し、VS Code風エディタで「コア中枢」「改善スポット」「技術スタック」の3ターゲットを60秒以内に撃破する対戦モードです。右側の3D闘技場ではモンスター同士がリアルタイムに攻防を繰り広げ、試合終了後にはアニメ風トドメカットインと **READMEリーディング＆Star交流タイム** が用意されています。

<div align="center">
  <img src="docs/media/08_arena_battle.jpg" alt="OZアリーナ 60秒コード探索デュエル" width="90%" />
</div>

### 5. 街の広場＆ギルドカジノ（3種のカジュアルミニゲーム）
街エリアの **「ギルドカジノ」** に入ると、3Dカジノフロア内の各ゲーム台から3種類のカジュアルゲームを遊べます。

- **スター ハイ＆ロー**: 実在する36種の有名OSSリポジトリのGitHubスター数が多いか少ないかを2択で予想。連勝ダブルアップ＆精算の駆け引きが楽しめます。
- **ラッキースロット**: 3リール回転スロット。3つ揃いで最大25倍、2つ揃いでも1.5倍のゴールドを獲得できます。
- **このコード何語？**: 短いコード断片を見て12言語の中から4択で当てる全5問のスピードクイズ（解説付き）。

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/media/03_town_square.jpg" alt="街の広場" width="100%" />
      <br /><sub>街エリア（ショップ・ギルドカジノ・神殿）</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/media/04_casino_hall.jpg" alt="ギルドカジノ" width="100%" />
      <br /><sub>ギルドカジノ（スロット・ハイ＆ロー・言語クイズ）</sub>
    </td>
  </tr>
</table>

---

## 技術スタック

| 分類 | 使用技術 / ツール |
| :--- | :--- |
| **Desktop Framework** | Tauri v2 (Rust) |
| **Frontend** | React 19, TypeScript 5.8 |
| **Build Tool** | Vite 7 (Code Splitting / Lazy Loading) |
| **Styling** | Tailwind CSS v4 |
| **3D / Rendering** | Three.js (GLB 3Dモンスター＆プロシージャル3D装備) |
| **Audio** | Web Audio API (`AudioBuffer` ゼロ遅延SFX) + 空間BGM管理 |
| **Icons / Effects** | Lucide React, canvas-confetti |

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
