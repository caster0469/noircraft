import type {
  FileTreeNode,
  GradleLogEvent,
  ProblemCategory,
  ProblemEntry,
} from '../types';

export interface ProjectFileIndex {
  /** Normalized slash-separated relative path (lowercase on lookup) -> absolute path */
  byRelPath: Map<string, string>;
  /** Exact relative path (forward slashes) -> absolute path */
  byRelPathExact: Map<string, string>;
  /** File basename (e.g. MyMod.java) -> list of absolute paths */
  byFileName: Map<string, string[]>;
}

export interface LogParseContext {
  projectDir: string | null;
  modId: string | null;
  modPackage: string | null;
  fileIndex: ProjectFileIndex;
}

export interface ParsedLogLocation {
  filePath: string;
  displayPath: string;
  line: number;
  column?: number;
  category: ProblemCategory;
  severity: 'error' | 'warning';
  message: string;
  dedupeKey: string;
}

function toSlashes(p: string): string {
  return p.replace(/\\/g, '/');
}

function stripLeadingSlashes(p: string): string {
  return p.replace(/^\/+/, '');
}

function joinProjectPath(projectDir: string, relPath: string): string {
  const cleanDir = projectDir.replace(/[\\/]+$/, '');
  const sep = cleanDir.includes('\\') && !cleanDir.includes('/') ? '\\' : '/';
  const normalizedRel = stripLeadingSlashes(toSlashes(relPath)).replace(/\//g, sep);
  return `${cleanDir}${sep}${normalizedRel}`;
}

export function toRelativeDisplayPath(
  filePath: string,
  projectDir: string | null,
): string {
  const normFile = toSlashes(filePath);
  if (projectDir) {
    const normRoot = toSlashes(projectDir).replace(/\/+$/, '');
    if (normFile.toLowerCase().startsWith(normRoot.toLowerCase() + '/')) {
      return normFile.slice(normRoot.length + 1);
    }
  }
  const srcIdx = normFile.indexOf('src/');
  if (srcIdx >= 0) {
    return normFile.slice(srcIdx);
  }
  return normFile;
}

export function extractModPackageFromMainFile(
  mainFile: string | null | undefined,
): string | null {
  if (!mainFile) return null;
  const norm = toSlashes(mainFile);
  const marker = '/src/main/java/';
  const idx = norm.indexOf(marker);
  if (idx < 0) return null;
  const rel = norm.slice(idx + marker.length);
  const lastSlash = rel.lastIndexOf('/');
  if (lastSlash <= 0) return null;
  const pkg = rel.slice(0, lastSlash).replace(/\//g, '.');
  return pkg.length > 0 ? pkg : null;
}

export function indexProjectFiles(root: FileTreeNode | null): ProjectFileIndex {
  const byRelPath = new Map<string, string>();
  const byRelPathExact = new Map<string, string>();
  const byFileName = new Map<string, string[]>();

  if (!root) {
    return { byRelPath, byRelPathExact, byFileName };
  }

  const rootNorm = toSlashes(root.path).replace(/\/+$/, '');

  const walk = (node: FileTreeNode) => {
    if (node.isDir) {
      node.children.forEach(walk);
      return;
    }
    const norm = toSlashes(node.path);
    const rel = norm.toLowerCase().startsWith(rootNorm.toLowerCase() + '/')
      ? norm.slice(rootNorm.length + 1)
      : node.name;
    byRelPathExact.set(rel, node.path);
    byRelPath.set(rel.toLowerCase(), node.path);

    const existing = byFileName.get(node.name) ?? [];
    existing.push(node.path);
    byFileName.set(node.name, existing);
  };

  walk(root);
  return { byRelPath, byRelPathExact, byFileName };
}

function resolveProjectFile(
  rawPath: string,
  ctx: LogParseContext,
): string | null {
  const cleaned = rawPath.trim().replace(/^["']|["']$/g, '');
  if (!cleaned) return null;
  const norm = toSlashes(cleaned);

  // Direct hit against relative path inside project
  const exact = ctx.fileIndex.byRelPathExact.get(norm);
  if (exact) return exact;
  const lower = ctx.fileIndex.byRelPath.get(norm.toLowerCase());
  if (lower) return lower;

  // Absolute path inside projectDir
  if (ctx.projectDir) {
    const normRoot = toSlashes(ctx.projectDir).replace(/\/+$/, '');
    if (norm.toLowerCase().startsWith(normRoot.toLowerCase() + '/')) {
      const rel = norm.slice(normRoot.length + 1);
      return (
        ctx.fileIndex.byRelPathExact.get(rel) ??
        ctx.fileIndex.byRelPath.get(rel.toLowerCase()) ??
        joinProjectPath(ctx.projectDir, rel)
      );
    }
  }

  // Extract trailing src/... segment if Gradle logged a different path separator or symlink
  const srcMatch = norm.match(/(?:^|\/)(src\/.+)$/i);
  if (srcMatch) {
    const rel = srcMatch[1];
    const hit =
      ctx.fileIndex.byRelPathExact.get(rel) ??
      ctx.fileIndex.byRelPath.get(rel.toLowerCase());
    if (hit) return hit;
    if (ctx.projectDir) {
      return joinProjectPath(ctx.projectDir, rel);
    }
  }

  // If absolute Windows or Unix path and matches project filename uniquely
  const isAbsolute = /^[a-zA-Z]:\//.test(norm) || norm.startsWith('/');
  if (isAbsolute) {
    return cleaned;
  }

  if (ctx.projectDir && /^(assets|data)\//.test(norm)) {
    const rel = `src/main/resources/${norm}`;
    return (
      ctx.fileIndex.byRelPathExact.get(rel) ??
      ctx.fileIndex.byRelPath.get(rel.toLowerCase()) ??
      joinProjectPath(ctx.projectDir, rel)
    );
  }

  return null;
}

function resolveJavaClassFile(
  fqcn: string,
  fileName: string,
  ctx: LogParseContext,
): string | null {
  // Handle nested classes (Outer$Inner -> Outer)
  const cleanClass = fqcn.split('$')[0].replace(/\.+$/, '');
  const relFromFqcn = `src/main/java/${cleanClass.replace(/\./g, '/')}.java`;

  const exactHit =
    ctx.fileIndex.byRelPathExact.get(relFromFqcn) ??
    ctx.fileIndex.byRelPath.get(relFromFqcn.toLowerCase());
  if (exactHit) return exactHit;

  // Fallback: match by package path + filename inside index
  const candidates = ctx.fileIndex.byFileName.get(fileName) ?? [];
  if (ctx.modPackage) {
    const pkgPath = `src/main/java/${ctx.modPackage.replace(/\./g, '/')}/`;
    const matched = candidates.find((candidate) =>
      toSlashes(candidate).includes(pkgPath),
    );
    if (matched) return matched;
  }
  if (candidates.length === 1) {
    return candidates[0];
  }

  if (ctx.projectDir) {
    return joinProjectPath(ctx.projectDir, relFromFqcn);
  }
  return null;
}

function parseLineColumnSuffix(text: string): { line: number; column?: number } {
  const gsonMatch = text.match(/at line (\d+)(?:\s+column (\d+))?/i);
  if (gsonMatch) {
    return {
      line: Math.max(1, Number.parseInt(gsonMatch[1], 10) || 1),
      column: gsonMatch[2] ? Math.max(1, Number.parseInt(gsonMatch[2], 10)) : undefined,
    };
  }
  const colonMatch = text.match(/:(\d+)(?::(\d+))?(?=\s|$|[,)\]])/);
  if (colonMatch) {
    return {
      line: Math.max(1, Number.parseInt(colonMatch[1], 10) || 1),
      column: colonMatch[2] ? Math.max(1, Number.parseInt(colonMatch[2], 10)) : undefined,
    };
  }
  return { line: 1 };
}

function isErrorLikeLogLine(line: string, stream: GradleLogEvent['stream']): boolean {
  if (stream === 'stderr') return true;
  return /\b(error|exception|failed|failure|couldn't|unable to|missing|malformed|invalid|expected|filenotfound|json|syntax|warn(?:ing)?)\b/i.test(
    line,
  );
}

// 1. javac error: <path>.java:<line>: error: <message> (also supports optional :<col>)
const JAVAC_ERROR_RE =
  /^\s*((?:[a-zA-Z]:[\\/]|\/|\.{0,2}[\\/])?[^:*?"<>|\r\n]+?\.java):(\d+)(?::(\d+))?:\s*(error|warning):\s*(.+?)\s*$/;

// 2. Java/Forge stack trace frame: at [MODULE/]com.pkg.Class.method(File.java:42)
const STACK_TRACE_RE =
  /\bat\s+(?:[^\s/]+\/)*(?:[^\s/]+\/)?([a-zA-Z_][\w.$]*?)\.([a-zA-Z_<>][\w$]*)\(([^():/\\]+\.java):(\d+)\)/;

// 3a. Explicit resource path: assets/<modid>/... or data/<modid>/...
const ASSET_OR_DATA_PATH_RE =
  /\b((?:src[\\/]main[\\/]resources[\\/])?(?:assets|data)[\\/][a-z0-9_.-]+[\\/][^\s'"`:,)\]]+(?:\.(?:json|png|mcmeta|obj|mtl|toml)))/i;

// 3b. ResourceLocation missing/parse errors: <modid>:models/item/foo.json, <modid>:recipes/foo.json, etc.
const RESOURCE_LOCATION_FILE_RE =
  /\b([a-z0-9_.-]+):((?:models|blockstates|textures|lang|recipes|loot_tables|tags|sounds|gui|noircraft)[\\/][^\s'"`:,)\]]+(?:\.(?:json|png|mcmeta|obj|mtl))?)/i;

const DATA_NAMESPACES = new Set(['recipes', 'loot_tables', 'tags']);

export function parseLogLine(
  line: string,
  stream: GradleLogEvent['stream'],
  ctx: LogParseContext,
): ParsedLogLocation | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  // 1) javac compile errors / warnings
  const javacMatch = trimmed.match(JAVAC_ERROR_RE);
  if (javacMatch) {
    const [, rawFile, lineStr, colStr, level, msg] = javacMatch;
    const resolved = resolveProjectFile(rawFile, ctx);
    if (resolved) {
      const lineNum = Math.max(1, Number.parseInt(lineStr, 10) || 1);
      const colNum = colStr ? Math.max(1, Number.parseInt(colStr, 10)) : undefined;
      const displayPath = toRelativeDisplayPath(resolved, ctx.projectDir);
      const category: ProblemCategory = 'java_compile';
      const severity = level.toLowerCase() === 'warning' ? 'warning' : 'error';
      return {
        filePath: resolved,
        displayPath,
        line: lineNum,
        column: colNum,
        category,
        severity,
        message: msg.trim() || trimmed,
        dedupeKey: `${category}:${resolved.toLowerCase()}:${lineNum}:${msg.trim()}`,
      };
    }
  }

  // 2) Forge / Java stack trace lines matching the mod's package
  const stackMatch = trimmed.match(STACK_TRACE_RE);
  if (stackMatch) {
    const [, fqcn, methodName, javaFileName, lineStr] = stackMatch;
    const matchesPackage = ctx.modPackage
      ? fqcn === ctx.modPackage || fqcn.startsWith(`${ctx.modPackage}.`)
      : ctx.fileIndex.byFileName.has(javaFileName);

    if (matchesPackage) {
      const resolved = resolveJavaClassFile(fqcn, javaFileName, ctx);
      if (resolved) {
        const lineNum = Math.max(1, Number.parseInt(lineStr, 10) || 1);
        const displayPath = toRelativeDisplayPath(resolved, ctx.projectDir);
        const category: ProblemCategory = 'crash';
        return {
          filePath: resolved,
          displayPath,
          line: lineNum,
          category,
          severity: 'error',
          message: `${fqcn}.${methodName} (${javaFileName}:${lineNum})`,
          dedupeKey: `${category}:${resolved.toLowerCase()}:${lineNum}`,
        };
      }
    }
  }

  // 3) Malformed JSON / missing asset paths (assets/<modid>/... or data/<modid>/...)
  if (isErrorLikeLogLine(trimmed, stream)) {
    const pathMatch = trimmed.match(ASSET_OR_DATA_PATH_RE);
    if (pathMatch) {
      const rawRel = toSlashes(pathMatch[1]);
      const matchModId = rawRel.match(/(?:assets|data)\/([^/]+)\//i)?.[1] ?? null;
      if (!ctx.modId || !matchModId || matchModId.toLowerCase() === ctx.modId.toLowerCase()) {
        const normalizedRel = rawRel.startsWith('src/')
          ? rawRel
          : `src/main/resources/${rawRel}`;
        const resolved = resolveProjectFile(normalizedRel, ctx);
        if (resolved) {
          const { line: lineNum, column } = parseLineColumnSuffix(trimmed);
          const displayPath = toRelativeDisplayPath(resolved, ctx.projectDir);
          const category: ProblemCategory = 'json_syntax';
          const isWarn = /\bwarn(?:ing)?\b/i.test(trimmed) && !/\b(error|exception|failed)\b/i.test(trimmed);
          return {
            filePath: resolved,
            displayPath,
            line: lineNum,
            column,
            category,
            severity: isWarn ? 'warning' : 'error',
            message: trimmed,
            dedupeKey: `${category}:${resolved.toLowerCase()}:${lineNum}`,
          };
        }
      }
    }

    const locMatch = trimmed.match(RESOURCE_LOCATION_FILE_RE);
    if (locMatch) {
      const [, ns, restRaw] = locMatch;
      const shouldMatchNs = ctx.modId
        ? ns.toLowerCase() === ctx.modId.toLowerCase()
        : ns !== 'minecraft' && ns !== 'forge';
      if (shouldMatchNs) {
        const rest = toSlashes(restRaw);
        const topDir = rest.split('/')[0].toLowerCase();
        const rootBucket = DATA_NAMESPACES.has(topDir) ? 'data' : 'assets';
        const withExt = /\.[a-z0-9]+$/i.test(rest)
          ? rest
          : topDir === 'textures'
            ? `${rest}.png`
            : `${rest}.json`;
        const rel = `src/main/resources/${rootBucket}/${ns}/${withExt}`;
        const resolved = resolveProjectFile(rel, ctx);
        if (resolved) {
          const { line: lineNum, column } = parseLineColumnSuffix(trimmed);
          const displayPath = toRelativeDisplayPath(resolved, ctx.projectDir);
          const category: ProblemCategory = 'json_syntax';
          const isWarn = /\bwarn(?:ing)?\b/i.test(trimmed) && !/\b(error|exception|failed)\b/i.test(trimmed);
          return {
            filePath: resolved,
            displayPath,
            line: lineNum,
            column,
            category,
            severity: isWarn ? 'warning' : 'error',
            message: trimmed,
            dedupeKey: `${category}:${resolved.toLowerCase()}:${lineNum}`,
          };
        }
      }
    }
  }

  return null;
}

export function extractProblemsFromLogs(
  logs: GradleLogEvent[],
  ctx: LogParseContext,
  jdkProblem: ProblemEntry | null,
): ProblemEntry[] {
  const list: ProblemEntry[] = [];
  const seen = new Set<string>();

  if (jdkProblem) {
    list.push(jdkProblem);
  }

  logs.forEach((entry, index) => {
    const trimmed = entry.line.trim();
    if (!trimmed) return;

    const parsed = parseLogLine(trimmed, entry.stream, ctx);
    if (parsed) {
      if (seen.has(parsed.dedupeKey)) return;
      seen.add(parsed.dedupeKey);
      list.push({
        id: `parsed-${parsed.category}-${index}`,
        severity: parsed.severity,
        message: parsed.message,
        source: `${parsed.displayPath}:${parsed.line}`,
        category: parsed.category,
        filePath: parsed.filePath,
        displayPath: parsed.displayPath,
        line: parsed.line,
        column: parsed.column,
      });
      return;
    }

    if (entry.stream === 'stderr') {
      list.push({
        id: `stderr-${index}`,
        severity: 'error',
        message: trimmed,
        source: 'Console',
        category: 'general',
      });
    }
  });

  return list;
}
