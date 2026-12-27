# NoirCraft ターゲット拡張仕様書（EXTENSION_SPEC）

このドキュメントは、チームメンバーやコミュニティ開発者が NoirCraft 向けの宣言的ターゲット拡張（Forge / NeoForge / Fabric / Quilt など）を作成・配布・導入するための仕様を定義します。

NoirCraft のターゲット拡張は実行スクリプトを含まない **宣言的データ（JSON + テンプレートファイル）** のみで構成され、アプリ本体を改修せずに新しいローダーや Minecraft バージョンを追加できます。

---

## 1. ディレクトリ構成

拡張パッケージは、ルート（または GitHub アーカイブ ZIP 内の単一トップレベルディレクトリ）に以下の構造を持ちます。

```text
<extension-id>/
├── extension.json        # 必須: 拡張メタデータ・JDK 要件・Gradle タスク定義
├── paths.json            # 必須: ソース / リソースディレクトリ規約
└── templates/
    ├── project/          # 必須: 新規プロジェクト作成時のベーステンプレート（Blank）
    │   ├── build.gradle
    │   ├── settings.gradle
    │   ├── gradle.properties
    │   ├── gradlew
    │   ├── gradlew.bat
    │   ├── gradle/wrapper/
    │   └── src/main/...
    └── starter-item/     # 任意: オーバーレイテンプレート（例: Starter Item）
        └── src/main/...
```

### インストール先

- **同梱拡張（Bundled）**: アプリリソース内の `extensions/<id>/`（例: `forge-1.20.1`）。アプリ内からのアンインストールはできません。
- **ユーザー導入拡張（User）**: OS ごとの `app_data_dir()/extensions/<id>/`（例: Windows `%APPDATA%\dev.noircraft.app\extensions\<id>\`、macOS `~/Library/Application Support/dev.noircraft.app/extensions/<id>/`、Linux `~/.local/share/dev.noircraft.app/extensions/<id>/`）。
- 同梱拡張と同じ `id` を持つユーザー拡張のインストールは拒否され、安全に保護されます。

---

## 2. `extension.json` 仕様

拡張の基本情報と実行環境要件を定義します。

```json
{
  "id": "forge-1.20.1",
  "name": "Forge 1.20.1",
  "loader": "forge",
  "mcVersion": "1.20.1",
  "loaderVersion": "47.4.0",
  "javaVersion": 17,
  "version": "1.0.0",
  "author": "NoirCraft Official",
  "description": "Minecraft Forge 1.20.1 向けターゲット拡張",
  "repoUrl": "https://github.com/caster0469/noircraft",
  "tasks": [
    {
      "id": "runClient",
      "label": "Run Client",
      "gradleTask": "runClient"
    },
    {
      "id": "build",
      "label": "Build",
      "gradleTask": "build"
    }
  ]
}
```

### フィールド一覧

| フィールド | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| `id` | `string` | 必須 | 一意の識別子。半角英小文字・数字・`-`・`_` のみ（2〜64文字、先頭は英数字）。ディレクトリ名にも使用されます。 |
| `name` | `string` | 必須 | UI に表示される拡張名（例: `NeoForge 26.1`）。 |
| `loader` | `string` | 必須 | ローダー識別子（例: `forge`, `neoforge`, `fabric`）。 |
| `mcVersion` | `string` | 必須 | 対象 Minecraft バージョン（例: `1.20.1`, `1.21.1`）。 |
| `loaderVersion` | `string` | 必須 | ローダーのバージョン（例: `47.4.0`）。 |
| `javaVersion` | `number` | 必須 | 必要な JDK メジャーバージョン（例: `17`, `21`, `25`）。 |
| `tasks` | `ExtensionTask[]` | 必須 | 実行マネージャーから呼べる Gradle タスク一覧（`id`, `label`, `gradleTask`）。 |
| `version` | `string` | 任意 | 拡張自体のバージョン（例: `1.0.0`）。 |
| `author` | `string` | 任意 | 作成者・組織名。 |
| `description` | `string` | 任意 | 拡張の概要説明。 |
| `repoUrl` | `string` | 任意 | ソースリポジトリ URL（`https://`）。 |

---

## 3. `paths.json` 仕様

NoirCraft が新規プロジェクト生成時に作成するディレクトリや、Mod メタデータ・リソース参照規約を定義します。

```json
{
  "modsToml": "src/main/resources/META-INF/mods.toml",
  "recipesDir": "src/main/resources/data/{modid}/recipes",
  "modelsDir": "src/main/resources/assets/{modid}/models",
  "blockstatesDir": "src/main/resources/assets/{modid}/blockstates",
  "texturesDir": "src/main/resources/assets/{modid}/textures",
  "langDir": "src/main/resources/assets/{modid}/lang",
  "javaDir": "src/main/java"
}
```

### フィールド一覧

