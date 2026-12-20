# NoirCraft

GUI とコードのハイブリッド編集に対応した、軽量な Minecraft Mod エディタ（Tauri v2 + React + TypeScript / AI 機能なし）。

## 主な機能（Phase 1）

- **モノクローム UI & i18n**: Dark / Light テーマ切り替え（アクセントカラー `#10b981`）および日本語 / 英語切り替えに対応
- **拡張ベースの構成**: `extensions/forge-1.20.1/` に Forge 1.20.1（Forge `47.4.0` / Java `17`）の定義・パス規約・テンプレートを同梱
- **新規 Mod プロジェクト生成**: Mod Name / Mod ID / Package / 保存先を指定し、標準の ForgeGradle 1.20.1 プロジェクトを生成
- **ワークスペースシェル**:
  - トップバー（タイトル、`GUI | Code` モード切替、`Run Client` 実行）
  - 左ペイン: プロジェクトファイルツリー
  - 中央ペイン: コードエディタ（`Ctrl+S` / `Cmd+S` 保存対応）
  - 下部コンソール: JDK 17 検出バッジと Gradle 実行ログのリアルタイムストリーミング

## ディレクトリ構成

```text
noircraft/
├── extensions/
│   └── forge-1.20.1/          # Forge 1.20.1 拡張定義・パス・テンプレート
├── src/                       # React + TypeScript フロントエンド
└── src-tauri/                 # Tauri v2 (Rust) バックエンド
```

## 開発コマンド

```bash
# 依存パッケージのインストール
pnpm install

# フロントエンド型チェック
pnpm tsc --noEmit

# Rust バックエンドのコンパイルチェック
cargo check --manifest-path src-tauri/Cargo.toml

# 開発サーバー起動
pnpm tauri dev
```
