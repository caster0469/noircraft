# NoirCraft ロードマップ

NoirCraft は、GUI とコードのハイブリッド編集に対応した軽量な Minecraft Mod エディタです（Tauri v2 + React + TypeScript / AI 機能なし）。

---

## Milestone 0: 基盤整備・テンプレート・gradlew・JDK

- **M0-1: オンボーディング & ワークスペース基盤（本マイルストーン）**
  - 日本語 `ROADMAP.md` の整備
  - 新規 Mod プロジェクトモーダルの刷新（`Beginner` / `Pro` タブ、カスタムテーマ対応ドロップダウン、`Blank` / `Starter Item` テンプレート）
  - GUI モードホームの Mod ダッシュボード化（プロジェクト概要、`Run Client` / `Code で開く`、Milestone 1 エントリーカード）
- **M0-2: Gradle Wrapper (`gradlew`) 基盤**
  - 新規プロジェクト生成時の Gradle Wrapper 同梱・管理
  - `runClient` / `build` タスク実行の安定化とログ整形
- **M0-3: JDK 17 自動検出・導入サポート**
  - OS ごとの JDK 17 検出精度向上とワンクリック導入導線

---

## Milestone 1: GUI Item / Block / Recipe + 3D プレビュー

- **Item ビジュアルエディタ**: レジストリ登録、基本プロパティ、言語ファイル（`ja_jp.json` / `en_us.json`）、モデル JSON・テクスチャ連携
- **Block ビジュアルエディタ**: ブロック特性、ドロップ設定、ブロックステート / モデル生成
- **Recipe ビジュアルエディタ**: 作業台（定型 / 不定形）・かまどレシピの GUI 編集
- **3D プレビュー**: 作成したアイテム・ブロックモデルのリアルタイム 3D プレビュー表示

---

## Milestone 2: ビジュアル MOD UI ビルダー

- **画面 / コンテナ設計**: インベントリ・カスタムスクリーン・HUD オーバーレイのビジュアルレイアウト
- **スロット & ウィジェット配置**: ボタン・ラベル・ゲージ等の配置と Java / リソースコード生成

---

## Milestone 2.5: 高度な 3D アセット取り込み・構えポーズプレビュー・飛び道具スタジオ（完了）

- **M2.5-1: 3D アセット取り込み & 片手 / 両手構えプレビュー（完了）**
  - Item（`2d_png` / `blockbench_json` / `blender_obj`）と Block（`cube_all` / `cube_faces` / `blockbench_json` / `blender_obj`）の取り込み・テクスチャ参照変換
  - Minecraft 標準 `display` トランスフォーム（`firstperson_righthand` / `thirdperson_righthand` / `gui` / `ground`）の読み書き・プリセット（`銃` / `剣` / `標準`）・スライダー編集
  - `two_hand` 指定時の Forge 1.20.1 マーカー保護 `Item` サブクラス生成（`IClientItemExtensions#getArmPose` -> `HumanoidModel.ArmPose.CROSSBOW_HOLD`）
  - Three.js `OBJLoader` + `MTLLoader`（`NearestFilter` / `SRGBColorSpace`）対応、`Free | 1人称 | 3人称 | GUI | Ground` ポーズバー、半透明モノクロ Steve リグ、3人称時の `1st Person` PIP インセット、GUI 16×16 スロット表示
- **M2.5-2: 飛び道具・遠距離武器スタジオ（完了）**
  - 投擲型・発射型武器の弾道パラメータ編集、3D 弾道オーバーレイプレビュー、Forge 1.20.1 Entity / Weapon Java コード生成

---

## Milestone 3: Git / GitHub PR 連携 + ファイルウォッチャー同期（完了）

- **M3-1: Git / GitHub ワークフロー（完了）**: ブランチ切り替え、差分確認、コミット、GitHub PR 作成・確認のアプリ内統合
- **M3-2: ファイルウォッチャー双方向同期 & クリック可能なエラーログジャンプ（完了）**: Rust `notify`（約300ms デバウンス、`src/` と Gradle 設定ファイルを監視、`.git/`・`build/`・`.gradle/`・`run/` を除外）による自動同期、未保存編集時の外部変更検知インラインバー、Gradle / `runClient` ログ解析による `問題` / `コンソール` からの Code 該当行ジャンプ
- **M3-3: GitHub OAuth ログイン・1 クリッククローン & 公開フロー（完了）**: Device Flow ログイン、PAT フォールバック、リポジトリ一覧からの 1 クリッククローン、新規 GitHub リポジトリ作成・`origin` 接続

---

## Milestone 4: 公式・検証済み拡張ストア + Noir スタイル公式サイト（完了）

- **M4-1: アプリ内拡張機能マネージャー & `registry.json` トラストティア（完了）**:
  - `registry/registry.json` 定義（`forge-1.20.1` 同梱 `official` / `available`、`neoforge-26.1`・`fabric-1.21.1` は `coming_soon`）および日本語仕様書 `docs/EXTENSION_SPEC.md` 整備
  - Rust 拡張管理コマンド実装（8秒タイムアウト＋同梱フォールバック付きレジストリ取得、zip-slip 対策付きローカル ZIP / GitHub URL 導入、`app_data_dir()/extensions/` 管理、同梱拡張保護付きアンインストール）
  - 左アクティビティバー `拡張機能` ビュー（Noir モノクローム 1px 罫線 UI、`OFFICIAL` / `VERIFIED` / `COMMUNITY` バッジ、右ペイン `Extension Details`、`NewProjectModal` 即時反映）
- **M4-2: Noir スタイル公式サイト & ライブ拡張ギャラリー（完了）**:
  - `website/` 配下に独立した Vite + React + TypeScript 静的サイトを構築（Cloudflare Pages / GitHub Pages 対応・相対パス出力・バックエンド不要）
  - `caster0469/noir-editor` 準拠の純粋モノクローム Dark / Light トークン、1px ヘアライン罫線、日本語 / 英語切り替え、GitHub Releases 連動の OS 別ダウンロード導線（Windows / macOS / Linux）を実装
  - `registry/registry.json` ライブ同期＋同梱スナップショットフォールバック対応の拡張ギャラリー（検索・`All | Official | Verified` フィルタ・`OFFICIAL` / `VERIFIED` バッジ・`docs/EXTENSION_SPEC.md` への CTA）を整備
