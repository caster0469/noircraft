use crate::mod_elements::{
    assets_root, base64_encode, detect_line_ending, normalize_lf, read_texture_data_url,
    write_json_pretty, write_texture_png, ModElementKind, ProjectContext,
};
use crate::screen_codegen::{
    extract_package_name, replace_marker_body, restore_line_ending, to_pascal_case, write_java_file,
};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};

const PNG_MAGIC: &[u8; 8] = b"\x89PNG\r\n\x1a\n";
pub(crate) const MARKER_HOLD_POSE_START: &str = "// <noircraft:hold-pose-start>";
pub(crate) const MARKER_HOLD_POSE_END: &str = "// <noircraft:hold-pose-end>";

pub(crate) const ITEM_MODEL_FORMATS: &[&str] = &["2d_png", "blockbench_json", "blender_obj"];
pub(crate) const BLOCK_MODEL_FORMATS: &[&str] =
    &["cube_all", "cube_faces", "blockbench_json", "blender_obj"];
pub(crate) const FACE_DIRS: &[&str] = &["up", "down", "north", "south", "east", "west"];

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DisplayTransform {
    #[serde(default = "default_vec3_zero")]
    pub rotation: [f32; 3],
    #[serde(default = "default_vec3_zero")]
    pub translation: [f32; 3],
    #[serde(default = "default_vec3_one")]
    pub scale: [f32; 3],
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct ModelDisplayTransforms {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub firstperson_righthand: Option<DisplayTransform>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub thirdperson_righthand: Option<DisplayTransform>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub gui: Option<DisplayTransform>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub ground: Option<DisplayTransform>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct FaceTextureInput {
    #[serde(default)]
    pub source_path: Option<String>,
    #[serde(default)]
    pub base64_data: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct BlockFaceTextures {
    #[serde(default)]
    pub up: Option<FaceTextureInput>,
    #[serde(default)]
    pub down: Option<FaceTextureInput>,
    #[serde(default)]
    pub north: Option<FaceTextureInput>,
    #[serde(default)]
    pub south: Option<FaceTextureInput>,
    #[serde(default)]
    pub east: Option<FaceTextureInput>,
    #[serde(default)]
    pub west: Option<FaceTextureInput>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ObjAssetBundle {
    pub obj_text: String,
    pub obj_path: String,
    pub mtl_text: Option<String>,
    pub mtl_path: Option<String>,
    pub textures: HashMap<String, String>,
}

pub(crate) struct ParsedModelMeta {
    pub(crate) model_format: String,
    pub(crate) display: Option<ModelDisplayTransforms>,
    pub(crate) obj_model_path: Option<String>,
    pub(crate) mtl_model_path: Option<String>,
    pub(crate) face_texture_urls: Option<HashMap<String, String>>,
}

pub(crate) struct ItemModelAssetParams<'a> {
    pub(crate) model_format: &'a str,
    pub(crate) is_tool: bool,
    pub(crate) texture_source_path: Option<&'a str>,
    pub(crate) texture_base64: Option<&'a str>,
    pub(crate) model_source_path: Option<&'a str>,
    pub(crate) obj_source_path: Option<&'a str>,
    pub(crate) mtl_source_path: Option<&'a str>,
    pub(crate) extra_texture_paths: &'a [String],
    pub(crate) display: Option<&'a ModelDisplayTransforms>,
}

fn default_vec3_zero() -> [f32; 3] {
    [0.0, 0.0, 0.0]
}

fn default_vec3_one() -> [f32; 3] {
    [1.0, 1.0, 1.0]
}

fn clamp_f32(v: f32, min: f32, max: f32, fallback: f32) -> f32 {
    if v.is_finite() {
        v.clamp(min, max)
    } else {
        fallback
    }
}

fn round3(v: f32) -> f32 {
    (v * 1000.0).round() / 1000.0
}

fn sanitize_transform(t: &DisplayTransform) -> DisplayTransform {
    DisplayTransform {
        rotation: [
            round3(clamp_f32(t.rotation[0], -180.0, 180.0, 0.0)),
            round3(clamp_f32(t.rotation[1], -180.0, 180.0, 0.0)),
            round3(clamp_f32(t.rotation[2], -180.0, 180.0, 0.0)),
        ],
        translation: [
            round3(clamp_f32(t.translation[0], -80.0, 80.0, 0.0)),
            round3(clamp_f32(t.translation[1], -80.0, 80.0, 0.0)),
            round3(clamp_f32(t.translation[2], -80.0, 80.0, 0.0)),
        ],
        scale: [
            round3(clamp_f32(t.scale[0], -4.0, 4.0, 1.0)),
            round3(clamp_f32(t.scale[1], -4.0, 4.0, 1.0)),
            round3(clamp_f32(t.scale[2], -4.0, 4.0, 1.0)),
        ],
    }
}

pub(crate) fn display_to_json_value(display: &ModelDisplayTransforms) -> Option<Value> {
    let mut map = Map::new();
    if let Some(t) = &display.firstperson_righthand {
        map.insert(
            "firstperson_righthand".to_string(),
            serde_json::to_value(sanitize_transform(t)).ok()?,
        );
    }
    if let Some(t) = &display.thirdperson_righthand {
        map.insert(
            "thirdperson_righthand".to_string(),
            serde_json::to_value(sanitize_transform(t)).ok()?,
        );
    }
    if let Some(t) = &display.gui {
        map.insert(
            "gui".to_string(),
            serde_json::to_value(sanitize_transform(t)).ok()?,
        );
    }
    if let Some(t) = &display.ground {
        map.insert(
            "ground".to_string(),
            serde_json::to_value(sanitize_transform(t)).ok()?,
        );
    }
    if map.is_empty() {
        None
    } else {
        Some(Value::Object(map))
    }
}

fn merge_display_into_model(model: &mut Value, display: Option<&ModelDisplayTransforms>) {
    let Some(disp) = display else {
        return;
    };
    let Some(new_disp_val) = display_to_json_value(disp) else {
        return;
    };
    if let Value::Object(root) = model {
        let mut merged = match root.get("display") {
            Some(Value::Object(existing)) => existing.clone(),
            _ => Map::new(),
        };
        if let Value::Object(new_map) = new_disp_val {
            for (k, v) in new_map {
                merged.insert(k, v);
            }
        }
        if !merged.is_empty() {
            root.insert("display".to_string(), Value::Object(merged));
        }
    }
}

pub(crate) fn sanitize_asset_stem(raw: &str, fallback: &str) -> String {
    let file_part = raw
        .replace('\\', "/")
        .rsplit('/')
        .next()
        .unwrap_or(raw)
        .to_string();
    let without_ext = file_part
        .strip_suffix(".png")
        .or_else(|| file_part.strip_suffix(".PNG"))
        .unwrap_or(&file_part);
    let mut out = String::with_capacity(without_ext.len());
    for ch in without_ext.chars() {
        if ch.is_ascii_alphanumeric() {
            out.push(ch.to_ascii_lowercase());
        } else if ch == '_' || ch == '-' || ch == ' ' {
            if !out.ends_with('_') {
                out.push('_');
            }
        }
    }
    let trimmed = out.trim_matches('_').to_string();
    if trimmed.is_empty() {
        fallback.to_string()
    } else {
        trimmed
    }
}

fn kind_subdir(kind: &ModElementKind) -> &'static str {
    match kind {
        ModElementKind::Item => "item",
        ModElementKind::Block => "block",
    }
}

fn copy_png_checked(src: &Path, dst: &Path) -> Result<(), String> {
    if let Ok(canon_src) = fs::canonicalize(src) {
        if let Ok(canon_dst) = fs::canonicalize(dst) {
            if canon_src == canon_dst {
                return Ok(());
            }
        }
    }
    let bytes =
        fs::read(src).map_err(|e| format!("Failed to read PNG file {:?}: {}", src, e))?;
    if bytes.len() < 8 || &bytes[..8] != PNG_MAGIC {
        return Err(format!("File is not a valid PNG image: {:?}", src));
    }
    if let Some(parent) = dst.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create texture dir {:?}: {}", parent, e))?;
    }
    fs::write(dst, bytes).map_err(|e| format!("Failed to write PNG file {:?}: {}", dst, e))
}

fn copy_text_file(src: &Path, dst: &Path, content: &str) -> Result<(), String> {
    if let Some(parent) = dst.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create dir {:?}: {}", parent, e))?;
    }
    let _ = src;
    fs::write(dst, content).map_err(|e| format!("Failed to write file {:?}: {}", dst, e))
}

