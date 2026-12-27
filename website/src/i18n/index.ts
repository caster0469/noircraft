import type { Locale } from '../types';

export const REPO_URL = 'https://github.com/caster0469/noircraft';
export const RELEASES_URL = `${REPO_URL}/releases`;
export const LATEST_RELEASE_URL = `${REPO_URL}/releases/latest`;
export const ISSUES_URL = `${REPO_URL}/issues`;
export const LICENSE_URL = `${REPO_URL}/blob/main/LICENSE`;
export const EXTENSION_SPEC_URL = `${REPO_URL}/blob/main/docs/EXTENSION_SPEC.md`;
export const NOIR_EDITOR_URL = 'https://github.com/caster0469/noir-editor';

export interface FeatureCopy {
  title: string;
  description: string;
}

export interface WebsiteCopy {
  pageTitle: string;
  navFeatures: string;
  navExtensions: string;
  navGithub: string;
  themeToLight: string;
  themeToDark: string;
  heroBadgeStack: string;
  heroBadgeNoAi: string;
  heroTagline: string;
  heroSubtitle: string;
  downloadWindows: string;
  downloadMacos: string;
  downloadLinux: string;
  githubRepoBtn: string;
  releaseChecking: string;
  releaseLatest: (version: string) => string;
  releaseFallback: string;
  wbElements: string;
  wbPreviewTitle: string;
  wbCodeTitle: string;
  wbStatusReady: string;
  featuresHeading: string;
  featuresSubheading: string;
  features: [
    FeatureCopy,
    FeatureCopy,
    FeatureCopy,
    FeatureCopy,
    FeatureCopy,
    FeatureCopy,
  ];
  extensionsHeading: string;
  extensionsSubheading: string;
  extSearchPlaceholder: string;
  extSearchLabel: string;
  extFilterAll: string;
  extFilterOfficial: string;
  extFilterVerified: string;
  extSourceLive: string;
  extSourceBundled: string;
  extRefresh: string;
  extRefreshing: string;
  extEmpty: string;
  extTierOfficial: string;
  extTierVerified: string;
  extTierCommunity: string;
  extStatusAvailable: string;
  extStatusComingSoon: string;
  extGithubLink: string;
  extCtaTitle: string;
  extCtaDesc: string;
  extCtaButton: string;
  footerCopy: string;
  footerFamily: string;
  footerLicense: string;
  footerReleases: string;
  footerIssues: string;
  registryDescOverrides: Record<string, string>;
}

