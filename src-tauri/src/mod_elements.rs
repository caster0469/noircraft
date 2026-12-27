use crate::model_assets::{
    apply_block_model_asset, apply_item_model_asset, item_hold_pose_class_name,
    normalize_block_model_format, normalize_hold_pose, normalize_item_model_format,
    read_item_hold_pose, read_model_meta, remove_item_hold_pose_class, sync_item_hold_pose_class,
    BlockFaceTextures, BlockModelAssetParams, ItemModelAssetParams, ModelDisplayTransforms,
    FACE_DIRS,
};
use crate::screen_codegen::remove_unused_import;
use flate2::write::ZlibEncoder;
use flate2::Compression;
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::collections::{BTreeMap, HashMap, HashSet};
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

const MARKER_BLOCKS_START: &str = "// <noircraft:blocks-start>";
const MARKER_BLOCKS_END: &str = "// <noircraft:blocks-end>";
const MARKER_ITEMS_START: &str = "// <noircraft:items-start>";
const MARKER_ITEMS_END: &str = "// <noircraft:items-end>";
const MARKER_CREATIVE_START: &str = "// <noircraft:creative-start>";
const MARKER_CREATIVE_END: &str = "// <noircraft:creative-end>";

const CREATIVE_TAB_ORDER: &[&str] = &[
    "BUILDING_BLOCKS",
    "COLORED_BLOCKS",
    "NATURAL_BLOCKS",
    "FUNCTIONAL_BLOCKS",
    "REDSTONE_BLOCKS",
    "TOOLS_AND_UTILITIES",
    "COMBAT",
    "FOOD_AND_DRINKS",
    "INGREDIENTS",
    "SPAWN_EGGS",
];

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum ModElementKind {
    Item,
    Block,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FoodSpec {
    pub nutrition: i32,
    pub saturation: f32,
    #[serde(default)]
    pub always_eat: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolSpec {
    pub tool_type: String,
    pub tier: String,
    pub attack_damage: f32,
    pub attack_speed: f32,
    #[serde(default)]
    pub durability: Option<u32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ItemSpec {
    pub id: String,
    pub name_ja: String,
    pub name_en: String,
    #[serde(default = "default_stack_size")]
    pub max_stack_size: u32,
    #[serde(default = "default_item_tab")]
    pub creative_tab: String,
    #[serde(default)]
    pub food: Option<FoodSpec>,
    #[serde(default)]
    pub tool: Option<ToolSpec>,
    #[serde(default)]
    pub texture_source_path: Option<String>,
    #[serde(default)]
    pub texture_base64: Option<String>,
    #[serde(default)]
    pub hold_pose: Option<String>,
    #[serde(default)]
    pub model_format: Option<String>,
    #[serde(default)]
    pub model_source_path: Option<String>,
    #[serde(default)]
    pub obj_source_path: Option<String>,
    #[serde(default)]
    pub mtl_source_path: Option<String>,
    #[serde(default)]
    pub extra_texture_paths: Vec<String>,
    #[serde(default)]
    pub display: Option<ModelDisplayTransforms>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BlockSpec {
    pub id: String,
    pub name_ja: String,
    pub name_en: String,
    #[serde(default = "default_block_strength")]
    pub strength: f32,
    #[serde(default)]
    pub resistance: Option<f32>,
    #[serde(default)]
    pub requires_tool: bool,
    #[serde(default = "default_block_tab")]
    pub creative_tab: String,
    #[serde(default)]
    pub texture_source_path: Option<String>,
    #[serde(default)]
    pub texture_base64: Option<String>,
    #[serde(default)]
    pub model_format: Option<String>,
    #[serde(default)]
    pub face_textures: Option<BlockFaceTextures>,
    #[serde(default)]
    pub model_source_path: Option<String>,
    #[serde(default)]
    pub obj_source_path: Option<String>,
    #[serde(default)]
    pub mtl_source_path: Option<String>,
    #[serde(default)]
    pub extra_texture_paths: Vec<String>,
    #[serde(default)]
    pub display: Option<ModelDisplayTransforms>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModElementEntry {
    pub kind: ModElementKind,
    pub id: String,
    pub name_ja: String,
    pub name_en: String,
    pub creative_tab: String,
    pub managed: bool,
    pub code_file_path: String,
    pub model_path: String,
    pub texture_path: String,
    pub texture_data_url: Option<String>,
    pub max_stack_size: Option<u32>,
    pub food: Option<FoodSpec>,
    pub tool: Option<ToolSpec>,
    pub strength: Option<f32>,
    pub resistance: Option<f32>,
    pub requires_tool: Option<bool>,
    pub model_format: String,
    pub hold_pose: Option<String>,
    pub display: Option<ModelDisplayTransforms>,
    pub obj_model_path: Option<String>,
    pub mtl_model_path: Option<String>,
    pub face_texture_urls: Option<HashMap<String, String>>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModElementsResult {
    pub mod_id: String,
    pub main_file: String,
    pub items: Vec<ModElementEntry>,
    pub blocks: Vec<ModElementEntry>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertElementResult {
    pub id: String,
    pub kind: ModElementKind,
    pub main_file: String,
    pub written_files: Vec<String>,
}

fn default_stack_size() -> u32 {
    64
}

fn default_item_tab() -> String {
    "INGREDIENTS".to_string()
}

fn default_block_strength() -> f32 {
    1.5
}

fn default_block_tab() -> String {
    "BUILDING_BLOCKS".to_string()
}

pub(crate) struct ProjectContext {
    pub(crate) root: PathBuf,
    pub(crate) mod_id: String,
    pub(crate) main_file: PathBuf,
}

pub(crate) fn validate_element_id(id: &str) -> Result<String, String> {
    let trimmed = id.trim();
    let bytes = trimmed.as_bytes();
    if bytes.is_empty() || bytes.len() > 64 {
        return Err("Registry ID must be between 1 and 64 characters".to_string());
    }
    if !bytes[0].is_ascii_lowercase() {
        return Err("Registry ID must start with a lowercase ASCII letter (a-z)".to_string());
    }
    if !bytes
        .iter()
        .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || *b == b'_')
    {
        return Err(
            "Registry ID may only contain lowercase letters (a-z), digits (0-9), and '_'".to_string(),
        );
    }
    Ok(trimmed.to_string())
}

fn normalize_creative_tab(tab: &str) -> Result<String, String> {
    let upper = tab.trim().to_ascii_uppercase();
    if upper.is_empty() || upper == "NONE" {
        return Ok("NONE".to_string());
    }
    if CREATIVE_TAB_ORDER.contains(&upper.as_str()) {
        Ok(upper)
    } else {
        Err(format!("Unsupported creative tab: {}", tab))
    }
}

fn validate_tool_spec(tool: &ToolSpec) -> Result<ToolSpec, String> {
    let tool_type = tool.tool_type.trim().to_ascii_lowercase();
    if !matches!(
        tool_type.as_str(),
        "sword" | "pickaxe" | "axe" | "shovel" | "hoe"
    ) {
        return Err(format!("Unsupported tool type: {}", tool.tool_type));
    }
    let tier = tool.tier.trim().to_ascii_lowercase();
    if !matches!(
        tier.as_str(),
        "wood" | "stone" | "iron" | "diamond" | "gold" | "netherite"
    ) {
        return Err(format!("Unsupported tool tier: {}", tool.tier));
    }
    let durability = tool.durability.filter(|d| *d > 0);
    Ok(ToolSpec {
        tool_type,
        tier,
        attack_damage: tool.attack_damage,
        attack_speed: tool.attack_speed,
        durability,
    })
}

pub(crate) fn to_const_name(id: &str) -> String {
    id.to_ascii_uppercase()
}

fn format_float(value: f32) -> String {
    if !value.is_finite() {
        return "0.0f".to_string();
    }
    let rounded = (value * 1000.0).round() / 1000.0;
    let s = format!("{}", rounded);
    if s.contains('.') {
        format!("{}f", s)
    } else {
        format!("{}.0f", s)
    }
}

fn collect_java_files(dir: &Path, out: &mut Vec<PathBuf>) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            collect_java_files(&path, out);
        } else if path.extension().and_then(|e| e.to_str()) == Some("java") {
            out.push(path);
        }
    }
}

fn extract_quoted_after(text: &str, needle: &str) -> Option<String> {
    let start = text.find(needle)? + needle.len();
    let rest = &text[start..];
    let q1 = rest.find('"')?;
    let after = &rest[q1 + 1..];
    let q2 = after.find('"')?;
    Some(after[..q2].to_string())
}

pub(crate) fn resolve_project_context(project_dir: &str) -> Result<ProjectContext, String> {
    let root = PathBuf::from(project_dir.trim());
    if !root.is_dir() {
        return Err(format!("Project directory does not exist: {}", project_dir));
    }

    let mut java_files = Vec::new();
    let java_root = root.join("src/main/java");
    if java_root.is_dir() {
        collect_java_files(&java_root, &mut java_files);
    }
    java_files.sort();

    let mut mod_id: Option<String> = None;
    let gradle_props = root.join("gradle.properties");
    if gradle_props.is_file() {
        if let Ok(raw) = fs::read_to_string(&gradle_props) {
            for line in raw.lines() {
                let trimmed = line.trim();
                if let Some(rest) = trimmed.strip_prefix("mod_id=") {
                    let candidate = rest.trim();
                    if !candidate.is_empty() && !candidate.contains("{{") {
                        mod_id = Some(candidate.to_string());
                        break;
                    }
                }
            }
        }
    }

    let mut main_file: Option<PathBuf> = None;
    let mut fallback_mod_file: Option<PathBuf> = None;
    for path in &java_files {
        let Ok(content) = fs::read_to_string(path) else {
            continue;
        };
        if content.contains("@Mod(") {
            if fallback_mod_file.is_none() {
                fallback_mod_file = Some(path.clone());
            }
            if content.contains("DeferredRegister") || content.contains("MODID") {
                main_file = Some(path.clone());
                if mod_id.is_none() {
                    if let Some(found) = extract_quoted_after(&content, "MODID =") {
                        mod_id = Some(found);
                    } else if let Some(found) = extract_quoted_after(&content, "MODID=") {
                        mod_id = Some(found);
                    } else if let Some(found) = extract_quoted_after(&content, "@Mod(") {
                        mod_id = Some(found);
                    }
                }
                break;
            }
        }
    }

    let main_file = main_file
        .or(fallback_mod_file)
        .ok_or_else(|| "Could not locate @Mod main Java class under src/main/java".to_string())?;

    if mod_id.is_none() {
        if let Ok(content) = fs::read_to_string(&main_file) {
            mod_id = extract_quoted_after(&content, "MODID =")
                .or_else(|| extract_quoted_after(&content, "MODID="))
                .or_else(|| extract_quoted_after(&content, "@Mod("));
        }
    }

    if mod_id.is_none() {
        let assets_dir = root.join("src/main/resources/assets");
        if let Ok(entries) = fs::read_dir(assets_dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.is_dir() {
                    if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                        if name != "minecraft" && !name.is_empty() {
                            mod_id = Some(name.to_string());
                            break;
                        }
                    }
                }
            }
        }
    }

    let mod_id =
        mod_id.ok_or_else(|| "Could not determine mod_id from gradle.properties or Java source".to_string())?;

    Ok(ProjectContext {
        root,
        mod_id,
        main_file,
    })
}

pub(crate) fn assets_root(ctx: &ProjectContext) -> PathBuf {
    ctx.root.join("src/main/resources/assets").join(&ctx.mod_id)
}

fn read_lang_map(path: &Path) -> BTreeMap<String, String> {
    let mut map = BTreeMap::new();
    let Ok(raw) = fs::read_to_string(path) else {
        return map;
    };
    let Ok(Value::Object(obj)) = serde_json::from_str::<Value>(&raw) else {
        return map;
    };
    for (k, v) in obj {
        if let Value::String(s) = v {
            map.insert(k, s);
        }
    }
    map
}

fn write_lang_map(path: &Path, map: &BTreeMap<String, String>) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create lang dir {:?}: {}", parent, e))?;
    }
    let mut obj = Map::new();
    for (k, v) in map {
        obj.insert(k.clone(), Value::String(v.clone()));
    }
    let mut json = serde_json::to_string_pretty(&Value::Object(obj))
        .map_err(|e| format!("Failed to serialize lang JSON: {}", e))?;
    json.push('\n');
    fs::write(path, json).map_err(|e| format!("Failed to write lang file {:?}: {}", path, e))
}