fn find_extra_texture(extra_paths: &[String], ref_str: &str) -> Option<PathBuf> {
    let norm = ref_str.replace('\\', "/");
    let ref_name = norm.rsplit('/').next().unwrap_or(&norm).to_ascii_lowercase();
    let ref_stem = ref_name.strip_suffix(".png").unwrap_or(&ref_name);

    for p_str in extra_paths {
        let p = Path::new(p_str.trim());
        if !p.is_file() {
            continue;
        }
        let fname = p
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("")
            .to_ascii_lowercase();
        let fstem = fname.strip_suffix(".png").unwrap_or(&fname);
        if fname == ref_name || fstem == ref_stem {
            return Some(p.to_path_buf());
        }
    }
    None
}

fn resolve_candidate_png(
    ref_str: &str,
    base_dirs: &[PathBuf],
    extra_paths: &[String],
    assets_tex_dir: &Path,
) -> Option<PathBuf> {
    let trimmed = ref_str.trim();
    if trimmed.is_empty() {
        return None;
    }

    // 1. Check explicitly picked extra PNG files first.
    if let Some(found) = find_extra_texture(extra_paths, trimmed) {
        return Some(found);
    }

    // Strip optional resource namespace (e.g. `modid:item/foo`).
    let without_ns = trimmed
        .split_once(':')
        .map(|(_, rest)| rest)
        .unwrap_or(trimmed);
    let norm = without_ns.replace('\\', "/");
    let with_png = if norm.to_ascii_lowercase().ends_with(".png") {
        norm.clone()
    } else {
        format!("{}.png", norm)
    };
    let file_name = norm.rsplit('/').next().unwrap_or(&norm);
    let file_name_png = if file_name.to_ascii_lowercase().ends_with(".png") {
        file_name.to_string()
    } else {
        format!("{}.png", file_name)
    };

    // 2. Direct path if absolute and exists.
    let direct = Path::new(trimmed);
    if direct.is_absolute() && direct.is_file() {
        return Some(direct.to_path_buf());
    }

    // 3. Relative to source directories (.json / .mtl / .obj).
    for dir in base_dirs {
        let candidates = [
            dir.join(&with_png),
            dir.join(&file_name_png),
            dir.join("textures").join(&with_png),
            dir.join("textures").join(&file_name_png),
            dir.join("../textures").join(&with_png),
            dir.join("../textures").join(&file_name_png),
            dir.join("../textures/item").join(&file_name_png),
            dir.join("../textures/block").join(&file_name_png),
        ];
        for c in candidates {
            if c.is_file() {
                return Some(c);
            }
        }
    }

    // 4. Already present in destination textures/<kind>/.
    let in_assets = assets_tex_dir.join(&file_name_png);
    if in_assets.is_file() {
        return Some(in_assets);
    }

    None
}

pub(crate) fn normalize_item_model_format(raw: Option<&str>) -> String {
    let lower = raw.unwrap_or("2d_png").trim().to_ascii_lowercase();
    if ITEM_MODEL_FORMATS.contains(&lower.as_str()) {
        lower
    } else {
        "2d_png".to_string()
    }
}

pub(crate) fn normalize_block_model_format(raw: Option<&str>) -> String {
    let lower = raw.unwrap_or("cube_all").trim().to_ascii_lowercase();
    if BLOCK_MODEL_FORMATS.contains(&lower.as_str()) {
        lower
    } else {
        "cube_all".to_string()
    }
}

pub(crate) fn normalize_hold_pose(raw: Option<&str>) -> String {
    match raw.unwrap_or("one_hand").trim().to_ascii_lowercase().as_str() {
        "two_hand" => "two_hand".to_string(),
        _ => "one_hand".to_string(),
    }
}