| フィールド | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| `modsToml` | `string` | 必須 | Mod 定義ファイルの相対パス（Fabric の場合は `src/main/resources/fabric.mod.json`、NeoForge 1.21+ の場合は `neoforge.mods.toml` など）。 |
| `recipesDir` | `string` | 必須 | レシピ JSON ディレクトリ。`{modid}` は実際の Mod ID に置換されます。 |
| `modelsDir` | `string` | 必須 | モデル JSON ディレクトリ（配下に `item/`・`block/` を自動生成）。 |
| `blockstatesDir` | `string` | 任意 | ブロックステート JSON ディレクトリ。 |
| `texturesDir` | `string` | 任意 | テクスチャ PNG ディレクトリ（配下に `item/`・`block/` を自動生成）。 |
| `langDir` | `string` | 必須 | 言語ファイル JSON ディレクトリ。 |
| `javaDir` | `string` | 必須 | Java ソースルートディレクトリ。 |

### パス検証ルール

- すべてのパスはプロジェクトルートからの **相対パス** で記述してください。
- 絶対パス（`/etc/...`、`C:\...`）や親ディレクトリ参照（`..`）を含む拡張はインストール時に拒否されます。

---

## 4. `templates/` 仕様

新規プロジェクト作成時、`templates/project/` の全ファイルが生成先へ展開されます。オーバーレイテンプレート（例: `starter-item`）が選択された場合は、`templates/<templateId>/` のファイルで上書き展開されます。

### テキストプレースホルダー

バイナリファイル（`.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.ico`, `.jar`, `.zip`, `.class`）を除くテキストファイル内の以下のトークンは自動置換されます。

| プレースホルダー | 置換後の値 |
| --- | --- |
| `{{mod_id}}` | ユーザーが入力した Mod ID（例: `noir_example`） |
| `{{mod_name}}` | ユーザーが入力した Mod 名（例: `Noir Example Mod`） |
| `{{package_name}}` | Java パッケージ名（例: `com.example.noir_example`） |
| `{{main_class}}` | PascalCase 変換されたメインクラス名（例: `NoirExampleMod`） |
| `{{mod_version}}` | Mod バージョン（例: `1.0.0`） |

### 特殊パス変換ルール

- `src/main/java/MainMod.java.tmpl` は `src/main/java/<package_name のスラッシュ区切り>/<main_class>.java` へ配置され、作成直後に開くメインファイルとして扱われます。
- パス内の `assets/mod_id/` は `assets/<mod_id>/` へ自動変換されます。
- Unix 系 OS では `gradlew` に実行権限（`0755`）が自動付与されます。

---

## 5. トラストティア（Trust Tiers）

NoirCraft の拡張マネージャーは、導入元に応じて 3 段階のトラストティアをモノクローム枠線バッジで表示します。

| ティア | 説明 |
| --- | --- |
| `OFFICIAL` | NoirCraft 公式管理・アプリ同梱または公式レジストリ承認済みの拡張。 |
| `VERIFIED` | レビュー済みで `registry/registry.json` に掲載されたパートナー／コミュニティ拡張。 |
| `COMMUNITY` | ユーザーが GitHub URL またはローカル ZIP から直接導入した未検証拡張。信頼できる配布元からのみ導入してください。 |

---

## 6. 配布方法と `registry.json` 登録

### ローカル ZIP / GitHub URL での配布

1. リポジトリまたは ZIP のルート（または単一トップレベルフォルダ直下）に `extension.json`, `paths.json`, `templates/` を配置します。
2. NoirCraft 左アクティビティバーの `拡張機能` → `GitHub URL / ZIP から導入` から直接テスト導入できます。
   - GitHub リポジトリ URL（例: `https://github.com/<owner>/<repo>` または `/tree/<branch>`）を指定すると、自動でアーカイブ ZIP URL に変換して取得されます。
   - ZIP 展開時には **zip-slip 対策**（絶対パス・`..`・シンボリックリンクの拒否）および必須マニフェスト検証が実行されます。

### 公式 / 検証済みレジストリへの掲載（`registry/registry.json`）

`registry/registry.json` に以下の形式でエントリを追加して PR を送信します。

```json
{
  "id": "neoforge-26.1",
  "name": "NeoForge 26.1",
  "description": "NeoForge 26.1 向けターゲット拡張",
  "loader": "neoforge",
  "mcVersion": "26.1",
  "javaVersion": 25,
  "tier": "official",
  "author": "NoirCraft Official",
  "repoUrl": "https://github.com/caster0469/noircraft",
  "downloadUrl": "https://github.com/caster0469/noircraft-ext-neoforge-26.1/archive/refs/heads/main.zip",
  "version": "1.0.0",
  "status": "available"
}
```

- `status` が `"coming_soon"` の項目は、UI 上でボタンが無効化（`準備中`）され、404 エラーを防止します。
- アプリは起動時・更新時にリモートの `registry.json` を 8 秒タイムアウトで取得し、失敗した場合は同梱の `registry/registry.json` に自動フォールバックします。