pub(crate) fn merge_lang_key(path: &Path, key: &str, value: &str) -> Result<(), String> {
    let mut map = read_lang_map(path);
    map.insert(key.to_string(), value.to_string());
    write_lang_map(path, &map)
}

pub(crate) fn remove_lang_key(path: &Path, key: &str) -> Result<(), String> {
    if !path.is_file() {
        return Ok(());
    }
    let mut map = read_lang_map(path);
    if map.remove(key).is_some() {
        write_lang_map(path, &map)?;
    }
    Ok(())
}

pub(crate) fn write_json_pretty(path: &Path, value: &Value) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create directory {:?}: {}", parent, e))?;
    }
    let mut json = serde_json::to_string_pretty(value)
        .map_err(|e| format!("Failed to serialize JSON: {}", e))?;
    json.push('\n');
    fs::write(path, json).map_err(|e| format!("Failed to write {:?}: {}", path, e))
}

pub(crate) fn detect_line_ending(src: &str) -> &'static str {
    if src.contains("\r\n") {
        "\r\n"
    } else {
        "\n"
    }
}

pub(crate) fn normalize_lf(src: &str) -> String {
    src.replace("\r\n", "\n")
}

pub(crate) fn ensure_imports(src: &mut String, required: &[&str]) {
    let mut missing = Vec::new();
    for imp in required {
        let line = format!("import {};", imp);
        if !src.lines().any(|l| l.trim() == line) {
            missing.push(line);
        }
    }
    if missing.is_empty() {
        return;
    }

    let lines: Vec<&str> = src.split('\n').collect();
    let mut insert_idx = 0usize;
    let mut found_import = false;
    for (i, line) in lines.iter().enumerate() {
        let trimmed = line.trim();
        if trimmed.starts_with("import ") {
            insert_idx = i + 1;
            found_import = true;
        } else if !found_import && trimmed.starts_with("package ") {
            insert_idx = i + 1;
        }
    }

    let mut out: Vec<String> = lines.iter().map(|s| (*s).to_string()).collect();
    if !found_import && insert_idx > 0 {
        out.insert(insert_idx, String::new());
        insert_idx += 1;
    }
    for (offset, imp) in missing.into_iter().enumerate() {
        out.insert(insert_idx + offset, imp);
    }
    *src = out.join("\n");
}

pub(crate) fn find_marker_span(src: &str, start_marker: &str, end_marker: &str) -> Option<(usize, usize)> {
    let start_pos = src.find(start_marker)?;
    let line_end = src[start_pos..]
        .find('\n')
        .map(|off| start_pos + off + 1)
        .unwrap_or(src.len());
    let end_pos = src[line_end..].find(end_marker).map(|off| line_end + off)?;
    let end_line_start = src[..end_pos].rfind('\n').map(|p| p + 1).unwrap_or(0);
    Some((line_end, end_line_start))
}

pub(crate) fn find_class_open_brace(src: &str) -> Option<usize> {
    let class_idx = src.find("public class ").or_else(|| src.find("class "))?;
    src[class_idx..].find('{').map(|off| class_idx + off)
}

pub(crate) fn find_matching_brace(src: &str, open_idx: usize) -> Option<usize> {
    let bytes = src.as_bytes();
    let mut depth = 0usize;
    let mut in_string = false;
    let mut in_line_comment = false;
    let mut in_block_comment = false;
    let mut i = open_idx;
    while i < bytes.len() {
        let b = bytes[i];
        let next = bytes.get(i + 1).copied().unwrap_or(0);
        if in_line_comment {
            if b == b'\n' {
                in_line_comment = false;
            }
            i += 1;
            continue;
        }
        if in_block_comment {
            if b == b'*' && next == b'/' {
                in_block_comment = false;
                i += 2;
                continue;
            }
            i += 1;
            continue;
        }
        if in_string {
            if b == b'\\' {
                i += 2;
                continue;
            }
            if b == b'"' {
                in_string = false;
            }
            i += 1;
            continue;
        }
        if b == b'/' && next == b'/' {
            in_line_comment = true;
            i += 2;
            continue;
        }
        if b == b'/' && next == b'*' {
            in_block_comment = true;
            i += 2;
            continue;
        }
        if b == b'"' {
            in_string = true;
            i += 1;
            continue;
        }
        if b == b'{' {
            depth += 1;
        } else if b == b'}' {
            depth = depth.saturating_sub(1);
            if depth == 0 {
                return Some(i);
            }
        }
        i += 1;
    }
    None
}

pub(crate) fn insert_before_class_close(src: &mut String, snippet: &str) -> Result<(), String> {
    let open = find_class_open_brace(src)
        .ok_or_else(|| "Could not find main mod class body".to_string())?;
    let close = find_matching_brace(src, open)
        .ok_or_else(|| "Could not find closing brace of main mod class".to_string())?;
    let prefix = &src[..close];
    let suffix = &src[close..];
    let needs_nl = !prefix.ends_with("\n\n") && !prefix.ends_with("{\n");
    let mut next = String::with_capacity(src.len() + snippet.len() + 4);
    next.push_str(prefix);
    if needs_nl && !prefix.ends_with('\n') {
        next.push('\n');
    }
    if needs_nl {
        next.push('\n');
    }
    next.push_str(snippet);
    if !snippet.ends_with('\n') {
        next.push('\n');
    }
    next.push_str(suffix);
    *src = next;
    Ok(())
}