fn import_blockbench_json_model(
    ctx: &ProjectContext,
    kind: ModElementKind,
    id: &str,
    model_source_path: Option<&str>,
    extra_texture_paths: &[String],
    display: Option<&ModelDisplayTransforms>,
    written: &mut Vec<String>,
) -> Result<(), String> {
    let assets = assets_root(ctx);
    let sub = kind_subdir(&kind);
    let model_dst = assets.join("models").join(sub).join(format!("{}.json", id));
    let tex_dir = assets.join("textures").join(sub);

    let (raw_json, base_dirs) = if let Some(src_str) =
        model_source_path.map(str::trim).filter(|s| !s.is_empty())
    {
        let src_path = Path::new(src_str);
        let content = fs::read_to_string(src_path)
            .map_err(|e| format!("Failed to read Blockbench JSON {:?}: {}", src_path, e))?;
        let mut dirs = Vec::new();
        if let Some(parent) = src_path.parent() {
            dirs.push(parent.to_path_buf());
        }
        (content, dirs)
    } else if model_dst.is_file() {
        let content = fs::read_to_string(&model_dst)
            .map_err(|e| format!("Failed to read existing model JSON {:?}: {}", model_dst, e))?;
        let dirs = model_dst
            .parent()
            .map(|p| vec![p.to_path_buf()])
            .unwrap_or_default();
        (content, dirs)
    } else {
        return Err("Please choose a Blockbench .json model file".to_string());
    };

    let mut json_val: Value = serde_json::from_str(&raw_json)
        .map_err(|e| format!("Invalid Blockbench model JSON: {}", e))?;
    if !json_val.is_object() {
        return Err("Blockbench model JSON root must be an object".to_string());
    }

    let mut copied_stems = HashSet::new();
    let mut primary_tex_written = false;
    let primary_tex_dst = tex_dir.join(format!("{}.png", id));

    if let Some(Value::Object(textures)) = json_val.get_mut("textures") {
        let keys: Vec<String> = textures.keys().cloned().collect();
        for key in keys {
            let Some(Value::String(orig_ref)) = textures.get(&key).cloned() else {
                continue;
            };
            let trimmed = orig_ref.trim();
            if trimmed.is_empty() || trimmed.starts_with('#') {
                continue;
            }
            if trimmed.starts_with("minecraft:") {
                continue;
            }

            let raw_name = trimmed
                .split_once(':')
                .map(|(_, rest)| rest)
                .unwrap_or(trimmed);
            let stem = sanitize_asset_stem(raw_name, id);
            if let Some(src_png) =
                resolve_candidate_png(trimmed, &base_dirs, extra_texture_paths, &tex_dir)
            {
                let dst_png = tex_dir.join(format!("{}.png", stem));
                copy_png_checked(&src_png, &dst_png)?;
                written.push(dst_png.to_string_lossy().to_string());
                copied_stems.insert(stem.clone());

                if !primary_tex_written && !primary_tex_dst.is_file() {
                    let _ = copy_png_checked(&src_png, &primary_tex_dst);
                    primary_tex_written = true;
                }
                textures.insert(
                    key,
                    Value::String(format!("{}:{}/{}", ctx.mod_id, sub, stem)),
                );
            } else {
                // Rewrite non-minecraft texture ref to mod namespace convention
                textures.insert(
                    key,
                    Value::String(format!("{}:{}/{}", ctx.mod_id, sub, stem)),
                );
            }
        }
    }

    // Also copy any explicitly selected PNG textures that weren't matched by key.
    for extra in extra_texture_paths {
        let src_path = Path::new(extra.trim());
        if !src_path.is_file() {
            continue;
        }
        let stem = sanitize_asset_stem(extra, id);
        if copied_stems.contains(&stem) {
            continue;
        }
        let dst_png = tex_dir.join(format!("{}.png", stem));
        copy_png_checked(src_path, &dst_png)?;
        written.push(dst_png.to_string_lossy().to_string());
        copied_stems.insert(stem);
        if !primary_tex_written && !primary_tex_dst.is_file() {
            let _ = copy_png_checked(src_path, &primary_tex_dst);
            primary_tex_written = true;
        }
    }

    merge_display_into_model(&mut json_val, display);
    write_json_pretty(&model_dst, &json_val)?;
    written.push(model_dst.to_string_lossy().to_string());

    // Ensure a thumbnail texture exists at textures/<kind>/<id>.png for sidebar lists.
    if !primary_tex_dst.is_file() {
        write_texture_png(&primary_tex_dst, id, kind, None, None)?;
        written.push(primary_tex_dst.to_string_lossy().to_string());
    }

    Ok(())
}

fn rewrite_mtl_and_copy_textures(
    mtl_text: &str,
    mod_id: &str,
    sub: &str,
    base_dirs: &[PathBuf],
    extra_texture_paths: &[String],
    tex_dir: &Path,
    fallback_stem: &str,
    written: &mut Vec<String>,
) -> Result<(String, Option<PathBuf>), String> {
    let mut out_lines = Vec::new();
    let mut first_tex: Option<PathBuf> = None;

    for line in mtl_text.lines() {
        let trimmed = line.trim();
        let lower = trimmed.to_ascii_lowercase();
        if let Some(rest) = if lower.starts_with("map_kd ") {
            Some(trimmed[7..].trim())
        } else {
            None
        } {
            // Preserve optional MTL flags before the path if any (take last non-empty token if flags start with '-')
            let tex_ref = if rest.starts_with('-') {
                rest.split_whitespace().last().unwrap_or(rest)
            } else {
                rest
            };
            let clean_ref = tex_ref.trim_matches('"');
            let stem = sanitize_asset_stem(clean_ref, fallback_stem);
            if let Some(src_png) =
                resolve_candidate_png(clean_ref, base_dirs, extra_texture_paths, tex_dir)
            {
                let dst_png = tex_dir.join(format!("{}.png", stem));
                copy_png_checked(&src_png, &dst_png)?;
                written.push(dst_png.to_string_lossy().to_string());
                if first_tex.is_none() {
                    first_tex = Some(src_png);
                }
            }
            out_lines.push(format!("map_Kd {}:{}/{}", mod_id, sub, stem));
        } else {
            out_lines.push(line.to_string());
        }
    }

    let mut result = out_lines.join("\n");
    if !result.ends_with('\n') {
        result.push('\n');
    }
    Ok((result, first_tex))
}