export const translations: Record<Locale, WebsiteCopy> = {
  ja: {
    pageTitle: 'NoirCraft — GUI + Code ハイブリッド Minecraft Mod エディタ',
    navFeatures: '機能',
    navExtensions: '拡張機能',
    navGithub: 'GitHub',
    themeToLight: 'ライトテーマに切り替え',
    themeToDark: 'ダークテーマに切り替え',
    heroBadgeStack: 'Tauri v2 · React · Gradle / Java / JSON',
    heroBadgeNoAi: 'No built-in AI',
    heroTagline: 'GUI とコードを行き来する、軽量な Minecraft Mod エディタ。',
    heroSubtitle:
      'AI 機能なし。独自フォーマットなし。標準の Gradle / Java / JSON リポジトリのまま、ビジュアル編集とコード編集をひとつのワークスペースで完結できます。',
    downloadWindows: 'Windows',
    downloadMacos: 'macOS',
    downloadLinux: 'Linux',
    githubRepoBtn: 'GitHub リポジトリ',
    releaseChecking: 'GitHub Releases を確認中...',
    releaseLatest: (version) =>
      `最新リリース ${version} — GitHub Releases から各 OS 向けパッケージを取得`,
    releaseFallback:
      'リリースページ（GitHub Releases）から最新ビルドを確認できます',
    wbElements: 'MOD 要素',
    wbPreviewTitle: '3D プレビュー / 構えポーズ',
    wbCodeTitle: 'Item JSON / Java',
    wbStatusReady: 'JDK 17 検出済み · Forge 1.20.1 · AI なし',
    featuresHeading: '主な機能',
    featuresSubheading:
      '初心者向けの直感的な GUI と、上級者が好む標準コード開発の両方を妥協なく統合。',
    features: [
      {
        title: 'Beginner / Pro ハイブリッド & 標準 Gradle',
        description:
          'Beginner モードのテンプレート生成から Pro モードのコード編集までシームレスに切り替え可能。生成物は純粋な Gradle / Java / JSON 構成のため、他ツールともそのまま併用できます。',
      },
      {
        title: 'ビジュアル MOD UI ビルダー',
        description:
          'インベントリ、カスタムスクリーン、HUD オーバーレイをキャンバス上で配置し、スロット・ボタン・ゲージから Forge 対応の Java / リソースコードを自動生成します。',
      },
      {
        title: '3D モデルプレビュー & 構えポーズ',
        description:
          'Blockbench JSON と Blender の forge:obj（OBJ + MTL）モデルに対応。1人称・3人称・GUI・Ground 切り替えと、片手 / 両手構えポーズ（CROSSBOW_HOLD）をリアルタイム確認できます。',
      },
      {
        title: '遠距離武器 & 飛び道具スタジオ',
        description:
          '投擲型・発射型武器の弾道パラメータを GUI で調整し、3D 弾道オーバーレイで可視化。Forge 1.20.1 向けの Entity / Weapon Java コードをそのまま出力します。',
      },
      {
        title: 'GitHub OAuth & PR ワークフロー',
        description:
          'Device Flow ログイン、1 クリッククローン、差分確認、コミット、ブランチ操作、Pull Request 作成までをアプリ内に統合。チーム開発の導線を最短化します。',
      },
      {
        title: 'ゼロ設定 JDK 17 & 1 クリック Run Client',
        description:
          'OS ごとの JDK 17 を自動検出し、未導入時はワンクリックで導入をサポート。Gradle Wrapper と統合コンソールから 1 クリックで Minecraft クライアントを起動できます。',
      },
    ],
    extensionsHeading: '拡張機能ギャラリー',
    extensionsSubheading:
      '宣言的データ（JSON + テンプレート）だけで Minecraft バージョンやローダーを追加。registry.json と自動同期して表示します。',
    extSearchPlaceholder: '名前・ID・MC バージョン・ローダーで検索...',
    extSearchLabel: '拡張機能を検索',
    extFilterAll: 'All',
    extFilterOfficial: 'Official',
    extFilterVerified: 'Verified',
    extSourceLive: 'LIVE · raw.githubusercontent.com',
    extSourceBundled: 'SNAPSHOT · registry/registry.json',
    extRefresh: '再取得',
    extRefreshing: '取得中...',
    extEmpty: '条件に一致する拡張機能は見つかりませんでした。',
    extTierOfficial: 'OFFICIAL',
    extTierVerified: 'VERIFIED',
    extTierCommunity: 'COMMUNITY',
    extStatusAvailable: '利用可能',
    extStatusComingSoon: '準備中',
    extGithubLink: 'GitHub',
    extCtaTitle: '独自のターゲット拡張を公開する',
    extCtaDesc:
      'extension.json・paths.json・templates/ の仕様を確認し、registry/registry.json に PR を送ってギャラリーへ掲載できます。',
    extCtaButton: '拡張機能を作る',
    footerCopy: 'MIT License · 2026 caster0469',
    footerFamily: 'Noir Family',
    footerLicense: 'MIT License',
    footerReleases: 'Releases',
    footerIssues: 'Issues',
    registryDescOverrides: {},
  },
  en: {
    pageTitle: 'NoirCraft — GUI + Code Hybrid Minecraft Mod Editor',
    navFeatures: 'Features',
    navExtensions: 'Extensions',
    navGithub: 'GitHub',
    themeToLight: 'Switch to light theme',
    themeToDark: 'Switch to dark theme',
    heroBadgeStack: 'Tauri v2 · React · Gradle / Java / JSON',
    heroBadgeNoAi: 'No built-in AI',
    heroTagline: 'A lightweight GUI + Code hybrid Minecraft Mod Editor.',
    heroSubtitle:
      'No built-in AI. No proprietary lock-in. Build and edit standard Gradle, Java, and JSON repositories with both visual studios and direct code editing in one monochrome workspace.',
    downloadWindows: 'Windows',
    downloadMacos: 'macOS',
    downloadLinux: 'Linux',
    githubRepoBtn: 'GitHub Repository',
    releaseChecking: 'Checking GitHub Releases...',
    releaseLatest: (version) =>
      `Latest release ${version} — Download installers from GitHub Releases`,
    releaseFallback:
      'Browse platform installers and updates on GitHub Releases',
    wbElements: 'MOD Elements',
    wbPreviewTitle: '3D Preview / Hold Pose',
    wbCodeTitle: 'Item JSON / Java',
    wbStatusReady: 'JDK 17 Ready · Forge 1.20.1 · No AI',
    featuresHeading: 'Core Features',
    featuresSubheading:
      'Built for both beginners and experienced modders—keeping every file clean, transparent, and version-control friendly.',
    features: [
      {
        title: 'Beginner / Pro Hybrid & Standard Gradle',
        description:
          'Switch seamlessly between guided templates and full code editing. Every project stays a standard Gradle / Java / JSON repository compatible with any external IDE.',
      },
      {
        title: 'Visual MOD UI Builder',
        description:
          'Design inventories, custom screens, and HUD overlays visually on canvas, placing slots, buttons, and gauges that generate clean Forge Java and resource files.',
      },
      {
        title: '3D Model Preview & Hold Pose',
        description:
          'Supports Blockbench JSON and Blender forge:obj (OBJ + MTL) models with First-Person, Third-Person, GUI, and Ground views plus One/Two-Hand hold pose previews.',
      },
      {
        title: 'Ranged Weapon & Projectile Studio',
        description:
          'Tune velocity, gravity, and trajectory parameters with an interactive 3D trajectory overlay, generating ready-to-compile Forge 1.20.1 Entity and Weapon Java code.',
      },
      {
        title: 'GitHub OAuth & PR Workflow',
        description:
          'Built-in Device Flow login, one-click clone, diff review, commits, branch switching, and Pull Request creation directly inside the editor.',
      },
      {
        title: 'Zero-Setup JDK 17 & 1-Click Run Client',
        description:
          'Automatically detects JDK 17 across OSes with guided one-click installation when missing. Launch Minecraft clients from the bundled Gradle Wrapper console in one click.',
      },
    ],
    extensionsHeading: 'Extensions Gallery',
    extensionsSubheading:
      'Add Minecraft versions and loaders using declarative JSON and templates. Synced live with registry/registry.json.',
    extSearchPlaceholder: 'Search by name, ID, MC version, or loader...',
    extSearchLabel: 'Search extensions',
    extFilterAll: 'All',
    extFilterOfficial: 'Official',
    extFilterVerified: 'Verified',
    extSourceLive: 'LIVE · raw.githubusercontent.com',
    extSourceBundled: 'SNAPSHOT · registry/registry.json',
    extRefresh: 'Refresh',
    extRefreshing: 'Loading...',
    extEmpty: 'No extensions match your current filter.',
    extTierOfficial: 'OFFICIAL',
    extTierVerified: 'VERIFIED',
    extTierCommunity: 'COMMUNITY',
    extStatusAvailable: 'Available',
    extStatusComingSoon: 'Coming soon',
    extGithubLink: 'GitHub',
    extCtaTitle: 'Build an Extension',
    extCtaDesc:
      'Follow the declarative extension.json, paths.json, and templates/ spec, then submit a PR to registry/registry.json to be listed here.',
    extCtaButton: 'Build an Extension',
    footerCopy: 'MIT License · 2026 caster0469',
    footerFamily: 'Noir Family',
    footerLicense: 'MIT License',
    footerReleases: 'Releases',
    footerIssues: 'Issues',
    registryDescOverrides: {
      'forge-1.20.1':
        'Official target extension for Minecraft Forge 1.20.1 (47.4.0). Supports Blank / Starter Item templates and visual studios (bundled with the app).',
      'neoforge-26.1':
        'Official target extension for NeoForge 26.1 (planned Java 25 support). Templates and path conventions are currently in preparation.',
      'fabric-1.21.1':
        'Target extension for Fabric 1.21.1 (Fabric Loom / Fabric API, planned Java 21 support). Templates and path conventions are currently in preparation.',
    },
  },
};
