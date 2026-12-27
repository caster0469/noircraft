use crate::mod_elements::{
    assets_root, base64_encode, encode_rgba_png, resolve_project_context, validate_element_id,
    write_json_pretty, ProjectContext,
};
use crate::screen_codegen::{
    remove_screen_java_files, resolve_screen_java_paths, sync_screen_java_files, ScreenJavaPaths,
};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::fs;
use std::path::PathBuf;

const GUI_TEX_SIZE: u32 = 256;
const DEFAULT_WIDTH: u32 = 176;
const DEFAULT_HEIGHT: u32 = 166;
const MIN_CANVAS_DIM: u32 = 32;
const MAX_CANVAS_DIM: u32 = 256;

const VALID_WIDGET_TYPES: &[&str] = &["slot", "button", "label", "progress", "player_inventory"];

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenWidgetSpec {
    pub id: String,
    #[serde(rename = "type")]
    pub widget_type: String,
    pub x: i32,
    pub y: i32,
    pub w: i32,
    pub h: i32,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub slot_index: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub label: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub event_hook: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenSpec {
    pub id: String,
    #[serde(default)]
    pub title: String,
    #[serde(default = "default_screen_width")]
    pub width: u32,
    #[serde(default = "default_screen_height")]
    pub height: u32,
    #[serde(default)]
    pub widgets: Vec<ScreenWidgetSpec>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModScreenEntry {
    pub id: String,
    pub title: String,
    pub width: u32,
    pub height: u32,
    pub widgets: Vec<ScreenWidgetSpec>,
    pub file_path: String,
    pub texture_path: String,
    pub texture_data_url: Option<String>,
    pub class_name: String,
    pub mod_menus_path: String,
    pub menu_class_path: String,
    pub screen_class_path: String,
    pub managed: bool,
    pub raw_json: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModScreensResult {
    pub mod_id: String,
    pub layouts_dir: String,
    pub textures_dir: String,
    pub screens: Vec<ModScreenEntry>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertScreenResult {
    pub id: String,
    pub file_path: String,
    pub texture_path: String,
    pub texture_data_url: String,
    pub json: String,
    pub class_name: String,
    pub mod_menus_path: String,
    pub menu_class_path: String,
    pub screen_class_path: String,
    pub written_files: Vec<String>,
}

fn default_screen_width() -> u32 {
    DEFAULT_WIDTH
}

fn default_screen_height() -> u32 {
    DEFAULT_HEIGHT
}

fn layouts_dir_path(ctx: &ProjectContext) -> PathBuf {
    assets_root(ctx).join("gui_layouts")
}

fn gui_textures_dir_path(ctx: &ProjectContext) -> PathBuf {
    assets_root(ctx).join("textures/gui")
}

fn default_widget_size(widget_type: &str) -> (i32, i32) {
    match widget_type {
        "slot" => (18, 18),
        "button" => (60, 20),
        "label" => (64, 10),
        "progress" => (24, 17),
        "player_inventory" => (162, 76),
        _ => (18, 18),
    }
}

fn sanitize_widget(raw: &ScreenWidgetSpec, canvas_w: u32, canvas_h: u32) -> Result<ScreenWidgetSpec, String> {
    let widget_type = raw.widget_type.trim().to_ascii_lowercase();
    if !VALID_WIDGET_TYPES.contains(&widget_type.as_str()) {
        return Err(format!("Unsupported widget type: {}", raw.widget_type));
    }

    let id = raw.id.trim().to_string();
    if id.is_empty() {
        return Err("Widget ID cannot be empty".to_string());
    }

    let (def_w, def_h) = default_widget_size(&widget_type);
    let w = if widget_type == "slot" || widget_type == "player_inventory" {
        def_w
    } else if raw.w > 0 {
        raw.w.clamp(4, canvas_w as i32)
    } else {
        def_w
    };
    let h = if widget_type == "slot" || widget_type == "player_inventory" {
        def_h
    } else if raw.h > 0 {
        raw.h.clamp(4, canvas_h as i32)
    } else {
        def_h
    };

    let max_x = (canvas_w as i32 - 1).max(0);
    let max_y = (canvas_h as i32 - 1).max(0);
    let x = raw.x.clamp(0, max_x);
    let y = raw.y.clamp(0, max_y);

    let slot_index = match widget_type.as_str() {
        "slot" | "player_inventory" => Some(raw.slot_index.unwrap_or(0)),
        _ => None,
    };

    let label = raw
        .label
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ToOwned::to_owned);

    let event_hook = raw
        .event_hook
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ToOwned::to_owned);

    Ok(ScreenWidgetSpec {
        id,
        widget_type,
        x,
        y,
        w,
        h,
        slot_index,
        label,
        event_hook,
    })
}

fn build_screen_json(spec: &ScreenSpec, id: &str) -> Result<(Value, ScreenSpec), String> {
    let width = if spec.width == 0 {
        DEFAULT_WIDTH
    } else {
        spec.width.clamp(MIN_CANVAS_DIM, MAX_CANVAS_DIM)
    };
    let height = if spec.height == 0 {
        DEFAULT_HEIGHT
    } else {
        spec.height.clamp(MIN_CANVAS_DIM, MAX_CANVAS_DIM)
    };
    let title = spec.title.trim().to_string();

    let mut widgets = Vec::with_capacity(spec.widgets.len());
    for w in &spec.widgets {
        widgets.push(sanitize_widget(w, width, height)?);
    }

    let normalized = ScreenSpec {
        id: id.to_string(),
        title: title.clone(),
        width,
        height,
        widgets: widgets.clone(),
    };

    let mut root = Map::new();
    root.insert("id".to_string(), Value::String(id.to_string()));
    root.insert("title".to_string(), Value::String(title));
    root.insert("width".to_string(), Value::Number(width.into()));
    root.insert("height".to_string(), Value::Number(height.into()));
    root.insert(
        "widgets".to_string(),
        serde_json::to_value(&widgets)
            .map_err(|e| format!("Failed to serialize screen widgets: {}", e))?,
    );

    Ok((Value::Object(root), normalized))
}

fn read_png_data_url(path: &PathBuf) -> Option<String> {
    let bytes = fs::read(path).ok()?;
    if bytes.is_empty() {
        return None;
    }
    Some(format!("data:image/png;base64,{}", base64_encode(&bytes)))
}

fn parse_screen_file(
    id: &str,
    file_path: &PathBuf,
    texture_path: &PathBuf,
    java_paths: Option<&ScreenJavaPaths>,
    raw_json: String,
) -> ModScreenEntry {
    let file_path_str = file_path.to_string_lossy().to_string();
    let texture_path_str = texture_path.to_string_lossy().to_string();
    let texture_data_url = read_png_data_url(texture_path);
    let (class_name, mod_menus_path, menu_class_path, screen_class_path) = match java_paths {
        Some(p) => (
            p.class_name.clone(),
            p.mod_menus_path.to_string_lossy().to_string(),
            p.menu_path.to_string_lossy().to_string(),
            p.screen_path.to_string_lossy().to_string(),
        ),
        None => (String::new(), String::new(), String::new(), String::new()),
    };

    let Ok(parsed) = serde_json::from_str::<ScreenSpec>(&raw_json) else {
        return ModScreenEntry {
            id: id.to_string(),
            title: id.to_string(),
            width: DEFAULT_WIDTH,
            height: DEFAULT_HEIGHT,
            widgets: Vec::new(),
            file_path: file_path_str,
            texture_path: texture_path_str,
            texture_data_url,
            class_name,
            mod_menus_path,
            menu_class_path,
            screen_class_path,
            managed: false,
            raw_json,
        };
    };

    let width = if parsed.width == 0 {
        DEFAULT_WIDTH
    } else {
        parsed.width.clamp(MIN_CANVAS_DIM, MAX_CANVAS_DIM)
    };
    let height = if parsed.height == 0 {
        DEFAULT_HEIGHT
    } else {
        parsed.height.clamp(MIN_CANVAS_DIM, MAX_CANVAS_DIM)
    };
    let title = if parsed.title.trim().is_empty() {
        id.to_string()
    } else {
        parsed.title
    };

    let mut managed = true;
    let mut widgets = Vec::with_capacity(parsed.widgets.len());
    for w in &parsed.widgets {
        match sanitize_widget(w, width, height) {
            Ok(clean) => widgets.push(clean),
            Err(_) => {
                managed = false;
            }
        }
    }

    ModScreenEntry {
        id: id.to_string(),
        title,
        width,
        height,
        widgets,
        file_path: file_path_str,
        texture_path: texture_path_str,
        texture_data_url,
        class_name,
        mod_menus_path,
        menu_class_path,
        screen_class_path,
        managed,
        raw_json,
    }
}

// --- Pure Rust Minecraft-style 256x256 GUI Texture Renderer ---

const MC_TRANSPARENT: [u8; 4] = [0, 0, 0, 0];
const MC_BLACK: [u8; 4] = [0x00, 0x00, 0x00, 0xFF];
const MC_WHITE: [u8; 4] = [0xFF, 0xFF, 0xFF, 0xFF];
const MC_PANEL_BG: [u8; 4] = [0xC6, 0xC6, 0xC6, 0xFF];
const MC_PANEL_SHADOW: [u8; 4] = [0x55, 0x55, 0x55, 0xFF];
const MC_SLOT_BG: [u8; 4] = [0x8B, 0x8B, 0x8B, 0xFF];
const MC_SLOT_SHADOW: [u8; 4] = [0x37, 0x37, 0x37, 0xFF];
const MC_ARROW_FILL: [u8; 4] = [0x8B, 0x8B, 0x8B, 0xFF];
const MC_ARROW_OUTLINE: [u8; 4] = [0x55, 0x55, 0x55, 0xFF];

fn set_px(rgba: &mut [u8], x: i32, y: i32, color: [u8; 4]) {
    if x < 0 || y < 0 || x >= GUI_TEX_SIZE as i32 || y >= GUI_TEX_SIZE as i32 {
        return;
    }
    let idx = ((y as u32 * GUI_TEX_SIZE + x as u32) * 4) as usize;
    rgba[idx..idx + 4].copy_from_slice(&color);
}

fn fill_rect(rgba: &mut [u8], x: i32, y: i32, w: i32, h: i32, color: [u8; 4]) {
    for py in y..(y + h) {
        for px in x..(x + w) {
            set_px(rgba, px, py, color);
        }
    }
}

/// Renders classic beveled Minecraft container panel at (0, 0, width, height)
/// matching vanilla `generic_54.png` / `furnace.png` pixel framing.
fn draw_mc_panel(rgba: &mut [u8], w: i32, h: i32) {
    if w < 8 || h < 8 {
        fill_rect(rgba, 0, 0, w, h, MC_PANEL_BG);
        return;
    }

    // Base fill
    fill_rect(rgba, 0, 0, w, h, MC_PANEL_BG);

    // Outer 1px black border (leaving 2px corner notches for MC rounded corners)
    fill_rect(rgba, 2, 0, w - 4, 1, MC_BLACK);
    fill_rect(rgba, 2, h - 1, w - 4, 1, MC_BLACK);
    fill_rect(rgba, 0, 2, 1, h - 4, MC_BLACK);
    fill_rect(rgba, w - 1, 2, 1, h - 4, MC_BLACK);

    // Inner 2px white highlight bevel on top & left
    fill_rect(rgba, 2, 1, w - 5, 2, MC_WHITE);
    fill_rect(rgba, 1, 2, 2, h - 5, MC_WHITE);

    // Inner 2px shadow bevel on bottom & right
    fill_rect(rgba, 3, h - 3, w - 5, 2, MC_PANEL_SHADOW);
    fill_rect(rgba, w - 3, 3, 2, h - 5, MC_PANEL_SHADOW);

    // Top-left corner
    set_px(rgba, 0, 0, MC_TRANSPARENT);
    set_px(rgba, 1, 0, MC_TRANSPARENT);
    set_px(rgba, 0, 1, MC_TRANSPARENT);
    set_px(rgba, 1, 1, MC_BLACK);
    set_px(rgba, 2, 2, MC_WHITE);

    // Top-right corner
    set_px(rgba, w - 1, 0, MC_TRANSPARENT);
    set_px(rgba, w - 2, 0, MC_TRANSPARENT);
    set_px(rgba, w - 1, 1, MC_TRANSPARENT);
    set_px(rgba, w - 2, 1, MC_BLACK);
    set_px(rgba, w - 3, 1, MC_PANEL_BG);
    set_px(rgba, w - 3, 2, MC_PANEL_BG);
    set_px(rgba, w - 2, 2, MC_PANEL_BG);

    // Bottom-left corner
    set_px(rgba, 0, h - 1, MC_TRANSPARENT);
    set_px(rgba, 1, h - 1, MC_TRANSPARENT);
    set_px(rgba, 0, h - 2, MC_TRANSPARENT);
    set_px(rgba, 1, h - 2, MC_BLACK);
    set_px(rgba, 1, h - 3, MC_PANEL_BG);
    set_px(rgba, 2, h - 3, MC_PANEL_BG);
    set_px(rgba, 2, h - 2, MC_PANEL_BG);

    // Bottom-right corner
    set_px(rgba, w - 1, h - 1, MC_TRANSPARENT);
    set_px(rgba, w - 2, h - 1, MC_TRANSPARENT);
    set_px(rgba, w - 1, h - 2, MC_TRANSPARENT);
    set_px(rgba, w - 2, h - 2, MC_BLACK);
    set_px(rgba, w - 3, h - 3, MC_PANEL_SHADOW);
}

/// Draws a recessed 18x18 Minecraft inventory slot at top-left (sx, sy).
fn draw_mc_slot(rgba: &mut [u8], sx: i32, sy: i32) {
    // Inner 16x16 slot body
    fill_rect(rgba, sx + 1, sy + 1, 16, 16, MC_SLOT_BG);
    // Top & left dark bevel (#373737)
    fill_rect(rgba, sx, sy, 17, 1, MC_SLOT_SHADOW);
    fill_rect(rgba, sx, sy, 1, 17, MC_SLOT_SHADOW);
    // Right & bottom light bevel (#FFFFFF)
    fill_rect(rgba, sx + 17, sy + 1, 1, 17, MC_WHITE);
    fill_rect(rgba, sx + 1, sy + 17, 17, 1, MC_WHITE);
    // Classic neutral corners (#8B8B8B)
    set_px(rgba, sx + 17, sy, MC_SLOT_BG);
    set_px(rgba, sx, sy + 17, MC_SLOT_BG);
}

/// Draws a crisp pixelated progress arrow outline matching the furnace GUI style.
fn draw_mc_progress_arrow(rgba: &mut [u8], x: i32, y: i32, w: i32, h: i32) {
    let w = w.max(10);
    let h = h.max(7);
    let mid_y = y + h / 2;
    let shaft_half = (h / 5).max(1);
    let head_len = (w * 2 / 5).clamp(4, h / 2 + 2).min(w - 3);
    let shaft_end = x + w - head_len;

    let inside = |px: i32, py: i32| -> bool {
        if px < x || px >= x + w || py < y || py >= y + h {
            return false;
        }
        let dy = (py - mid_y).abs();
        if px < shaft_end {
            dy <= shaft_half
        } else {
            let progress = px - shaft_end;
            let max_dy = ((head_len - 1 - progress) * (h / 2)) / (head_len - 1).max(1);
            dy <= max_dy
        }
    };

    for py in y..(y + h) {
        for px in x..(x + w) {
            if !inside(px, py) {
                continue;
            }
            let top_edge = !inside(px, py - 1) || !inside(px - 1, py);
            let bot_edge = !inside(px, py + 1) || !inside(px + 1, py);
            let color = if top_edge {
                MC_ARROW_OUTLINE
            } else if bot_edge {
                MC_WHITE
            } else {
                MC_ARROW_FILL
            };
            set_px(rgba, px, py, color);
        }
    }
}

fn render_screen_gui_png(spec: &ScreenSpec) -> Result<Vec<u8>, String> {
    let mut rgba = vec![0u8; (GUI_TEX_SIZE * GUI_TEX_SIZE * 4) as usize];
    let panel_w = spec.width.clamp(MIN_CANVAS_DIM, MAX_CANVAS_DIM) as i32;
    let panel_h = spec.height.clamp(MIN_CANVAS_DIM, MAX_CANVAS_DIM) as i32;

    draw_mc_panel(&mut rgba, panel_w, panel_h);

    for widget in &spec.widgets {
        match widget.widget_type.as_str() {
            "slot" => {
                draw_mc_slot(&mut rgba, widget.x, widget.y);
            }
            "player_inventory" => {
                // Main 9x3 inventory grid
                for row in 0..3 {
                    for col in 0..9 {
                        draw_mc_slot(&mut rgba, widget.x + col * 18, widget.y + row * 18);
                    }
                }
                // Hotbar 1x9 with classic 4px gap
                let hotbar_y = widget.y + 3 * 18 + 4;
                for col in 0..9 {
                    draw_mc_slot(&mut rgba, widget.x + col * 18, hotbar_y);
                }
            }
            "progress" => {
                draw_mc_progress_arrow(&mut rgba, widget.x, widget.y, widget.w, widget.h);
            }
            // Buttons and Labels are rendered dynamically by Minecraft Screen classes in M2-2
            _ => {}
        }
    }

    encode_rgba_png(GUI_TEX_SIZE, GUI_TEX_SIZE, &rgba)
}

#[tauri::command]
pub fn list_mod_screens(project_dir: String) -> Result<ModScreensResult, String> {
    let ctx = resolve_project_context(&project_dir)?;
    let layouts_dir = layouts_dir_path(&ctx);
    let textures_dir = gui_textures_dir_path(&ctx);
    let mut screens = Vec::new();

    if layouts_dir.is_dir() {
        let mut files: Vec<(String, PathBuf)> = Vec::new();
        let entries = fs::read_dir(&layouts_dir)
            .map_err(|e| format!("Failed to read gui_layouts directory {:?}: {}", layouts_dir, e))?;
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
            let tex_path = textures_dir.join(format!("{}.png", id));
            let java_paths = resolve_screen_java_paths(&ctx, &id).ok();
            screens.push(parse_screen_file(&id, &path, &tex_path, java_paths.as_ref(), raw));
        }
    }

    Ok(ModScreensResult {
        mod_id: ctx.mod_id,
        layouts_dir: layouts_dir.to_string_lossy().to_string(),
        textures_dir: textures_dir.to_string_lossy().to_string(),
        screens,
    })
}

#[tauri::command]
pub fn upsert_mod_screen(
    project_dir: String,
    screen_spec: ScreenSpec,
) -> Result<UpsertScreenResult, String> {
    let ctx = resolve_project_context(&project_dir)?;
    let id = validate_element_id(&screen_spec.id)?;
    let (json_val, normalized) = build_screen_json(&screen_spec, &id)?;

    // Sync marker-protected Forge 1.20.1 Java files before writing JSON/PNG
    // so a missing marker fails cleanly without partial asset writes.
    let java_res = sync_screen_java_files(&ctx, &id, &normalized)?;

    let layout_path = layouts_dir_path(&ctx).join(format!("{}.json", id));
    write_json_pretty(&layout_path, &json_val)?;

    let tex_path = gui_textures_dir_path(&ctx).join(format!("{}.png", id));
    if let Some(parent) = tex_path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create gui texture directory {:?}: {}", parent, e))?;
    }
    let png_bytes = render_screen_gui_png(&normalized)?;
    fs::write(&tex_path, &png_bytes)
        .map_err(|e| format!("Failed to write GUI texture {:?}: {}", tex_path, e))?;

    let mut json = serde_json::to_string_pretty(&json_val)
        .map_err(|e| format!("Failed to serialize screen JSON: {}", e))?;
    json.push('\n');

    let mut written_files = vec![
        layout_path.to_string_lossy().to_string(),
        tex_path.to_string_lossy().to_string(),
    ];
    for p in java_res.written_files {
        written_files.push(p.to_string_lossy().to_string());
    }

    Ok(UpsertScreenResult {
        id,
        file_path: layout_path.to_string_lossy().to_string(),
        texture_path: tex_path.to_string_lossy().to_string(),
        texture_data_url: format!("data:image/png;base64,{}", base64_encode(&png_bytes)),
        json,
        class_name: java_res.class_name,
        mod_menus_path: java_res.mod_menus_path.to_string_lossy().to_string(),
        menu_class_path: java_res.menu_path.to_string_lossy().to_string(),
        screen_class_path: java_res.screen_path.to_string_lossy().to_string(),
        written_files,
    })
}

#[tauri::command]
pub fn delete_mod_screen(project_dir: String, id: String) -> Result<(), String> {
    let ctx = resolve_project_context(&project_dir)?;
    let id = validate_element_id(&id)?;

    remove_screen_java_files(&ctx, &id)?;

    let layout_path = layouts_dir_path(&ctx).join(format!("{}.json", id));
    if layout_path.is_file() {
        fs::remove_file(&layout_path)
            .map_err(|e| format!("Failed to remove screen layout {:?}: {}", layout_path, e))?;
    }

    let tex_path = gui_textures_dir_path(&ctx).join(format!("{}.png", id));
    if tex_path.is_file() {
        fs::remove_file(&tex_path)
            .map_err(|e| format!("Failed to remove screen texture {:?}: {}", tex_path, e))?;
    }

    Ok(())
}