fn find_mtllib_in_obj(obj_text: &str) -> Option<String> {
    for line in obj_text.lines() {
        let trimmed = line.trim();
        if trimmed.to_ascii_lowercase().starts_with("mtllib ") {
            let val = trimmed[7..].trim().trim_matches('"');
            if !val.is_empty() {
                return Some(val.to_string());
            }
        }
    }
    None
}

fn rewrite_obj_mtllib(obj_text: &str, mtl_filename: &str) -> String {
    let mut found = false;
    let mut lines: Vec<String> = obj_text
        .lines()
        .map(|line| {
            let trimmed = line.trim();
            if trimmed.to_ascii_lowercase().starts_with("mtllib ") {
                found = true;
                format!("mtllib {}", mtl_filename)
            } else {
                line.to_string()
            }
        })
        .collect();
    if !found {
        lines.insert(0, format!("mtllib {}", mtl_filename));
    }
    let mut out = lines.join("\n");
    if !out.ends_with('\n') {
        out.push('\n');
    }
    out
}

fn import_blender_obj_model(
    ctx: &ProjectContext,
    kind: ModElementKind,
    id: &str,
    obj_source_path: Option<&str>,
    mtl_source_path: Option<&str>,
    extra_texture_paths: &[String],
    display: Option<&ModelDisplayTransforms>,
    written: &mut Vec<String>,
) -> Result<(), String> {
    let assets = assets_root(ctx);
    let sub = kind_subdir(&kind);
    let models_dir = assets.join("models").join(sub);
    let tex_dir = assets.join("textures").join(sub);
    let model_json_dst = models_dir.join(format!("{}.json", id));
    let obj_dst = models_dir.join(format!("{}.obj", id));
    let mtl_dst = models_dir.join(format!("{}.mtl", id));
    let primary_tex_dst = tex_dir.join(format!("{}.png", id));

    let has_new_obj = obj_source_path
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .is_some();

    let mut base_dirs: Vec<PathBuf> = Vec::new();
    let obj_text = if let Some(src_str) = obj_source_path.map(str::trim).filter(|s| !s.is_empty()) {
        let src_path = Path::new(src_str);
        if let Some(p) = src_path.parent() {
            base_dirs.push(p.to_path_buf());
        }
        fs::read_to_string(src_path)
            .map_err(|e| format!("Failed to read OBJ file {:?}: {}", src_path, e))?
    } else if obj_dst.is_file() {
        base_dirs.push(models_dir.clone());
        fs::read_to_string(&obj_dst)
            .map_err(|e| format!("Failed to read existing OBJ file {:?}: {}", obj_dst, e))?
    } else {
        return Err("Please choose a Blender .obj model file".to_string());
    };

    // Resolve MTL source path (explicit pick > mtllib relative to obj > existing destination).
    let explicit_mtl = mtl_source_path
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(PathBuf::from);
    let resolved_mtl_src: Option<PathBuf> = if let Some(p) = explicit_mtl {
        if p.is_file() {
            if let Some(parent) = p.parent() {
                if !base_dirs.iter().any(|d| d == parent) {
                    base_dirs.insert(0, parent.to_path_buf());
                }
            }
            Some(p)
        } else {
            return Err(format!("MTL file not found: {:?}", p));
        }
    } else if has_new_obj {
        find_mtllib_in_obj(&obj_text).and_then(|mtl_name| {
            base_dirs
                .iter()
                .map(|d| d.join(&mtl_name))
                .find(|candidate| candidate.is_file())
        })
    } else if mtl_dst.is_file() {
        Some(mtl_dst.clone())
    } else {
        None
    };

    let mut first_tex: Option<PathBuf> = None;
    let final_obj_text = if let Some(mtl_src) = resolved_mtl_src {
        let raw_mtl = fs::read_to_string(&mtl_src)
            .map_err(|e| format!("Failed to read MTL file {:?}: {}", mtl_src, e))?;
        let (rewritten_mtl, matched_tex) = rewrite_mtl_and_copy_textures(
            &raw_mtl,
            &ctx.mod_id,
            sub,
            &base_dirs,
            extra_texture_paths,
            &tex_dir,
            id,
            written,
        )?;
        first_tex = matched_tex;
        copy_text_file(&mtl_src, &mtl_dst, &rewritten_mtl)?;
        written.push(mtl_dst.to_string_lossy().to_string());
        rewrite_obj_mtllib(&obj_text, &format!("{}.mtl", id))
    } else {
        obj_text
    };

    // Copy any explicitly provided PNG files as well.
    for extra in extra_texture_paths {
        let p = Path::new(extra.trim());
        if !p.is_file() {
            continue;
        }
        let stem = sanitize_asset_stem(extra, id);
        let dst = tex_dir.join(format!("{}.png", stem));
        copy_png_checked(p, &dst)?;
        written.push(dst.to_string_lossy().to_string());
        if first_tex.is_none() {
            first_tex = Some(p.to_path_buf());
        }
    }

    copy_text_file(Path::new(""), &obj_dst, &final_obj_text)?;
    written.push(obj_dst.to_string_lossy().to_string());

    // Ensure thumbnail PNG exists for sidebar list.
    if !primary_tex_dst.is_file() {
        if let Some(ref tex_src) = first_tex {
            let _ = copy_png_checked(tex_src, &primary_tex_dst);
            written.push(primary_tex_dst.to_string_lossy().to_string());
        } else {
            write_texture_png(&primary_tex_dst, id, kind, None, None)?;
            written.push(primary_tex_dst.to_string_lossy().to_string());
        }
    }

    // Generate Forge 1.20.1 OBJ loader JSON.
    let mut model_json = serde_json::json!({
        "loader": "forge:obj",
        "model": format!("{}:models/{}/{}.obj", ctx.mod_id, sub, id),
        "flip_v": true
    });
    merge_display_into_model(&mut model_json, display);
    write_json_pretty(&model_json_dst, &model_json)?;
    written.push(model_json_dst.to_string_lossy().to_string());

    Ok(())
}