fn find_field_insert_pos(src: &str) -> Option<usize> {
    let class_open = find_class_open_brace(src)?;
    if let Some(modid_off) = src[class_open..].find("public static final String MODID") {
        let abs = class_open + modid_off;
        if let Some(semi) = src[abs..].find(';') {
            let after_semi = abs + semi + 1;
            return Some(
                src[after_semi..]
                    .find('\n')
                    .map(|p| after_semi + p + 1)
                    .unwrap_or(after_semi),
            );
        }
    }
    Some(
        src[class_open..]
            .find('\n')
            .map(|p| class_open + p + 1)
            .unwrap_or(class_open + 1),
    )
}

pub(crate) fn ensure_register_in_constructor(src: &mut String, register_line: &str) {
    if src.contains(register_line) {
        return;
    }
    if let Some(idx) = src.find("IEventBus modEventBus") {
        if let Some(semi) = src[idx..].find(';') {
            let after_semi = idx + semi + 1;
            let insert_at = src[after_semi..]
                .find('\n')
                .map(|p| after_semi + p + 1)
                .unwrap_or(after_semi);
            src.insert_str(insert_at, &format!("        {}\n", register_line));
        }
    }
}

fn ensure_main_class_scaffolding(
    src: &mut String,
    need_blocks_marker: bool,
    need_items_marker: bool,
    need_creative_marker: bool,
) -> Result<(), String> {
    let mut base_imports = vec![
        "net.minecraftforge.registries.DeferredRegister",
        "net.minecraftforge.registries.ForgeRegistries",
        "net.minecraftforge.registries.RegistryObject",
        "net.minecraft.world.item.Item",
        "net.minecraft.world.item.CreativeModeTabs",
        "net.minecraftforge.event.BuildCreativeModeTabContentsEvent",
    ];
    if need_blocks_marker {
        base_imports.push("net.minecraft.world.item.BlockItem");
        base_imports.push("net.minecraft.world.level.block.Block");
        base_imports.push("net.minecraft.world.level.block.state.BlockBehaviour");
    }
    ensure_imports(src, &base_imports);

    if need_blocks_marker && !src.contains("DeferredRegister<Block> BLOCKS") {
        if let Some(pos) = find_field_insert_pos(src) {
            src.insert_str(
                pos,
                "\n    public static final DeferredRegister<Block> BLOCKS =\n            DeferredRegister.create(ForgeRegistries.BLOCKS, MODID);\n",
            );
        }
    }
    if (need_items_marker || need_blocks_marker) && !src.contains("DeferredRegister<Item> ITEMS") {
        if let Some(pos) = find_field_insert_pos(src) {
            src.insert_str(
                pos,
                "\n    public static final DeferredRegister<Item> ITEMS =\n            DeferredRegister.create(ForgeRegistries.ITEMS, MODID);\n",
            );
        }
    }

    if need_blocks_marker {
        ensure_register_in_constructor(src, "BLOCKS.register(modEventBus);");
    }
    if need_items_marker || need_blocks_marker {
        ensure_register_in_constructor(src, "ITEMS.register(modEventBus);");
    }

    if need_blocks_marker && find_marker_span(src, MARKER_BLOCKS_START, MARKER_BLOCKS_END).is_none()
    {
        if let Some(pos) = find_after_statement(src, "DeferredRegister<Block> BLOCKS") {
            src.insert_str(
                pos,
                &format!("\n    {}\n    {}\n", MARKER_BLOCKS_START, MARKER_BLOCKS_END),
            );
        } else {
            insert_before_class_close(
                src,
                &format!("    {}\n    {}\n", MARKER_BLOCKS_START, MARKER_BLOCKS_END),
            )?;
        }
    }

    if need_items_marker && find_marker_span(src, MARKER_ITEMS_START, MARKER_ITEMS_END).is_none() {
        if let Some(pos) = find_after_statement(src, "DeferredRegister<Item> ITEMS") {
            src.insert_str(
                pos,
                &format!("\n    {}\n    {}\n", MARKER_ITEMS_START, MARKER_ITEMS_END),
            );
        } else {
            insert_before_class_close(
                src,
                &format!("    {}\n    {}\n", MARKER_ITEMS_START, MARKER_ITEMS_END),
            )?;
        }
    }

    if need_creative_marker
        && find_marker_span(src, MARKER_CREATIVE_START, MARKER_CREATIVE_END).is_none()
    {
        if let Some(idx) = src.find("void addCreative(") {
            if let Some(open_off) = src[idx..].find('{') {
                let open = idx + open_off;
                if let Some(close) = find_matching_brace(src, open) {
                    let body = src[open + 1..close].trim_matches('\n').to_string();
                    let replacement = if body.trim().is_empty() {
                        format!(
                            "\n        {}\n        {}\n    ",
                            MARKER_CREATIVE_START, MARKER_CREATIVE_END
                        )
                    } else {
                        format!(
                            "\n        {}\n{}\n        {}\n    ",
                            MARKER_CREATIVE_START, body, MARKER_CREATIVE_END
                        )
                    };
                    src.replace_range(open + 1..close, &replacement);
                }
            }
        } else {
            ensure_register_in_constructor(src, "modEventBus.addListener(this::addCreative);");
            let method = format!(
                "    private void addCreative(BuildCreativeModeTabContentsEvent event) {{\n        {}\n        {}\n    }}\n",
                MARKER_CREATIVE_START, MARKER_CREATIVE_END
            );
            insert_before_class_close(src, &method)?;
        }
    }

    Ok(())
}

pub(crate) fn find_after_statement(src: &str, needle: &str) -> Option<usize> {
    let idx = src.find(needle)?;
    let semi = src[idx..].find(';')?;
    let after = idx + semi + 1;
    Some(
        src[after..]
            .find('\n')
            .map(|p| after + p + 1)
            .unwrap_or(after),
    )
}

/// Splits a marker body into top-level Java statements while keeping comments/blank lines
/// attached to the following statement so user hand-written code is never clobbered.
fn split_java_statements(body: &str) -> Vec<String> {
    let mut statements = Vec::new();
    let mut current = String::new();
    let bytes = body.as_bytes();
    let mut i = 0usize;
    let mut paren = 0i32;
    let mut brace = 0i32;
    let mut in_string = false;
    let mut in_line_comment = false;
    let mut in_block_comment = false;

    while i < bytes.len() {
        let ch = body[i..].chars().next().unwrap();
        let ch_len = ch.len_utf8();
        let next = bytes.get(i + 1).copied().unwrap_or(0);

        current.push(ch);

        if in_line_comment {
            if ch == '\n' {
                in_line_comment = false;
            }
            i += ch_len;
            continue;
        }
        if in_block_comment {
            if ch == '*' && next == b'/' {
                current.push('/');
                in_block_comment = false;
                i += 2;
                continue;
            }
            i += ch_len;
            continue;
        }
        if in_string {
            if ch == '\\' {
                if let Some(esc) = body[i + ch_len..].chars().next() {
                    current.push(esc);
                    i += ch_len + esc.len_utf8();
                    continue;
                }
            } else if ch == '"' {
                in_string = false;
            }
            i += ch_len;
            continue;
        }

        if ch == '/' && next == b'/' {
            current.push('/');
            in_line_comment = true;
            i += 2;
            continue;
        }
        if ch == '/' && next == b'*' {
            current.push('*');
            in_block_comment = true;
            i += 2;
            continue;
        }
        if ch == '"' {
            in_string = true;
        } else if ch == '(' {
            paren += 1;
        } else if ch == ')' {
            paren -= 1;
        } else if ch == '{' {
            brace += 1;
        } else if ch == '}' {
            brace -= 1;
        } else if ch == ';' && paren <= 0 && brace <= 0 {
            if i + 1 < bytes.len() && bytes[i + 1] == b'\n' {
                current.push('\n');
                i += 1;
            }
            statements.push(std::mem::take(&mut current));
        }

        i += ch_len;
    }

    if !current.trim().is_empty() {
        statements.push(current);
    }
    statements
}

fn statement_matches_element(stmt: &str, register_prefix: &str, id: &str, const_name: &str) -> bool {
    let id_pat = format!("\"{}\"", id);
    if stmt.contains(register_prefix) && stmt.contains(&id_pat) {
        return true;
    }
    let decl_pat = format!("> {} =", const_name);
    let decl_pat_tight = format!("> {}=", const_name);
    stmt.contains(&decl_pat) || stmt.contains(&decl_pat_tight)
}

pub(crate) fn upsert_marker_statements(
    src: &mut String,
    start_marker: &str,
    end_marker: &str,
    match_fn: impl Fn(&str) -> bool,
    new_statements: Vec<String>,
) -> Result<(), String> {
    let (body_start, body_end) = find_marker_span(src, start_marker, end_marker)
        .ok_or_else(|| format!("Marker block {} .. {} not found", start_marker, end_marker))?;
    let body = &src[body_start..body_end];
    let existing = split_java_statements(body);

    let mut result_stmts: Vec<String> = Vec::new();
    let mut inserted = false;
    for stmt in existing {
        if match_fn(&stmt) {
            if !inserted {
                for s in &new_statements {
                    result_stmts.push(s.clone());
                }
                inserted = true;
            }
        } else {
            result_stmts.push(stmt);
        }
    }
    if !inserted {
        for s in new_statements {
            result_stmts.push(s);
        }
    }

    let mut new_body = String::new();
    for stmt in result_stmts {
        new_body.push_str(&stmt);
        if !stmt.ends_with('\n') {
            new_body.push('\n');
        }
    }
    src.replace_range(body_start..body_end, &new_body);
    Ok(())
}

