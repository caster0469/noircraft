use crate::mod_elements::{
    assets_root, merge_lang_key, read_texture_data_url, remove_lang_key, resolve_project_context,
    validate_element_id, write_json_pretty, write_texture_png, ModElementKind, ProjectContext,
};
use crate::projectile_codegen::{
    remove_projectile_java_files, resolve_projectile_java_paths, sync_projectile_java_files,
    ProjectileJavaPaths,
};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::fs;
use std::path::PathBuf;

const VALID_MODES: &[&str] = &["throwable", "ranged"];
const VALID_HOLD_POSES: &[&str] = &["one_hand", "two_hand"];
const VALID_MODEL_SOURCES: &[&str] = &["2d", "blockbench", "blender_obj"];

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectileSpec {
    pub id: String,
    #[serde(default)]
    pub name_ja: String,
    #[serde(default)]
    pub name_en: String,
    #[serde(default = "default_mode")]
    pub mode: String,
    #[serde(default = "default_hold_pose")]
    pub hold_pose: String,
    #[serde(default = "default_model_source")]
    pub model_source: String,
    #[serde(default = "default_muzzle_offset")]
    pub muzzle_offset: [f32; 3],
    #[serde(default = "default_damage")]
    pub damage: f32,
    #[serde(default = "default_max_range")]
    pub max_range: f32,
    #[serde(default = "default_velocity")]
    pub velocity: f32,
    #[serde(default = "default_spread")]
    pub spread_degrees: f32,
    #[serde(default = "default_true")]
    pub gravity: bool,
    #[serde(default = "default_cooldown")]
    pub cooldown_ticks: u32,
    #[serde(default = "default_pellet_count")]
    pub pellet_count: u32,
    #[serde(default = "default_true")]
    pub consume_on_use: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub ammo_item_id: Option<String>,
    #[serde(default)]
    pub explosion_power: f32,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub texture_source_path: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub texture_base64: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModProjectileEntry {
    pub id: String,
    pub name_ja: String,
    pub name_en: String,
    pub mode: String,
    pub hold_pose: String,
    pub model_source: String,
    pub muzzle_offset: [f32; 3],
    pub damage: f32,
    pub max_range: f32,
    pub velocity: f32,
    pub spread_degrees: f32,
    pub gravity: bool,
    pub cooldown_ticks: u32,
    pub pellet_count: u32,
    pub consume_on_use: bool,
    pub ammo_item_id: Option<String>,
    pub explosion_power: f32,
    pub file_path: String,
    pub model_path: String,
    pub texture_path: String,
    pub texture_data_url: Option<String>,
    pub class_name: String,
    pub mod_entities_path: String,
    pub mod_items_path: String,
    pub entity_class_path: String,
    pub weapon_class_path: String,
    pub managed: bool,
    pub raw_json: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModProjectilesResult {
    pub mod_id: String,
    pub specs_dir: String,
    pub projectiles: Vec<ModProjectileEntry>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertProjectileResult {
    pub id: String,
    pub file_path: String,
    pub model_path: String,
    pub texture_path: String,
    pub texture_data_url: Option<String>,
    pub json: String,
    pub class_name: String,
    pub mod_entities_path: String,
    pub mod_items_path: String,
    pub entity_class_path: String,
    pub weapon_class_path: String,
    pub written_files: Vec<String>,
}

fn default_mode() -> String {
    "ranged".to_string()
}

fn default_hold_pose() -> String {
    "two_hand".to_string()
}

fn default_model_source() -> String {
    "2d".to_string()
}

fn default_muzzle_offset() -> [f32; 3] {
    [0.0, 0.0, 0.5]
}

fn default_damage() -> f32 {
    4.0
}

fn default_max_range() -> f32 {
    48.0
}

fn default_velocity() -> f32 {
    1.8
}

fn default_spread() -> f32 {
    2.5
}

fn default_true() -> bool {
    true
}

fn default_cooldown() -> u32 {
    10
}

fn default_pellet_count() -> u32 {
    1
}

fn specs_dir_path(ctx: &ProjectContext) -> PathBuf {
    assets_root(ctx).join("projectiles")
}

fn clamp_finite(value: f32, min: f32, max: f32, fallback: f32) -> f32 {
    if value.is_finite() {
        value.clamp(min, max)
    } else {
        fallback
    }
}

fn normalize_spec(spec: &ProjectileSpec, id: &str) -> Result<(Value, ProjectileSpec), String> {
    let mode = spec.mode.trim().to_ascii_lowercase();
    if !VALID_MODES.contains(&mode.as_str()) {
        return Err(format!("Unsupported projectile mode: {}", spec.mode));
    }

    let hold_pose = spec.hold_pose.trim().to_ascii_lowercase();
    let hold_pose = if VALID_HOLD_POSES.contains(&hold_pose.as_str()) {
        hold_pose
    } else {
        default_hold_pose()
    };

    let model_source = spec.model_source.trim().to_ascii_lowercase();
    let model_source = if VALID_MODEL_SOURCES.contains(&model_source.as_str()) {
        model_source
    } else {
        default_model_source()
    };

    let name_en = if spec.name_en.trim().is_empty() {
        if spec.name_ja.trim().is_empty() {
            id.to_string()
        } else {
            spec.name_ja.trim().to_string()
        }
    } else {
        spec.name_en.trim().to_string()
    };
    let name_ja = if spec.name_ja.trim().is_empty() {
        name_en.clone()
    } else {
        spec.name_ja.trim().to_string()
    };

    let muzzle_offset = [
        clamp_finite(spec.muzzle_offset[0], -8.0, 8.0, 0.0),
        clamp_finite(spec.muzzle_offset[1], -8.0, 8.0, 0.0),
        clamp_finite(spec.muzzle_offset[2], -8.0, 8.0, 0.5),
    ];
    let damage = clamp_finite(spec.damage, 0.0, 1000.0, default_damage());
    let max_range = clamp_finite(spec.max_range, 1.0, 512.0, default_max_range());
    let velocity = clamp_finite(spec.velocity, 0.1, 10.0, default_velocity());
    let spread_degrees = clamp_finite(spec.spread_degrees, 0.0, 60.0, default_spread());
    let cooldown_ticks = spec.cooldown_ticks.min(1200);
    let pellet_count = spec.pellet_count.clamp(1, 32);
    let explosion_power = clamp_finite(spec.explosion_power, 0.0, 16.0, 0.0);

    let ammo_item_id = spec
        .ammo_item_id
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty() && *s != "infinite")
        .map(ToOwned::to_owned);

    let normalized = ProjectileSpec {
        id: id.to_string(),
        name_ja: name_ja.clone(),
        name_en: name_en.clone(),
        mode: mode.clone(),
        hold_pose: hold_pose.clone(),
        model_source: model_source.clone(),
        muzzle_offset,
        damage,
        max_range,
        velocity,
        spread_degrees,
        gravity: spec.gravity,
        cooldown_ticks,
        pellet_count,
        consume_on_use: spec.consume_on_use,
        ammo_item_id: ammo_item_id.clone(),
        explosion_power,
        texture_source_path: spec.texture_source_path.clone(),
        texture_base64: spec.texture_base64.clone(),
    };

    let mut root = Map::new();
    root.insert("id".to_string(), Value::String(id.to_string()));
    root.insert("nameJa".to_string(), Value::String(name_ja));
    root.insert("nameEn".to_string(), Value::String(name_en));
    root.insert("mode".to_string(), Value::String(mode));
    root.insert("holdPose".to_string(), Value::String(hold_pose));
    root.insert("modelSource".to_string(), Value::String(model_source));
    root.insert(
        "muzzleOffset".to_string(),
        serde_json::json!(muzzle_offset),
    );
    root.insert("damage".to_string(), serde_json::json!(damage));
    root.insert("maxRange".to_string(), serde_json::json!(max_range));
    root.insert("velocity".to_string(), serde_json::json!(velocity));
    root.insert(
        "spreadDegrees".to_string(),
        serde_json::json!(spread_degrees),
    );
    root.insert("gravity".to_string(), Value::Bool(spec.gravity));
    root.insert(
        "cooldownTicks".to_string(),
        Value::Number(cooldown_ticks.into()),
    );
    root.insert("pelletCount".to_string(), Value::Number(pellet_count.into()));
    root.insert("consumeOnUse".to_string(), Value::Bool(spec.consume_on_use));
    if let Some(ammo) = &ammo_item_id {
        root.insert("ammoItemId".to_string(), Value::String(ammo.clone()));
    }
    root.insert(
        "explosionPower".to_string(),
        serde_json::json!(explosion_power),
    );

    Ok((Value::Object(root), normalized))
}

fn parse_projectile_file(
    id: &str,
    file_path: &PathBuf,
    model_path: &PathBuf,
    texture_path: &PathBuf,
    java_paths: Option<&ProjectileJavaPaths>,
    raw_json: String,
) -> ModProjectileEntry {
    let file_path_str = file_path.to_string_lossy().to_string();
    let model_path_str = model_path.to_string_lossy().to_string();
    let texture_path_str = texture_path.to_string_lossy().to_string();
    let texture_data_url = read_texture_data_url(texture_path);

    let (class_name, mod_entities_path, mod_items_path, entity_class_path, weapon_class_path) =
        match java_paths {
            Some(p) => (
                p.class_name.clone(),
                p.mod_entities_path.to_string_lossy().to_string(),
                p.mod_items_path.to_string_lossy().to_string(),
                p.entity_path.to_string_lossy().to_string(),
                p.weapon_path.to_string_lossy().to_string(),
            ),
            None => (
                String::new(),
                String::new(),
                String::new(),
                String::new(),
                String::new(),
            ),
        };

    let Ok(parsed) = serde_json::from_str::<ProjectileSpec>(&raw_json) else {
        return ModProjectileEntry {
            id: id.to_string(),
            name_ja: id.to_string(),
            name_en: id.to_string(),
            mode: default_mode(),
            hold_pose: default_hold_pose(),
            model_source: default_model_source(),
            muzzle_offset: default_muzzle_offset(),
            damage: default_damage(),
            max_range: default_max_range(),
            velocity: default_velocity(),
            spread_degrees: default_spread(),
            gravity: true,
            cooldown_ticks: default_cooldown(),
            pellet_count: default_pellet_count(),
            consume_on_use: true,
            ammo_item_id: None,
            explosion_power: 0.0,
            file_path: file_path_str,
            model_path: model_path_str,
            texture_path: texture_path_str,
            texture_data_url,
            class_name,
            mod_entities_path,
            mod_items_path,
            entity_class_path,
            weapon_class_path,
            managed: false,
            raw_json,
        };
    };

    let Ok((_, clean)) = normalize_spec(&parsed, id) else {
        return ModProjectileEntry {
            id: id.to_string(),
            name_ja: parsed.name_ja,
            name_en: parsed.name_en,
            mode: parsed.mode,
            hold_pose: parsed.hold_pose,
            model_source: parsed.model_source,
            muzzle_offset: parsed.muzzle_offset,
            damage: parsed.damage,
            max_range: parsed.max_range,
            velocity: parsed.velocity,
            spread_degrees: parsed.spread_degrees,
            gravity: parsed.gravity,
            cooldown_ticks: parsed.cooldown_ticks,
            pellet_count: parsed.pellet_count,
            consume_on_use: parsed.consume_on_use,
            ammo_item_id: parsed.ammo_item_id,
            explosion_power: parsed.explosion_power,
            file_path: file_path_str,
            model_path: model_path_str,
            texture_path: texture_path_str,
            texture_data_url,
            class_name,
            mod_entities_path,
            mod_items_path,
            entity_class_path,
            weapon_class_path,
            managed: false,
            raw_json,
        };
    };

    ModProjectileEntry {
        id: clean.id,
        name_ja: clean.name_ja,
        name_en: clean.name_en,
        mode: clean.mode,
        hold_pose: clean.hold_pose,
        model_source: clean.model_source,
        muzzle_offset: clean.muzzle_offset,
        damage: clean.damage,
        max_range: clean.max_range,
        velocity: clean.velocity,
        spread_degrees: clean.spread_degrees,
        gravity: clean.gravity,
        cooldown_ticks: clean.cooldown_ticks,
        pellet_count: clean.pellet_count,
        consume_on_use: clean.consume_on_use,
        ammo_item_id: clean.ammo_item_id,
        explosion_power: clean.explosion_power,
        file_path: file_path_str,
        model_path: model_path_str,
        texture_path: texture_path_str,
        texture_data_url,
        class_name,
        mod_entities_path,
        mod_items_path,
        entity_class_path,
        weapon_class_path,
        managed: true,
        raw_json,
    }
}

#[tauri::command]
pub fn list_mod_projectiles(project_dir: String) -> Result<ModProjectilesResult, String> {
    let ctx = resolve_project_context(&project_dir)?;
    let dir = specs_dir_path(&ctx);
    let assets = assets_root(&ctx);
    let mut projectiles = Vec::new();

    if dir.is_dir() {
        let mut files: Vec<(String, PathBuf)> = Vec::new();
        let entries = fs::read_dir(&dir)
            .map_err(|e| format!("Failed to read projectiles directory {:?}: {}", dir, e))?;
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_file() && path.extension().and_then(|e| e.to_str()) == Some("json") {
                if let Some(stem) = path.file_stem().and_then(|s| s.to_str()) {
                    files.push((stem.to_string(), path));
                }
            }
        }
        files.sort_by(|a, b| a.0.cmp(&b.0));

        for (id, path) in files {
            let raw = fs::read_to_string(&path).unwrap_or_default();
            let model_path = assets.join("models/item").join(format!("{}.json", id));
            let texture_path = assets.join("textures/item").join(format!("{}.png", id));
            let java_paths = resolve_projectile_java_paths(&ctx, &id).ok();
            projectiles.push(parse_projectile_file(
                &id,
                &path,
                &model_path,
                &texture_path,
                java_paths.as_ref(),
                raw,
            ));
        }
    }

    Ok(ModProjectilesResult {
        mod_id: ctx.mod_id,
        specs_dir: dir.to_string_lossy().to_string(),
        projectiles,
    })
}

#[tauri::command]
pub fn upsert_mod_projectile(
    project_dir: String,
    spec: ProjectileSpec,
) -> Result<UpsertProjectileResult, String> {
    let ctx = resolve_project_context(&project_dir)?;
    let id = validate_element_id(&spec.id)?;
    let (json_val, normalized) = normalize_spec(&spec, &id)?;

    // Sync marker-protected Forge 1.20.1 Java files first so a missing marker fails cleanly.
    let java_res = sync_projectile_java_files(&ctx, &id, &normalized)?;

    let spec_path = specs_dir_path(&ctx).join(format!("{}.json", id));
    write_json_pretty(&spec_path, &json_val)?;

    let assets = assets_root(&ctx);
    let model_path = assets.join("models/item").join(format!("{}.json", id));
    if !model_path.is_file() {
        let model_parent = if normalized.mode == "ranged" {
            "minecraft:item/handheld"
        } else {
            "minecraft:item/generated"
        };
        let model_json = serde_json::json!({
            "parent": model_parent,
            "textures": {
                "layer0": format!("{}:item/{}", ctx.mod_id, id)
            }
        });
        write_json_pretty(&model_path, &model_json)?;
    }

    let tex_path = assets.join("textures/item").join(format!("{}.png", id));
    write_texture_png(
        &tex_path,
        &id,
        ModElementKind::Item,
        normalized.texture_source_path.as_deref(),
        normalized.texture_base64.as_deref(),
    )?;

    let ja_path = assets.join("lang/ja_jp.json");
    let en_path = assets.join("lang/en_us.json");
    let item_lang_key = format!("item.{}.{}", ctx.mod_id, id);
    let entity_lang_key = format!("entity.{}.{}_projectile", ctx.mod_id, id);
    merge_lang_key(&ja_path, &item_lang_key, &normalized.name_ja)?;
    merge_lang_key(&en_path, &item_lang_key, &normalized.name_en)?;
    merge_lang_key(&ja_path, &entity_lang_key, &normalized.name_ja)?;
    merge_lang_key(&en_path, &entity_lang_key, &normalized.name_en)?;

    let mut json = serde_json::to_string_pretty(&json_val)
        .map_err(|e| format!("Failed to serialize projectile JSON: {}", e))?;
    json.push('\n');

    let mut written_files = vec![
        spec_path.to_string_lossy().to_string(),
        model_path.to_string_lossy().to_string(),
        tex_path.to_string_lossy().to_string(),
        ja_path.to_string_lossy().to_string(),
        en_path.to_string_lossy().to_string(),
    ];
    for p in java_res.written_files {
        written_files.push(p.to_string_lossy().to_string());
    }

    Ok(UpsertProjectileResult {
        id,
        file_path: spec_path.to_string_lossy().to_string(),
        model_path: model_path.to_string_lossy().to_string(),
        texture_path: tex_path.to_string_lossy().to_string(),
        texture_data_url: read_texture_data_url(&tex_path),
        json,
        class_name: java_res.class_name,
        mod_entities_path: java_res.mod_entities_path.to_string_lossy().to_string(),
        mod_items_path: java_res.mod_items_path.to_string_lossy().to_string(),
        entity_class_path: java_res.entity_path.to_string_lossy().to_string(),
        weapon_class_path: java_res.weapon_path.to_string_lossy().to_string(),
        written_files,
    })
}

#[tauri::command]
pub fn delete_mod_projectile(project_dir: String, id: String) -> Result<(), String> {
    let ctx = resolve_project_context(&project_dir)?;
    let id = validate_element_id(&id)?;

    remove_projectile_java_files(&ctx, &id)?;

    let spec_path = specs_dir_path(&ctx).join(format!("{}.json", id));
    if spec_path.is_file() {
        fs::remove_file(&spec_path)
            .map_err(|e| format!("Failed to remove projectile spec {:?}: {}", spec_path, e))?;
    }

    let assets = assets_root(&ctx);
    let model_path = assets.join("models/item").join(format!("{}.json", id));
    if model_path.is_file() {
        let _ = fs::remove_file(&model_path);
    }
    let tex_path = assets.join("textures/item").join(format!("{}.png", id));
    if tex_path.is_file() {
        let _ = fs::remove_file(&tex_path);
    }

    let ja_path = assets.join("lang/ja_jp.json");
    let en_path = assets.join("lang/en_us.json");
    let item_lang_key = format!("item.{}.{}", ctx.mod_id, id);
    let entity_lang_key = format!("entity.{}.{}_projectile", ctx.mod_id, id);
    let _ = remove_lang_key(&ja_path, &item_lang_key);
    let _ = remove_lang_key(&en_path, &item_lang_key);
    let _ = remove_lang_key(&ja_path, &entity_lang_key);
    let _ = remove_lang_key(&en_path, &entity_lang_key);

    Ok(())
}