/// Reusable helper for items (and M2.5-2 ranged/throwable weapons) to write
/// `2d_png`, `blockbench_json`, or `blender_obj` model JSON and copy assets.
pub(crate) fn apply_item_model_asset(
    ctx: &ProjectContext,
    id: &str,
    params: &ItemModelAssetParams<'_>,
    written: &mut Vec<String>,
) -> Result<(), String> {
    let assets = assets_root(ctx);
    match params.model_format {
        "blockbench_json" => import_blockbench_json_model(
            ctx,
            ModElementKind::Item,
            id,
            params.model_source_path,
            params.extra_texture_paths,
            params.display,
            written,
        ),
        "blender_obj" => import_blender_obj_model(
            ctx,
            ModElementKind::Item,
            id,
            params.obj_source_path,
            params.mtl_source_path,
            params.extra_texture_paths,
            params.display,
            written,
        ),
        _ => {
            let model_path = assets.join("models/item").join(format!("{}.json", id));
            let model_parent = if params.is_tool {
                "minecraft:item/handheld"
            } else {
                "minecraft:item/generated"
            };
            let mut model_json = serde_json::json!({
                "parent": model_parent,
                "textures": {
                    "layer0": format!("{}:item/{}", ctx.mod_id, id)
                }
            });
            merge_display_into_model(&mut model_json, params.display);
            write_json_pretty(&model_path, &model_json)?;
            written.push(model_path.to_string_lossy().to_string());

            let tex_path = assets.join("textures/item").join(format!("{}.png", id));
            write_texture_png(
                &tex_path,
                id,
                ModElementKind::Item,
                params.texture_source_path,
                params.texture_base64,
            )?;
            written.push(tex_path.to_string_lossy().to_string());
            Ok(())
        }
    }
}

pub(crate) struct BlockModelAssetParams<'a> {
    pub(crate) model_format: &'a str,
    pub(crate) texture_source_path: Option<&'a str>,
    pub(crate) texture_base64: Option<&'a str>,
    pub(crate) face_textures: Option<&'a BlockFaceTextures>,
    pub(crate) model_source_path: Option<&'a str>,
    pub(crate) obj_source_path: Option<&'a str>,
    pub(crate) mtl_source_path: Option<&'a str>,
    pub(crate) extra_texture_paths: &'a [String],
    pub(crate) display: Option<&'a ModelDisplayTransforms>,
}

pub(crate) fn apply_block_model_asset(
    ctx: &ProjectContext,
    id: &str,
    params: &BlockModelAssetParams<'_>,
    written: &mut Vec<String>,
) -> Result<(), String> {
    let assets = assets_root(ctx);
    let block_model_path = assets.join("models/block").join(format!("{}.json", id));
    let item_model_path = assets.join("models/item").join(format!("{}.json", id));
    let blockstate_path = assets.join("blockstates").join(format!("{}.json", id));
    let tex_dir = assets.join("textures/block");

    match params.model_format {
        "cube_faces" => {
            let faces = params.face_textures;
            let primary_tex_path = tex_dir.join(format!("{}.png", id));
            let get_face = |dir: &str| -> Option<&FaceTextureInput> {
                let f = faces?;
                match dir {
                    "up" => f.up.as_ref(),
                    "down" => f.down.as_ref(),
                    "north" => f.north.as_ref(),
                    "south" => f.south.as_ref(),
                    "east" => f.east.as_ref(),
                    "west" => f.west.as_ref(),
                    _ => None,
                }
            };

            let mut textures_obj = Map::new();
            for &dir in FACE_DIRS {
                let face_tex_path = tex_dir.join(format!("{}_{}.png", id, dir));
                let input = get_face(dir);
                let has_new = input
                    .and_then(|i| {
                        i.source_path
                            .as_deref()
                            .filter(|s| !s.trim().is_empty())
                            .or_else(|| i.base64_data.as_deref().filter(|s| !s.trim().is_empty()))
                    })
                    .is_some();

                if has_new {
                    write_texture_png(
                        &face_tex_path,
                        &format!("{}_{}", id, dir),
                        ModElementKind::Block,
                        input.and_then(|i| i.source_path.as_deref()),
                        input.and_then(|i| i.base64_data.as_deref()),
                    )?;
                } else if !face_tex_path.is_file() {
                    if primary_tex_path.is_file() {
                        let _ = copy_png_checked(&primary_tex_path, &face_tex_path);
                    } else {
                        write_texture_png(
                            &face_tex_path,
                            id,
                            ModElementKind::Block,
                            params.texture_source_path,
                            params.texture_base64,
                        )?;
                    }
                }
                written.push(face_tex_path.to_string_lossy().to_string());
                textures_obj.insert(
                    dir.to_string(),
                    Value::String(format!("{}:block/{}_{}", ctx.mod_id, id, dir)),
                );
            }

            textures_obj.insert(
                "particle".to_string(),
                Value::String(format!("{}:block/{}_north", ctx.mod_id, id)),
            );

            let north_path = tex_dir.join(format!("{}_north.png", id));
            if !primary_tex_path.is_file() && north_path.is_file() {
                let _ = copy_png_checked(&north_path, &primary_tex_path);
                written.push(primary_tex_path.to_string_lossy().to_string());
            }

            let mut model_json = serde_json::json!({
                "parent": "minecraft:block/cube",
                "textures": Value::Object(textures_obj),
            });
            merge_display_into_model(&mut model_json, params.display);
            write_json_pretty(&block_model_path, &model_json)?;
            written.push(block_model_path.to_string_lossy().to_string());
        }
        "blockbench_json" => {
            import_blockbench_json_model(
                ctx,
                ModElementKind::Block,
                id,
                params.model_source_path,
                params.extra_texture_paths,
                params.display,
                written,
            )?;
        }
        "blender_obj" => {
            import_blender_obj_model(
                ctx,
                ModElementKind::Block,
                id,
                params.obj_source_path,
                params.mtl_source_path,
                params.extra_texture_paths,
                params.display,
                written,
            )?;
        }
        _ => {
            let mut model_json = serde_json::json!({
                "parent": "minecraft:block/cube_all",
                "textures": {
                    "all": format!("{}:block/{}", ctx.mod_id, id)
                }
            });
            merge_display_into_model(&mut model_json, params.display);
            write_json_pretty(&block_model_path, &model_json)?;
            written.push(block_model_path.to_string_lossy().to_string());

            let tex_path = tex_dir.join(format!("{}.png", id));
            write_texture_png(
                &tex_path,
                id,
                ModElementKind::Block,
                params.texture_source_path,
                params.texture_base64,
            )?;
            written.push(tex_path.to_string_lossy().to_string());
        }
    }

    let mut item_model_json = serde_json::json!({
        "parent": format!("{}:block/{}", ctx.mod_id, id)
    });
    merge_display_into_model(&mut item_model_json, params.display);
    write_json_pretty(&item_model_path, &item_model_json)?;
    written.push(item_model_path.to_string_lossy().to_string());

    write_json_pretty(
        &blockstate_path,
        &serde_json::json!({
            "variants": {
                "": {
                    "model": format!("{}:block/{}", ctx.mod_id, id)
                }
            }
        }),
    )?;
    written.push(blockstate_path.to_string_lossy().to_string());

    Ok(())
}