pub(crate) fn remove_marker_statements(
    src: &mut String,
    start_marker: &str,
    end_marker: &str,
    match_fn: impl Fn(&str) -> bool,
) -> Result<(), String> {
    let Some((body_start, body_end)) = find_marker_span(src, start_marker, end_marker) else {
        return Ok(());
    };
    let body = &src[body_start..body_end];
    let existing = split_java_statements(body);
    let mut new_body = String::new();
    for stmt in existing {
        if !match_fn(&stmt) {
            new_body.push_str(&stmt);
            if !stmt.ends_with('\n') {
                new_body.push('\n');
            }
        }
    }
    src.replace_range(body_start..body_end, &new_body);
    Ok(())
}

fn parse_creative_map(src: &str) -> HashMap<String, String> {
    let mut map = HashMap::new();
    let scan_regions: Vec<&str> =
        if let Some((s, e)) = find_marker_span(src, MARKER_CREATIVE_START, MARKER_CREATIVE_END) {
            vec![&src[s..e], src]
        } else {
            vec![src]
        };

    for region in scan_regions {
        let mut cursor = 0usize;
        while let Some(tab_rel) = region[cursor..].find("CreativeModeTabs.") {
            let tab_start = cursor + tab_rel + "CreativeModeTabs.".len();
            let tab_end = region[tab_start..]
                .find(|c: char| !c.is_ascii_alphanumeric() && c != '_')
                .map(|off| tab_start + off)
                .unwrap_or(region.len());
            let tab = region[tab_start..tab_end].to_string();
            let Some(brace_rel) = region[tab_end..].find('{') else {
                break;
            };
            let open = tab_end + brace_rel;
            let Some(close) = find_matching_brace(region, open) else {
                break;
            };
            let block_body = &region[open + 1..close];
            let mut acc_cursor = 0usize;
            while let Some(acc_rel) = block_body[acc_cursor..].find("event.accept(") {
                let arg_start = acc_cursor + acc_rel + "event.accept(".len();
                let Some(arg_end_rel) = block_body[arg_start..].find(')') else {
                    break;
                };
                let arg = block_body[arg_start..arg_start + arg_end_rel].trim();
                let clean = arg.strip_suffix(".get()").unwrap_or(arg).trim();
                map.entry(clean.to_string()).or_insert_with(|| tab.clone());
                acc_cursor = arg_start + arg_end_rel + 1;
            }
            cursor = close + 1;
        }
    }
    map
}

fn parse_creative_marker_ordered(body: &str) -> BTreeMap<String, Vec<String>> {
    let mut tabs: BTreeMap<String, Vec<String>> = BTreeMap::new();
    let mut cursor = 0usize;
    while let Some(tab_rel) = body[cursor..].find("CreativeModeTabs.") {
        let tab_start = cursor + tab_rel + "CreativeModeTabs.".len();
        let tab_end = body[tab_start..]
            .find(|c: char| !c.is_ascii_alphanumeric() && c != '_')
            .map(|off| tab_start + off)
            .unwrap_or(body.len());
        let tab = body[tab_start..tab_end].to_string();
        let Some(brace_rel) = body[tab_end..].find('{') else {
            break;
        };
        let open = tab_end + brace_rel;
        let Some(close) = find_matching_brace(body, open) else {
            break;
        };
        let inner = &body[open + 1..close];
        let mut acc_cursor = 0usize;
        while let Some(acc_rel) = inner[acc_cursor..].find("event.accept(") {
            let arg_start = acc_cursor + acc_rel + "event.accept(".len();
            let Some(arg_end_rel) = inner[arg_start..].find(')') else {
                break;
            };
            let arg = inner[arg_start..arg_start + arg_end_rel].trim().to_string();
            let list = tabs.entry(tab.clone()).or_default();
            if !list.contains(&arg) {
                list.push(arg);
            }
            acc_cursor = arg_start + arg_end_rel + 1;
        }
        cursor = close + 1;
    }
    tabs
}

pub(crate) fn update_creative_tab_marker(
    src: &mut String,
    const_name: &str,
    remove_aliases: &[String],
    target_tab: Option<&str>,
) -> Result<(), String> {
    let Some((body_start, body_end)) =
        find_marker_span(src, MARKER_CREATIVE_START, MARKER_CREATIVE_END)
    else {
        return Ok(());
    };
    let mut tabs = parse_creative_marker_ordered(&src[body_start..body_end]);
    for list in tabs.values_mut() {
        list.retain(|entry| {
            let bare = entry.strip_suffix(".get()").unwrap_or(entry).trim();
            bare != const_name && !remove_aliases.iter().any(|a| a == bare)
        });
    }
    tabs.retain(|_, list| !list.is_empty());

    if let Some(tab) = target_tab {
        if tab != "NONE" && !tab.is_empty() {
            let list = tabs.entry(tab.to_string()).or_default();
            if !list.iter().any(|e| e == const_name) {
                list.push(const_name.to_string());
            }
        }
    }

    let mut ordered_tabs: Vec<String> = Vec::new();
    for known in CREATIVE_TAB_ORDER {
        if tabs.contains_key(*known) {
            ordered_tabs.push((*known).to_string());
        }
    }
    for key in tabs.keys() {
        if !ordered_tabs.contains(key) {
            ordered_tabs.push(key.clone());
        }
    }

    let mut new_body = String::new();
    for tab in ordered_tabs {
        if let Some(entries) = tabs.get(&tab) {
            if entries.is_empty() {
                continue;
            }
            new_body.push_str(&format!(
                "        if (event.getTabKey() == CreativeModeTabs.{}) {{\n",
                tab
            ));
            for entry in entries {
                new_body.push_str(&format!("            event.accept({});\n", entry));
            }
            new_body.push_str("        }\n");
        }
    }
    src.replace_range(body_start..body_end, &new_body);
    Ok(())
}

fn parse_call_arg(stmt: &str, needle: &str) -> Option<String> {
    let start = stmt.find(needle)? + needle.len();
    let rest = &stmt[start..];
    let mut depth = 1i32;
    for (idx, ch) in rest.char_indices() {
        if ch == '(' {
            depth += 1;
        } else if ch == ')' {
            depth -= 1;
            if depth == 0 {
                return Some(rest[..idx].trim().to_string());
            }
        }
    }
    None
}

fn parse_float_literal(raw: &str) -> Option<f32> {
    let cleaned = raw
        .trim()
        .trim_end_matches(|c| c == 'f' || c == 'F' || c == 'd' || c == 'D');
    cleaned.parse::<f32>().ok()
}

fn parse_int_literal(raw: &str) -> Option<i32> {
    raw.trim().parse::<i32>().ok()
}

fn extract_registry_const(stmt: &str) -> Option<String> {
    let marker = "RegistryObject<";
    let start = stmt.find(marker)? + marker.len();
    let gt = stmt[start..].find('>')? + start;
    let rest = stmt[gt + 1..].trim_start();
    let eq = rest.find('=')?;
    let name = rest[..eq].trim();
    if name.is_empty() {
        None
    } else {
        Some(name.to_string())
    }
}

fn parse_item_statement(stmt: &str) -> Option<(String, String, u32, Option<FoodSpec>, Option<ToolSpec>, bool)> {
    if !stmt.contains("ITEMS.register(") || stmt.contains("new BlockItem(") {
        return None;
    }
    let id = extract_quoted_after(stmt, "ITEMS.register(")?;
    let const_name = extract_registry_const(stmt).unwrap_or_else(|| to_const_name(&id));
    let expected_custom = format!("new {}(", item_hold_pose_class_name(&id));
    let uses_custom_class = stmt.contains(&expected_custom);

    let tool = {
        let tool_mapping = [
            ("new SwordItem(", "sword"),
            ("new PickaxeItem(", "pickaxe"),
            ("new AxeItem(", "axe"),
            ("new ShovelItem(", "shovel"),
            ("new HoeItem(", "hoe"),
        ];
        let mut parsed_tool = None;
        for (ctor, tool_type) in tool_mapping {
            if let Some(args_str) = parse_call_arg(stmt, ctor) {
                let parts: Vec<&str> = args_str.split(',').collect();
                if parts.len() >= 3 {
                    let tier = parts[0]
                        .trim()
                        .strip_prefix("Tiers.")
                        .unwrap_or("IRON")
                        .to_ascii_lowercase();
                    let attack_damage = parse_float_literal(parts[1]).unwrap_or(0.0);
                    let attack_speed = parse_float_literal(parts[2]).unwrap_or(-2.8);
                    let durability = parse_call_arg(stmt, ".durability(")
                        .and_then(|s| parse_int_literal(&s))
                        .and_then(|v| if v > 0 { Some(v as u32) } else { None });
                    parsed_tool = Some(ToolSpec {
                        tool_type: tool_type.to_string(),
                        tier,
                        attack_damage,
                        attack_speed,
                        durability,
                    });
                }
                break;
            }
        }
        parsed_tool
    };

    let food = if stmt.contains("FoodProperties.Builder()") {
        let nutrition = parse_call_arg(stmt, ".nutrition(")
            .and_then(|s| parse_int_literal(&s))
            .unwrap_or(4);
        let saturation = parse_call_arg(stmt, ".saturationMod(")
            .and_then(|s| parse_float_literal(&s))
            .unwrap_or(0.3);
        let always_eat = stmt.contains(".alwaysEat()");
        Some(FoodSpec {
            nutrition,
            saturation,
            always_eat,
        })
    } else {
        None
    };

    let max_stack_size = if tool.is_some() {
        1
    } else {
        parse_call_arg(stmt, ".stacksTo(")
            .and_then(|s| parse_int_literal(&s))
            .map(|v| v.clamp(1, 64) as u32)
            .unwrap_or(64)
    };

    Some((id, const_name, max_stack_size, food, tool, uses_custom_class))
}