pub(crate) fn read_model_meta(
    ctx: &ProjectContext,
    kind: ModElementKind,
    id: &str,
) -> ParsedModelMeta {
    let assets = assets_root(ctx);
    let sub = kind_subdir(&kind);
    let model_path = assets.join("models").join(sub).join(format!("{}.json", id));
    let default_fmt = match kind {
        ModElementKind::Item => "2d_png",
        ModElementKind::Block => "cube_all",
    };

    let Ok(raw) = fs::read_to_string(&model_path) else {
        return ParsedModelMeta {
            model_format: default_fmt.to_string(),
            display: None,
            obj_model_path: None,
            mtl_model_path: None,
            face_texture_urls: None,
        };
    };
    let Ok(val) = serde_json::from_str::<Value>(&raw) else {
        return ParsedModelMeta {
            model_format: default_fmt.to_string(),
            display: None,
            obj_model_path: None,
            mtl_model_path: None,
            face_texture_urls: None,
        };
    };

    let display = val
        .get("display")
        .and_then(|d| serde_json::from_value::<ModelDisplayTransforms>(d.clone()).ok());

    let loader = val
        .get("loader")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_ascii_lowercase();

    if loader == "forge:obj" {
        let obj_path = assets.join("models").join(sub).join(format!("{}.obj", id));
        let mtl_path = assets.join("models").join(sub).join(format!("{}.mtl", id));
        return ParsedModelMeta {
            model_format: "blender_obj".to_string(),
            display,
            obj_model_path: if obj_path.is_file() {
                Some(obj_path.to_string_lossy().to_string())
            } else {
                None
            },
            mtl_model_path: if mtl_path.is_file() {
                Some(mtl_path.to_string_lossy().to_string())
            } else {
                None
            },
            face_texture_urls: None,
        };
    }

    let parent = val
        .get("parent")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_ascii_lowercase();
    let parent_path = parent.split_once(':').map(|(_, r)| r).unwrap_or(&parent);

    if kind == ModElementKind::Block && parent_path == "block/cube" {
        let mut urls = HashMap::new();
        for &dir in FACE_DIRS {
            let face_tex_ref = val
                .get("textures")
                .and_then(|t| t.get(dir))
                .and_then(Value::as_str);
            let candidate = if let Some(ref_str) = face_tex_ref {
                let rel = ref_str.split_once(':').map(|(_, r)| r).unwrap_or(ref_str);
                assets.join("textures").join(format!("{}.png", rel))
            } else {
                assets
                    .join("textures/block")
                    .join(format!("{}_{}.png", id, dir))
            };
            if let Some(url) = read_texture_data_url(&candidate) {
                urls.insert(dir.to_string(), url);
            }
        }
        return ParsedModelMeta {
            model_format: "cube_faces".to_string(),
            display,
            obj_model_path: None,
            mtl_model_path: None,
            face_texture_urls: if urls.is_empty() { None } else { Some(urls) },
        };
    }

    let has_elements = val
        .get("elements")
        .and_then(Value::as_array)
        .map(|a| !a.is_empty())
        .unwrap_or(false);

    if has_elements {
        return ParsedModelMeta {
            model_format: "blockbench_json".to_string(),
            display,
            obj_model_path: None,
            mtl_model_path: None,
            face_texture_urls: None,
        };
    }

    ParsedModelMeta {
        model_format: default_fmt.to_string(),
        display,
        obj_model_path: None,
        mtl_model_path: None,
        face_texture_urls: None,
    }
}

// --- Forge 1.20.1 Hold-Pose Item Subclass Codegen ---

pub(crate) fn item_hold_pose_class_name(id: &str) -> String {
    format!("{}Item", to_pascal_case(id))
}

pub(crate) fn resolve_item_hold_pose_paths(
    ctx: &ProjectContext,
    id: &str,
) -> Result<(String, String, PathBuf), String> {
    let raw_main = fs::read_to_string(&ctx.main_file)
        .map_err(|e| format!("Failed to read main mod class {:?}: {}", ctx.main_file, e))?;
    let pkg = extract_package_name(&raw_main, &ctx.main_file, &ctx.root);
    let pkg_dir = ctx
        .main_file
        .parent()
        .ok_or_else(|| "Could not determine mod package directory".to_string())?;
    let class_name = item_hold_pose_class_name(id);
    let fqcn = format!("{}.item.{}", pkg, class_name);
    let file_path = pkg_dir.join("item").join(format!("{}.java", class_name));
    Ok((pkg, fqcn, file_path))
}

fn build_hold_pose_body(hold_pose: &str) -> String {
    let safe_pose = if hold_pose == "two_hand" {
        "two_hand"
    } else {
        "one_hand"
    };
    format!("    private static final String HOLD_POSE = \"{safe_pose}\";")
}

fn build_hold_pose_item_template(
    pkg: &str,
    class_name: &str,
    base_class: &str,
    is_tool: bool,
) -> String {
    let base_import = if is_tool {
        format!("import net.minecraft.world.item.{base_class};\nimport net.minecraft.world.item.Tier;\n")
    } else {
        String::new()
    };
    let ctor = if is_tool {
        let dmg_type = match base_class {
            "AxeItem" | "ShovelItem" => "float",
            _ => "int",
        };
        format!(
            "    public {class_name}(Tier tier, {dmg_type} attackDamageModifier, float attackSpeedModifier, Properties properties) {{\n        super(tier, attackDamageModifier, attackSpeedModifier, properties);\n    }}"
        )
    } else {
        format!(
            "    public {class_name}(Properties properties) {{\n        super(properties);\n    }}"
        )
    };

    format!(
        "package {pkg}.item;\n\
\n\
import java.util.function.Consumer;\n\
import net.minecraft.client.model.HumanoidModel;\n\
import net.minecraft.world.InteractionHand;\n\
import net.minecraft.world.entity.LivingEntity;\n\
import net.minecraft.world.item.Item;\n\
import net.minecraft.world.item.ItemStack;\n\
{base_import}import net.minecraftforge.client.extensions.common.IClientItemExtensions;\n\
\n\
public class {class_name} extends {base_class} {{\n\
    {MARKER_HOLD_POSE_START}\n\
    {MARKER_HOLD_POSE_END}\n\
\n\
{ctor}\n\
\n\
    @Override\n\
    public void initializeClient(Consumer<IClientItemExtensions> consumer) {{\n\
        consumer.accept(new IClientItemExtensions() {{\n\
            @Override\n\
            public HumanoidModel.ArmPose getArmPose(LivingEntity entity, InteractionHand hand, ItemStack stack) {{\n\
                return \"two_hand\".equals(HOLD_POSE)\n\
                        ? HumanoidModel.ArmPose.CROSSBOW_HOLD\n\
                        : HumanoidModel.ArmPose.ITEM;\n\
            }}\n\
        }});\n\
    }}\n\
}}\n"
    )
}

pub(crate) fn sync_item_hold_pose_class(
    ctx: &ProjectContext,
    id: &str,
    hold_pose: &str,
    base_class: &str,
    is_tool: bool,
) -> Result<(String, PathBuf), String> {
    let (pkg, fqcn, file_path) = resolve_item_hold_pose_paths(ctx, id)?;
    let class_name = item_hold_pose_class_name(id);
    let (eol, mut src) = if file_path.is_file() {
        let raw = fs::read_to_string(&file_path)
            .map_err(|e| format!("Failed to read item subclass {:?}: {}", file_path, e))?;
        (detect_line_ending(&raw), normalize_lf(&raw))
    } else {
        (
            "\n",
            build_hold_pose_item_template(&pkg, &class_name, base_class, is_tool),
        )
    };

    let body = build_hold_pose_body(hold_pose);
    replace_marker_body(&mut src, MARKER_HOLD_POSE_START, MARKER_HOLD_POSE_END, &body)?;
    write_java_file(&file_path, &restore_line_ending(src, eol))?;
    Ok((fqcn, file_path))
}

pub(crate) fn read_item_hold_pose(ctx: &ProjectContext, id: &str) -> String {
    let Ok((_, _, file_path)) = resolve_item_hold_pose_paths(ctx, id) else {
        return "one_hand".to_string();
    };
    let Ok(raw) = fs::read_to_string(&file_path) else {
        return "one_hand".to_string();
    };
    if raw.contains("HOLD_POSE = \"two_hand\"") {
        "two_hand".to_string()
    } else {
        "one_hand".to_string()
    }
}

pub(crate) fn remove_item_hold_pose_class(ctx: &ProjectContext, id: &str) -> Option<String> {
    let Ok((_, fqcn, file_path)) = resolve_item_hold_pose_paths(ctx, id) else {
        return None;
    };
    if file_path.is_file() {
        let _ = fs::remove_file(&file_path);
    }
    Some(fqcn)
}

// --- Preview Asset Loading Tauri Commands ---

#[tauri::command]
pub fn read_binary_png_data_url(path: String) -> Result<String, String> {
    let p = Path::new(path.trim());
    let bytes = fs::read(p).map_err(|e| format!("Failed to read PNG {:?}: {}", p, e))?;
    if bytes.len() < 8 || &bytes[..8] != PNG_MAGIC {
        return Err(format!("Selected file is not a valid PNG image: {:?}", p));
    }
    Ok(format!("data:image/png;base64,{}", base64_encode(&bytes)))
}

fn find_assets_root_from_path(path: &Path) -> Option<(PathBuf, String)> {
    let norm = path.to_string_lossy().replace('\\', "/");
    let idx = norm.rfind("/assets/")?;
    let after = &norm[idx + "/assets/".len()..];
    let mod_id = after.split('/').next()?.to_string();
    if mod_id.is_empty() {
        return None;
    }
    let root = format!("{}/assets/{}", &norm[..idx], mod_id);
    Some((PathBuf::from(root), mod_id))
}