fn parse_block_statement(stmt: &str) -> Option<(String, String, f32, Option<f32>, bool)> {
    if !stmt.contains("BLOCKS.register(") {
        return None;
    }
    let id = extract_quoted_after(stmt, "BLOCKS.register(")?;
    let const_name = extract_registry_const(stmt).unwrap_or_else(|| to_const_name(&id));

    let (strength, resistance) = if let Some(args_str) = parse_call_arg(stmt, ".strength(") {
        let parts: Vec<&str> = args_str.split(',').collect();
        let s = parse_float_literal(parts[0]).unwrap_or(1.5);
        let r = parts.get(1).and_then(|p| parse_float_literal(p));
        (s, r)
    } else {
        (1.5, None)
    };
    let requires_tool = stmt.contains(".requiresCorrectToolForDrops()");

    Some((id, const_name, strength, resistance, requires_tool))
}

fn generate_item_statement(
    spec: &ItemSpec,
    id: &str,
    custom_class: Option<&str>,
) -> Result<String, String> {
    let const_name = to_const_name(id);
    let mut props = String::from("new Item.Properties()");
    if let Some(tool) = &spec.tool {
        let tool = validate_tool_spec(tool)?;
        if let Some(dur) = tool.durability {
            props.push_str(&format!(".durability({})", dur));
        } else {
            props.push_str(".stacksTo(1)");
        }
        let tier_upper = tool.tier.to_ascii_uppercase();
        let (default_class, dmg_expr) = match tool.tool_type.as_str() {
            "sword" => ("SwordItem", format!("{}", tool.attack_damage.round() as i32)),
            "pickaxe" => (
                "PickaxeItem",
                format!("{}", tool.attack_damage.round() as i32),
            ),
            "axe" => ("AxeItem", format_float(tool.attack_damage)),
            "shovel" => ("ShovelItem", format_float(tool.attack_damage)),
            "hoe" => ("HoeItem", format!("{}", tool.attack_damage.round() as i32)),
            _ => ("PickaxeItem", "1".to_string()),
        };
        let class_name = custom_class.unwrap_or(default_class);
        return Ok(format!(
            "    public static final RegistryObject<Item> {} =\n            ITEMS.register(\"{}\", () -> new {}(Tiers.{}, {}, {}, {}));\n",
            const_name,
            id,
            class_name,
            tier_upper,
            dmg_expr,
            format_float(tool.attack_speed),
            props
        ));
    }

    let stack = spec.max_stack_size.clamp(1, 64);
    if stack != 64 {
        props.push_str(&format!(".stacksTo({})", stack));
    }
    if let Some(food) = &spec.food {
        let mut builder = format!(
            "new FoodProperties.Builder().nutrition({}).saturationMod({})",
            food.nutrition.max(0),
            format_float(food.saturation.max(0.0))
        );
        if food.always_eat {
            builder.push_str(".alwaysEat()");
        }
        builder.push_str(".build()");
        props.push_str(&format!(".food({})", builder));
    }

    let class_name = custom_class.unwrap_or("Item");
    Ok(format!(
        "    public static final RegistryObject<Item> {} =\n            ITEMS.register(\"{}\", () -> new {}({}));\n",
        const_name, id, class_name, props
    ))
}

fn generate_block_statements(spec: &BlockSpec, id: &str) -> Vec<String> {
    let const_name = to_const_name(id);
    let item_const = format!("{}_ITEM", const_name);
    let strength = spec.strength.max(-1.0);
    let strength_call = match spec.resistance {
        Some(res) => format!(".strength({}, {})", format_float(strength), format_float(res.max(0.0))),
        None => format!(".strength({})", format_float(strength)),
    };
    let mut props = format!("BlockBehaviour.Properties.of(){}", strength_call);
    if spec.requires_tool {
        props.push_str(".requiresCorrectToolForDrops()");
    }
    vec![
        format!(
            "    public static final RegistryObject<Block> {} =\n            BLOCKS.register(\"{}\", () -> new Block({}));\n",
            const_name, id, props
        ),
        format!(
            "    public static final RegistryObject<Item> {} =\n            ITEMS.register(\"{}\", () -> new BlockItem({}.get(), new Item.Properties()));\n",
            item_const, id, const_name
        ),
    ]
}

// --- Pure Rust Base64 + 16x16 Placeholder PNG (uses existing `flate2` crate) ---

const B64_TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

pub(crate) fn base64_encode(input: &[u8]) -> String {
    let mut out = String::with_capacity((input.len() + 2) / 3 * 4);
    for chunk in input.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = if chunk.len() > 1 { chunk[1] as u32 } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as u32 } else { 0 };
        let n = (b0 << 16) | (b1 << 8) | b2;
        out.push(B64_TABLE[((n >> 18) & 63) as usize] as char);
        out.push(B64_TABLE[((n >> 12) & 63) as usize] as char);
        if chunk.len() > 1 {
            out.push(B64_TABLE[((n >> 6) & 63) as usize] as char);
        } else {
            out.push('=');
        }
        if chunk.len() > 2 {
            out.push(B64_TABLE[(n & 63) as usize] as char);
        } else {
            out.push('=');
        }
    }
    out
}

fn base64_decode(input: &str) -> Result<Vec<u8>, String> {
    let raw = input
        .trim()
        .strip_prefix("data:image/png;base64,")
        .or_else(|| input.trim().split_once(";base64,").map(|(_, d)| d))
        .unwrap_or(input.trim());

    let mut clean = Vec::with_capacity(raw.len());
    for b in raw.bytes() {
        if !b.is_ascii_whitespace() {
            clean.push(b);
        }
    }
    if clean.len() % 4 != 0 {
        return Err("Invalid base64 PNG data length".to_string());
    }

    let val = |b: u8| -> Result<u32, String> {
        match b {
            b'A'..=b'Z' => Ok((b - b'A') as u32),
            b'a'..=b'z' => Ok((b - b'a' + 26) as u32),
            b'0'..=b'9' => Ok((b - b'0' + 52) as u32),
            b'+' => Ok(62),
            b'/' => Ok(63),
            _ => Err("Invalid character in base64 PNG data".to_string()),
        }
    };

    let mut out = Vec::with_capacity(clean.len() / 4 * 3);
    for chunk in clean.chunks(4) {
        let a = val(chunk[0])?;
        let b = val(chunk[1])?;
        let c = if chunk[2] == b'=' { 0 } else { val(chunk[2])? };
        let d = if chunk[3] == b'=' { 0 } else { val(chunk[3])? };
        let n = (a << 18) | (b << 12) | (c << 6) | d;
        out.push(((n >> 16) & 0xFF) as u8);
        if chunk[2] != b'=' {
            out.push(((n >> 8) & 0xFF) as u8);
        }
        if chunk[3] != b'=' {
            out.push((n & 0xFF) as u8);
        }
    }
    Ok(out)
}

fn crc32_ieee(data: &[u8]) -> u32 {
    let mut crc: u32 = 0xFFFF_FFFF;
    for &byte in data {
        crc ^= byte as u32;
        for _ in 0..8 {
            if crc & 1 != 0 {
                crc = (crc >> 1) ^ 0xEDB8_8320;
            } else {
                crc >>= 1;
            }
        }
    }
    !crc
}

fn push_png_chunk(out: &mut Vec<u8>, chunk_type: &[u8; 4], data: &[u8]) {
    out.extend_from_slice(&(data.len() as u32).to_be_bytes());
    out.extend_from_slice(chunk_type);
    out.extend_from_slice(data);
    let mut crc_input = Vec::with_capacity(4 + data.len());
    crc_input.extend_from_slice(chunk_type);
    crc_input.extend_from_slice(data);
    out.extend_from_slice(&crc32_ieee(&crc_input).to_be_bytes());
}