#[tauri::command]
pub fn load_obj_asset_bundle(
    obj_path: String,
    mtl_path: Option<String>,
    extra_texture_paths: Option<Vec<String>>,
) -> Result<ObjAssetBundle, String> {
    let obj_p = PathBuf::from(obj_path.trim());
    if !obj_p.is_file() {
        return Err(format!("OBJ file does not exist: {}", obj_path));
    }
    let obj_text = fs::read_to_string(&obj_p)
        .map_err(|e| format!("Failed to read OBJ file {:?}: {}", obj_p, e))?;

    let mut search_dirs = Vec::new();
    if let Some(parent) = obj_p.parent() {
        search_dirs.push(parent.to_path_buf());
    }

    let resolved_mtl_path: Option<PathBuf> = mtl_path
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(PathBuf::from)
        .filter(|p| p.is_file())
        .or_else(|| {
            find_mtllib_in_obj(&obj_text).and_then(|name| {
                search_dirs
                    .iter()
                    .map(|d| d.join(&name))
                    .find(|c| c.is_file())
            })
        })
        .or_else(|| {
            let sibling = obj_p.with_extension("mtl");
            if sibling.is_file() {
                Some(sibling)
            } else {
                None
            }
        });

    let mut mtl_text = None;
    let mut textures = HashMap::new();
    let extras = extra_texture_paths.unwrap_or_default();
    let assets_info = find_assets_root_from_path(&obj_p);
    let fallback_tex_dir = assets_info
        .as_ref()
        .map(|(root, _)| root.join("textures/item"))
        .unwrap_or_else(|| obj_p.parent().map(Path::to_path_buf).unwrap_or_default());

    let register_tex = |map: &mut HashMap<String, String>, key: &str, data_url: &str| {
        map.insert(key.to_string(), data_url.to_string());
        let norm = key.replace('\\', "/");
        if let Some(fname) = norm.rsplit('/').next() {
            map.entry(fname.to_string())
                .or_insert_with(|| data_url.to_string());
            let stem = fname.strip_suffix(".png").unwrap_or(fname);
            map.entry(stem.to_string())
                .or_insert_with(|| data_url.to_string());
        }
    };

    if let Some(ref mp) = resolved_mtl_path {
        if let Some(parent) = mp.parent() {
            if !search_dirs.iter().any(|d| d == parent) {
                search_dirs.insert(0, parent.to_path_buf());
            }
        }
        if let Ok(raw_mtl) = fs::read_to_string(mp) {
            for line in raw_mtl.lines() {
                let trimmed = line.trim();
                if trimmed.to_ascii_lowercase().starts_with("map_kd ") {
                    let rest = trimmed[7..].trim();
                    let tex_ref = if rest.starts_with('-') {
                        rest.split_whitespace().last().unwrap_or(rest)
                    } else {
                        rest
                    }
                    .trim_matches('"');

                    // Resolve resource location inside assets/<modid>/textures/
                    let mut found: Option<PathBuf> = None;
                    if let Some((ref root, _)) = assets_info {
                        if let Some((_, rel)) = tex_ref.split_once(':') {
                            let rel_png = if rel.to_ascii_lowercase().ends_with(".png") {
                                rel.to_string()
                            } else {
                                format!("{}.png", rel)
                            };
                            let candidate = root.join("textures").join(&rel_png);
                            if candidate.is_file() {
                                found = Some(candidate);
                            }
                        }
                    }
                    if found.is_none() {
                        found = resolve_candidate_png(
                            tex_ref,
                            &search_dirs,
                            &extras,
                            &fallback_tex_dir,
                        );
                    }
                    if let Some(png_path) = found {
                        if let Some(url) = read_texture_data_url(&png_path) {
                            register_tex(&mut textures, tex_ref, &url);
                        }
                    }
                }
            }
            mtl_text = Some(raw_mtl);
        }
    }

    for extra in &extras {
        let p = Path::new(extra.trim());
        if p.is_file() {
            if let Some(url) = read_texture_data_url(p) {
                let fname = p.file_name().and_then(|n| n.to_str()).unwrap_or(extra);
                register_tex(&mut textures, fname, &url);
            }
        }
    }

    Ok(ObjAssetBundle {
        obj_text,
        obj_path: obj_p.to_string_lossy().to_string(),
        mtl_text,
        mtl_path: resolved_mtl_path.map(|p| p.to_string_lossy().to_string()),
        textures,
    })
}

#[tauri::command]
pub fn inspect_model_textures(
    model_json_path: String,
    extra_texture_paths: Option<Vec<String>>,
) -> Result<HashMap<String, String>, String> {
    let model_p = PathBuf::from(model_json_path.trim());
    if !model_p.is_file() {
        return Ok(HashMap::new());
    }
    let raw = fs::read_to_string(&model_p)
        .map_err(|e| format!("Failed to read model JSON {:?}: {}", model_p, e))?;
    let Ok(val) = serde_json::from_str::<Value>(&raw) else {
        return Ok(HashMap::new());
    };

    let mut base_dirs = Vec::new();
    if let Some(parent) = model_p.parent() {
        base_dirs.push(parent.to_path_buf());
    }
    let assets_info = find_assets_root_from_path(&model_p);
    let fallback_tex_dir = assets_info
        .as_ref()
        .map(|(root, _)| root.join("textures/block"))
        .unwrap_or_default();
    let extras = extra_texture_paths.unwrap_or_default();
    let mut result = HashMap::new();

    if let Some(Value::Object(textures)) = val.get("textures") {
        for tex_val in textures.values() {
            let Some(ref_str) = tex_val.as_str() else {
                continue;
            };
            let trimmed = ref_str.trim();
            if trimmed.is_empty() || trimmed.starts_with('#') {
                continue;
            }
            let mut found = None;
            if let Some((ref root, _)) = assets_info {
                if let Some((ns, rel)) = trimmed.split_once(':') {
                    if ns != "minecraft" {
                        let rel_png = if rel.to_ascii_lowercase().ends_with(".png") {
                            rel.to_string()
                        } else {
                            format!("{}.png", rel)
                        };
                        let c = root.join("textures").join(rel_png);
                        if c.is_file() {
                            found = Some(c);
                        }
                    }
                }
            }
            if found.is_none() {
                found = resolve_candidate_png(trimmed, &base_dirs, &extras, &fallback_tex_dir);
            }
            if let Some(png_path) = found {
                if let Some(url) = read_texture_data_url(&png_path) {
                    result.insert(trimmed.to_string(), url.clone());
                    let rel = trimmed
                        .split_once(':')
                        .map(|(_, r)| r)
                        .unwrap_or(trimmed);
                    result.insert(rel.to_string(), url.clone());
                    if let Some(stem) = rel.rsplit('/').next() {
                        result.insert(stem.to_string(), url);
                    }
                }
            }
        }
    }

    for extra in &extras {
        let p = Path::new(extra.trim());
        if p.is_file() {
            if let Some(url) = read_texture_data_url(p) {
                let stem = sanitize_asset_stem(extra, "tex");
                result.insert(stem.clone(), url.clone());
                if let Some(fname) = p.file_name().and_then(|n| n.to_str()) {
                    result.insert(fname.to_string(), url);
                }
            }
        }
    }

    Ok(result)
}