pub(crate) fn encode_rgba_png(width: u32, height: u32, rgba: &[u8]) -> Result<Vec<u8>, String> {
    let mut raw = Vec::with_capacity((width as usize * 4 + 1) * height as usize);
    let stride = width as usize * 4;
    for y in 0..height as usize {
        raw.push(0); // filter type: None
        raw.extend_from_slice(&rgba[y * stride..(y + 1) * stride]);
    }
    let mut encoder = ZlibEncoder::new(Vec::new(), Compression::default());
    encoder
        .write_all(&raw)
        .map_err(|e| format!("Failed to compress placeholder PNG: {}", e))?;
    let idat = encoder
        .finish()
        .map_err(|e| format!("Failed to finalize placeholder PNG: {}", e))?;

    let mut png = Vec::with_capacity(idat.len() + 64);
    png.extend_from_slice(&[137, 80, 78, 71, 13, 10, 26, 10]);
    let mut ihdr = Vec::with_capacity(13);
    ihdr.extend_from_slice(&width.to_be_bytes());
    ihdr.extend_from_slice(&height.to_be_bytes());
    ihdr.push(8); // bit depth
    ihdr.push(6); // color type RGBA
    ihdr.push(0); // compression
    ihdr.push(0); // filter
    ihdr.push(0); // interlace
    push_png_chunk(&mut png, b"IHDR", &ihdr);
    push_png_chunk(&mut png, b"IDAT", &idat);
    push_png_chunk(&mut png, b"IEND", &[]);
    Ok(png)
}

fn fnv1a_hash(input: &str) -> u32 {
    let mut hash: u32 = 2166136261;
    for b in input.bytes() {
        hash ^= b as u32;
        hash = hash.wrapping_mul(16777619);
    }
    hash
}

fn generate_placeholder_png(id: &str, kind: ModElementKind) -> Result<Vec<u8>, String> {
    const PALETTES: &[([u8; 3], [u8; 3], [u8; 3])] = &[
        ([16, 185, 129], [52, 211, 153], [6, 95, 70]),     // emerald
        ([56, 189, 248], [125, 211, 252], [12, 74, 110]),  // sky
        ([245, 158, 11], [252, 211, 77], [120, 53, 15]),   // amber
        ([167, 139, 250], [196, 181, 253], [76, 29, 149]), // violet
        ([244, 63, 94], [251, 113, 133], [136, 19, 55]),   // rose
        ([45, 212, 191], [94, 234, 212], [19, 78, 74]),    // teal
    ];
    let hash = fnv1a_hash(id);
    let (base, light, dark) = PALETTES[(hash as usize) % PALETTES.len()];
    let outline = [24u8, 24u8, 27u8];
    let mut rgba = vec![0u8; 16 * 16 * 4];

    let set_px = |buf: &mut [u8], x: usize, y: usize, rgb: [u8; 3], a: u8| {
        let idx = (y * 16 + x) * 4;
        buf[idx] = rgb[0];
        buf[idx + 1] = rgb[1];
        buf[idx + 2] = rgb[2];
        buf[idx + 3] = a;
    };

    match kind {
        ModElementKind::Block => {
            for y in 0..16 {
                for x in 0..16 {
                    let edge = x == 0 || y == 0 || x == 15 || y == 15;
                    let inner_edge = x == 1 || y == 1 || x == 14 || y == 14;
                    let noise = ((x * 7 + y * 13 + (hash as usize)) % 11) == 0;
                    let color = if edge {
                        dark
                    } else if inner_edge {
                        if x <= 14 && y <= 14 && (x == 1 || y == 1) {
                            light
                        } else {
                            dark
                        }
                    } else if (x + y < 10 && noise) || (x >= 3 && x <= 6 && y >= 3 && y <= 5 && x + y < 10) {
                        light
                    } else if noise {
                        dark
                    } else {
                        base
                    };
                    set_px(&mut rgba, x, y, color, 255);
                }
            }
        }
        ModElementKind::Item => {
            for y in 0..16 {
                for x in 0..16 {
                    let dx = (x as i32 - 7).abs().min((x as i32 - 8).abs());
                    let dy = (y as i32 - 7).abs().min((y as i32 - 8).abs());
                    let dist = dx + dy;
                    if dist == 6 {
                        set_px(&mut rgba, x, y, outline, 255);
                    } else if dist < 6 {
                        let color = if dist == 5 {
                            if x + y < 14 {
                                light
                            } else {
                                dark
                            }
                        } else if x <= 7 && y <= 7 && dist <= 3 {
                            light
                        } else if x >= 9 && y >= 9 {
                            dark
                        } else {
                            base
                        };
                        set_px(&mut rgba, x, y, color, 255);
                    }
                }
            }
        }
    }

    encode_rgba_png(16, 16, &rgba)
}

pub(crate) fn write_texture_png(
    target_path: &Path,
    id: &str,
    kind: ModElementKind,
    source_path: Option<&str>,
    base64_data: Option<&str>,
) -> Result<(), String> {
    if let Some(parent) = target_path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create texture dir {:?}: {}", parent, e))?;
    }

    const PNG_MAGIC: &[u8; 8] = b"\x89PNG\r\n\x1a\n";

    if let Some(b64) = base64_data.map(str::trim).filter(|s| !s.is_empty()) {
        let bytes = base64_decode(b64)?;
        if bytes.len() < 8 || &bytes[..8] != PNG_MAGIC {
            return Err("Dropped texture file is not a valid PNG image".to_string());
        }
        fs::write(target_path, bytes)
            .map_err(|e| format!("Failed to write texture {:?}: {}", target_path, e))?;
        return Ok(());
    }

    if let Some(src) = source_path.map(str::trim).filter(|s| !s.is_empty()) {
        let src_path = Path::new(src);
        let bytes = fs::read(src_path)
            .map_err(|e| format!("Failed to read texture {:?}: {}", src_path, e))?;
        if bytes.len() < 8 || &bytes[..8] != PNG_MAGIC {
            return Err("Selected texture file is not a valid PNG image".to_string());
        }
        fs::write(target_path, bytes)
            .map_err(|e| format!("Failed to write texture {:?}: {}", target_path, e))?;
        return Ok(());
    }

    if !target_path.is_file() {
        let generated = generate_placeholder_png(id, kind)?;
        fs::write(target_path, generated)
            .map_err(|e| format!("Failed to write placeholder texture {:?}: {}", target_path, e))?;
    }

    Ok(())
}

pub(crate) fn read_texture_data_url(path: &Path) -> Option<String> {
    let bytes = fs::read(path).ok()?;
    if bytes.is_empty() {
        return None;
    }
    Some(format!("data:image/png;base64,{}", base64_encode(&bytes)))
}

#[tauri::command]
pub fn list_mod_elements(project_dir: String) -> Result<ModElementsResult, String> {
    let ctx = resolve_project_context(&project_dir)?;
    let raw_java = fs::read_to_string(&ctx.main_file)
        .map_err(|e| format!("Failed to read {:?}: {}", ctx.main_file, e))?;
    let java = normalize_lf(&raw_java);

    let assets = assets_root(&ctx);
    let ja_map = read_lang_map(&assets.join("lang/ja_jp.json"));
    let en_map = read_lang_map(&assets.join("lang/en_us.json"));
    let creative_map = parse_creative_map(&java);

    let mut blocks = Vec::new();
    let mut block_ids = HashSet::new();

    if let Some((b_start, b_end)) = find_marker_span(&java, MARKER_BLOCKS_START, MARKER_BLOCKS_END) {
        for stmt in split_java_statements(&java[b_start..b_end]) {
            if let Some((id, const_name, strength, resistance, requires_tool)) =
                parse_block_statement(&stmt)
            {
                let lang_key = format!("block.{}.{}", ctx.mod_id, id);
                let tex_path = assets.join("textures/block").join(format!("{}.png", id));
                let model_path = assets.join("models/block").join(format!("{}.json", id));
                let creative_tab = creative_map
                    .get(&const_name)
                    .or_else(|| creative_map.get(&format!("{}_ITEM", const_name)))
                    .cloned()
                    .unwrap_or_else(|| "NONE".to_string());
                let meta = read_model_meta(&ctx, ModElementKind::Block, &id);
                block_ids.insert(id.clone());
                blocks.push(ModElementEntry {
                    kind: ModElementKind::Block,
                    name_ja: ja_map.get(&lang_key).cloned().unwrap_or_default(),
                    name_en: en_map.get(&lang_key).cloned().unwrap_or_default(),
                    creative_tab,
                    managed: true,
                    code_file_path: ctx.main_file.to_string_lossy().to_string(),
                    model_path: model_path.to_string_lossy().to_string(),
                    texture_data_url: read_texture_data_url(&tex_path),
                    texture_path: tex_path.to_string_lossy().to_string(),
                    max_stack_size: None,
                    food: None,
                    tool: None,
                    strength: Some(strength),
                    resistance,
                    requires_tool: Some(requires_tool),
                    model_format: meta.model_format,
                    hold_pose: None,
                    display: meta.display,
                    obj_model_path: meta.obj_model_path,
                    mtl_model_path: meta.mtl_model_path,
                    face_texture_urls: meta.face_texture_urls,
                    id,
                });
            }
        }
    }

    // Also include hand-written block registrations outside markers without touching them.
    let class_body = find_class_open_brace(&java)
        .and_then(|open| find_matching_brace(&java, open).map(|close| &java[open + 1..close]))
        .unwrap_or(&java);
    let class_stmts = split_java_statements(class_body);

    for stmt in &class_stmts {
        if let Some((id, const_name, strength, resistance, requires_tool)) =
            parse_block_statement(stmt)
        {
            if block_ids.contains(&id) {
                continue;
            }
            let lang_key = format!("block.{}.{}", ctx.mod_id, id);
            let tex_path = assets.join("textures/block").join(format!("{}.png", id));
            let model_path = assets.join("models/block").join(format!("{}.json", id));
            let creative_tab = creative_map
                .get(&const_name)
                .or_else(|| creative_map.get(&format!("{}_ITEM", const_name)))
                .cloned()
                .unwrap_or_else(|| "NONE".to_string());
            let meta = read_model_meta(&ctx, ModElementKind::Block, &id);
            block_ids.insert(id.clone());
            blocks.push(ModElementEntry {
                kind: ModElementKind::Block,
                name_ja: ja_map.get(&lang_key).cloned().unwrap_or_default(),
                name_en: en_map.get(&lang_key).cloned().unwrap_or_default(),
                creative_tab,
                managed: false,
                code_file_path: ctx.main_file.to_string_lossy().to_string(),
                model_path: model_path.to_string_lossy().to_string(),
                texture_data_url: read_texture_data_url(&tex_path),
                texture_path: tex_path.to_string_lossy().to_string(),
                max_stack_size: None,
                food: None,
                tool: None,
                strength: Some(strength),
                resistance,
                requires_tool: Some(requires_tool),
                model_format: meta.model_format,
                hold_pose: None,
                display: meta.display,
                obj_model_path: meta.obj_model_path,
                mtl_model_path: meta.mtl_model_path,
                face_texture_urls: meta.face_texture_urls,
                id,
            });
        }
    }

    let mut items = Vec::new();
    let mut item_ids = HashSet::new();

    if let Some((i_start, i_end)) = find_marker_span(&java, MARKER_ITEMS_START, MARKER_ITEMS_END) {
        for stmt in split_java_statements(&java[i_start..i_end]) {
            if let Some((id, const_name, max_stack_size, food, tool, uses_custom_class)) =
                parse_item_statement(&stmt)
            {
                if block_ids.contains(&id) {
                    continue;
                }
                let lang_key = format!("item.{}.{}", ctx.mod_id, id);
                let tex_path = assets.join("textures/item").join(format!("{}.png", id));
                let model_path = assets.join("models/item").join(format!("{}.json", id));
                let creative_tab = creative_map
                    .get(&const_name)
                    .cloned()
                    .unwrap_or_else(|| "NONE".to_string());
                let meta = read_model_meta(&ctx, ModElementKind::Item, &id);
                let hold_pose = if uses_custom_class {
                    read_item_hold_pose(&ctx, &id)
                } else {
                    "one_hand".to_string()
                };
                item_ids.insert(id.clone());
                items.push(ModElementEntry {
                    kind: ModElementKind::Item,
                    name_ja: ja_map.get(&lang_key).cloned().unwrap_or_default(),
                    name_en: en_map.get(&lang_key).cloned().unwrap_or_default(),
                    creative_tab,
                    managed: true,
                    code_file_path: ctx.main_file.to_string_lossy().to_string(),
                    model_path: model_path.to_string_lossy().to_string(),
                    texture_data_url: read_texture_data_url(&tex_path),
                    texture_path: tex_path.to_string_lossy().to_string(),
                    max_stack_size: Some(max_stack_size),
                    food,
                    tool,
                    strength: None,
                    resistance: None,
                    requires_tool: None,
                    model_format: meta.model_format,
                    hold_pose: Some(hold_pose),
                    display: meta.display,
                    obj_model_path: meta.obj_model_path,
                    mtl_model_path: meta.mtl_model_path,
                    face_texture_urls: None,
                    id,
                });
            }
        }
    }

    // Fallback scan for hand-written items outside markers.
    for stmt in &class_stmts {
        if let Some((id, const_name, max_stack_size, food, tool, uses_custom_class)) =
            parse_item_statement(stmt)
        {
            if block_ids.contains(&id) || item_ids.contains(&id) {
                continue;
            }
            let lang_key = format!("item.{}.{}", ctx.mod_id, id);
            let tex_path = assets.join("textures/item").join(format!("{}.png", id));
            let model_path = assets.join("models/item").join(format!("{}.json", id));
            let creative_tab = creative_map
                .get(&const_name)
                .cloned()
                .unwrap_or_else(|| "NONE".to_string());
            let meta = read_model_meta(&ctx, ModElementKind::Item, &id);
            let hold_pose = if uses_custom_class {
                read_item_hold_pose(&ctx, &id)
            } else {
                "one_hand".to_string()
            };
            item_ids.insert(id.clone());
            items.push(ModElementEntry {
                kind: ModElementKind::Item,
                name_ja: ja_map.get(&lang_key).cloned().unwrap_or_default(),
                name_en: en_map.get(&lang_key).cloned().unwrap_or_default(),
                creative_tab,
                managed: false,
                code_file_path: ctx.main_file.to_string_lossy().to_string(),
                model_path: model_path.to_string_lossy().to_string(),
                texture_data_url: read_texture_data_url(&tex_path),
                texture_path: tex_path.to_string_lossy().to_string(),
                max_stack_size: Some(max_stack_size),
                food,
                tool,
                strength: None,
                resistance: None,
                requires_tool: None,
                model_format: meta.model_format,
                hold_pose: Some(hold_pose),
                display: meta.display,
                obj_model_path: meta.obj_model_path,
                mtl_model_path: meta.mtl_model_path,
                face_texture_urls: None,
                id,
            });
        }
    }

    items.sort_by(|a, b| a.id.cmp(&b.id));
    blocks.sort_by(|a, b| a.id.cmp(&b.id));

    Ok(ModElementsResult {
        mod_id: ctx.mod_id,
        main_file: ctx.main_file.to_string_lossy().to_string(),
        items,
        blocks,
    })
}

#[tauri::command]
pub fn upsert_mod_item(
    project_dir: String,
    item_spec: ItemSpec,
) -> Result<UpsertElementResult, String> {
    let ctx = resolve_project_context(&project_dir)?;
    let id = validate_element_id(&item_spec.id)?;
    let tab = normalize_creative_tab(&item_spec.creative_tab)?;
    let const_name = to_const_name(&id);
    let hold_pose = normalize_hold_pose(item_spec.hold_pose.as_deref());
    let model_format = normalize_item_model_format(item_spec.model_format.as_deref());

    let name_en = if item_spec.name_en.trim().is_empty() {
        item_spec.name_ja.trim().to_string()
    } else {
        item_spec.name_en.trim().to_string()
    };
    let name_ja = if item_spec.name_ja.trim().is_empty() {
        name_en.clone()
    } else {
        item_spec.name_ja.trim().to_string()
    };
    if name_en.is_empty() && name_ja.is_empty() {
        return Err("Display name cannot be empty".to_string());
    }

    let raw_java = fs::read_to_string(&ctx.main_file)
        .map_err(|e| format!("Failed to read {:?}: {}", ctx.main_file, e))?;
    let eol = detect_line_ending(&raw_java);
    let mut java = normalize_lf(&raw_java);

    ensure_main_class_scaffolding(&mut java, false, true, true)?;

    let mut written_files: Vec<String> = Vec::new();
    let mut base_class = "Item";
    let is_tool = item_spec.tool.is_some();

    if item_spec.food.is_some() {
        ensure_imports(&mut java, &["net.minecraft.world.food.FoodProperties"]);
    }
    if let Some(tool) = &item_spec.tool {
        let validated_tool = validate_tool_spec(tool)?;
        let (t_class, tool_import) = match validated_tool.tool_type.as_str() {
            "sword" => ("SwordItem", "net.minecraft.world.item.SwordItem"),
            "pickaxe" => ("PickaxeItem", "net.minecraft.world.item.PickaxeItem"),
            "axe" => ("AxeItem", "net.minecraft.world.item.AxeItem"),
            "shovel" => ("ShovelItem", "net.minecraft.world.item.ShovelItem"),
            "hoe" => ("HoeItem", "net.minecraft.world.item.HoeItem"),
            _ => ("PickaxeItem", "net.minecraft.world.item.PickaxeItem"),
        };
        base_class = t_class;
        ensure_imports(&mut java, &["net.minecraft.world.item.Tiers", tool_import]);
    }

    // Generate or update marker-protected Forge 1.20.1 Item subclass when two_hand is selected
    // (or when a subclass file already exists, preserving user code inside it).
    let custom_class_name = item_hold_pose_class_name(&id);
    let existing_subclass = ctx
        .main_file
        .parent()
        .map(|d| d.join("item").join(format!("{}.java", custom_class_name)))
        .is_some_and(|p| p.is_file());
    let custom_class_arg = if hold_pose == "two_hand" || existing_subclass {
        let (fqcn, class_path) =
            sync_item_hold_pose_class(&ctx, &id, &hold_pose, base_class, is_tool)?;
        ensure_imports(&mut java, &[fqcn.as_str()]);
        written_files.push(class_path.to_string_lossy().to_string());
        Some(custom_class_name.as_str())
    } else {
        None
    };

    let stmt = generate_item_statement(&item_spec, &id, custom_class_arg)?;
    upsert_marker_statements(
        &mut java,
        MARKER_ITEMS_START,
        MARKER_ITEMS_END,
        |s| statement_matches_element(s, "ITEMS.register(", &id, &const_name),
        vec![stmt],
    )?;

    update_creative_tab_marker(&mut java, &const_name, &[], Some(&tab))?;

    let final_java = if eol == "\r\n" {
        java.replace('\n', "\r\n")
    } else {
        java
    };
    fs::write(&ctx.main_file, final_java)
        .map_err(|e| format!("Failed to write {:?}: {}", ctx.main_file, e))?;
    written_files.push(ctx.main_file.to_string_lossy().to_string());

    apply_item_model_asset(
        &ctx,
        &id,
        &ItemModelAssetParams {
            model_format: &model_format,
            is_tool,
            texture_source_path: item_spec.texture_source_path.as_deref(),
            texture_base64: item_spec.texture_base64.as_deref(),
            model_source_path: item_spec.model_source_path.as_deref(),
            obj_source_path: item_spec.obj_source_path.as_deref(),
            mtl_source_path: item_spec.mtl_source_path.as_deref(),
            extra_texture_paths: &item_spec.extra_texture_paths,
            display: item_spec.display.as_ref(),
        },
        &mut written_files,
    )?;

    let assets = assets_root(&ctx);
    let lang_key = format!("item.{}.{}", ctx.mod_id, id);
    let ja_path = assets.join("lang/ja_jp.json");
    let en_path = assets.join("lang/en_us.json");
    merge_lang_key(&ja_path, &lang_key, &name_ja)?;
    merge_lang_key(&en_path, &lang_key, &name_en)?;
    written_files.push(ja_path.to_string_lossy().to_string());
    written_files.push(en_path.to_string_lossy().to_string());

    Ok(UpsertElementResult {
        id,
        kind: ModElementKind::Item,
        main_file: ctx.main_file.to_string_lossy().to_string(),
        written_files,
    })
}

#[tauri::command]
pub fn upsert_mod_block(
    project_dir: String,
    block_spec: BlockSpec,
) -> Result<UpsertElementResult, String> {
    let ctx = resolve_project_context(&project_dir)?;
    let id = validate_element_id(&block_spec.id)?;
    let tab = normalize_creative_tab(&block_spec.creative_tab)?;
    let const_name = to_const_name(&id);
    let item_const = format!("{}_ITEM", const_name);
    let model_format = normalize_block_model_format(block_spec.model_format.as_deref());

    let name_en = if block_spec.name_en.trim().is_empty() {
        block_spec.name_ja.trim().to_string()
    } else {
        block_spec.name_en.trim().to_string()
    };
    let name_ja = if block_spec.name_ja.trim().is_empty() {
        name_en.clone()
    } else {
        block_spec.name_ja.trim().to_string()
    };
    if name_en.is_empty() && name_ja.is_empty() {
        return Err("Display name cannot be empty".to_string());
    }

    let raw_java = fs::read_to_string(&ctx.main_file)
        .map_err(|e| format!("Failed to read {:?}: {}", ctx.main_file, e))?;
    let eol = detect_line_ending(&raw_java);
    let mut java = normalize_lf(&raw_java);

    ensure_main_class_scaffolding(&mut java, true, true, true)?;

    let stmts = generate_block_statements(&block_spec, &id);
    upsert_marker_statements(
        &mut java,
        MARKER_BLOCKS_START,
        MARKER_BLOCKS_END,
        |s| {
            statement_matches_element(s, "BLOCKS.register(", &id, &const_name)
                || statement_matches_element(s, "ITEMS.register(", &id, &item_const)
        },
        stmts,
    )?;

    update_creative_tab_marker(&mut java, &const_name, &[item_const], Some(&tab))?;

    let final_java = if eol == "\r\n" {
        java.replace('\n', "\r\n")
    } else {
        java
    };
    fs::write(&ctx.main_file, final_java)
        .map_err(|e| format!("Failed to write {:?}: {}", ctx.main_file, e))?;

    let mut written_files = vec![ctx.main_file.to_string_lossy().to_string()];

    apply_block_model_asset(
        &ctx,
        &id,
        &BlockModelAssetParams {
            model_format: &model_format,
            texture_source_path: block_spec.texture_source_path.as_deref(),
            texture_base64: block_spec.texture_base64.as_deref(),
            face_textures: block_spec.face_textures.as_ref(),
            model_source_path: block_spec.model_source_path.as_deref(),
            obj_source_path: block_spec.obj_source_path.as_deref(),
            mtl_source_path: block_spec.mtl_source_path.as_deref(),
            extra_texture_paths: &block_spec.extra_texture_paths,
            display: block_spec.display.as_ref(),
        },
        &mut written_files,
    )?;

    let assets = assets_root(&ctx);
    let lang_key = format!("block.{}.{}", ctx.mod_id, id);
    let ja_path = assets.join("lang/ja_jp.json");
    let en_path = assets.join("lang/en_us.json");
    merge_lang_key(&ja_path, &lang_key, &name_ja)?;
    merge_lang_key(&en_path, &lang_key, &name_en)?;
    written_files.push(ja_path.to_string_lossy().to_string());
    written_files.push(en_path.to_string_lossy().to_string());

    Ok(UpsertElementResult {
        id,
        kind: ModElementKind::Block,
        main_file: ctx.main_file.to_string_lossy().to_string(),
        written_files,
    })
}

#[tauri::command]
pub fn delete_mod_element(
    project_dir: String,
    kind: ModElementKind,
    id: String,
) -> Result<(), String> {
    let ctx = resolve_project_context(&project_dir)?;
    let id = validate_element_id(&id)?;
    let const_name = to_const_name(&id);
    let item_const = format!("{}_ITEM", const_name);

    let raw_java = fs::read_to_string(&ctx.main_file)
        .map_err(|e| format!("Failed to read {:?}: {}", ctx.main_file, e))?;
    let eol = detect_line_ending(&raw_java);
    let mut java = normalize_lf(&raw_java);

    match kind {
        ModElementKind::Item => {
            remove_marker_statements(&mut java, MARKER_ITEMS_START, MARKER_ITEMS_END, |s| {
                statement_matches_element(s, "ITEMS.register(", &id, &const_name)
            })?;
            update_creative_tab_marker(&mut java, &const_name, &[], None)?;
            if let Some(fqcn) = remove_item_hold_pose_class(&ctx, &id) {
                let class_name = item_hold_pose_class_name(&id);
                remove_unused_import(&mut java, &fqcn, &class_name);
            }
        }
        ModElementKind::Block => {
            remove_marker_statements(&mut java, MARKER_BLOCKS_START, MARKER_BLOCKS_END, |s| {
                statement_matches_element(s, "BLOCKS.register(", &id, &const_name)
                    || statement_matches_element(s, "ITEMS.register(", &id, &item_const)
            })?;
            update_creative_tab_marker(&mut java, &const_name, &[item_const], None)?;
        }
    }

    let final_java = if eol == "\r\n" {
        java.replace('\n', "\r\n")
    } else {
        java
    };
    fs::write(&ctx.main_file, final_java)
        .map_err(|e| format!("Failed to write {:?}: {}", ctx.main_file, e))?;

    let assets = assets_root(&ctx);
    let lang_key = match kind {
        ModElementKind::Item => format!("item.{}.{}", ctx.mod_id, id),
        ModElementKind::Block => format!("block.{}.{}", ctx.mod_id, id),
    };
    remove_lang_key(&assets.join("lang/ja_jp.json"), &lang_key)?;
    remove_lang_key(&assets.join("lang/en_us.json"), &lang_key)?;

    let mut to_remove = match kind {
        ModElementKind::Item => vec![
            assets.join("models/item").join(format!("{}.json", id)),
            assets.join("models/item").join(format!("{}.obj", id)),
            assets.join("models/item").join(format!("{}.mtl", id)),
            assets.join("textures/item").join(format!("{}.png", id)),
        ],
        ModElementKind::Block => vec![
            assets.join("models/item").join(format!("{}.json", id)),
            assets.join("models/block").join(format!("{}.json", id)),
            assets.join("models/block").join(format!("{}.obj", id)),
            assets.join("models/block").join(format!("{}.mtl", id)),
            assets.join("blockstates").join(format!("{}.json", id)),
            assets.join("textures/block").join(format!("{}.png", id)),
        ],
    };
    if kind == ModElementKind::Block {
        for &dir in FACE_DIRS {
            to_remove.push(
                assets
                    .join("textures/block")
                    .join(format!("{}_{}.png", id, dir)),
            );
        }
    }

    for path in to_remove {
        if path.is_file() {
            fs::remove_file(&path)
                .map_err(|e| format!("Failed to remove {:?}: {}", path, e))?;
        }
    }

    Ok(())
}
