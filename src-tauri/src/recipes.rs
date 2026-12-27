use crate::mod_elements::{resolve_project_context, validate_element_id, write_json_pretty, ProjectContext};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;

const TYPE_SHAPED: &str = "minecraft:crafting_shaped";
const TYPE_SHAPELESS: &str = "minecraft:crafting_shapeless";
const KEY_SYMBOLS: &[char] = &['#', 'X', 'A', 'B', 'C', 'D', 'E', 'F', 'G'];
const VALID_CATEGORIES: &[&str] = &["misc", "building", "equipment", "redstone"];

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecipeSpec {
    pub id: String,
    #[serde(rename = "type")]
    pub recipe_type: String,
    #[serde(default = "default_category")]
    pub category: String,
    #[serde(default)]
    pub group: Option<String>,
    pub grid: Vec<Option<String>>,
    pub result_item: String,
    #[serde(default = "default_result_count")]
    pub result_count: u32,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModRecipeEntry {
    pub id: String,
    pub file_path: String,
    #[serde(rename = "type")]
    pub recipe_type: String,
    pub managed: bool,
    pub category: String,
    pub group: Option<String>,
    pub grid: Vec<Option<String>>,
    pub result_item: String,
    pub result_count: u32,
    pub raw_json: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModRecipesResult {
    pub mod_id: String,
    pub recipes_dir: String,
    pub recipes: Vec<ModRecipeEntry>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertRecipeResult {
    pub id: String,
    pub file_path: String,
    pub json: String,
}

fn default_category() -> String {
    "misc".to_string()
}

fn default_result_count() -> u32 {
    1
}

fn recipes_dir_path(ctx: &ProjectContext) -> PathBuf {
    ctx.root
        .join("src/main/resources/data")
        .join(&ctx.mod_id)
        .join("recipes")
}

fn is_valid_ns_segment(s: &str) -> bool {
    !s.is_empty()
        && s.bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || matches!(b, b'_' | b'-' | b'.'))
}

fn is_valid_path_segment(s: &str) -> bool {
    !s.is_empty()
        && !s.starts_with('/')
        && !s.ends_with('/')
        && s.bytes().all(|b| {
            b.is_ascii_lowercase() || b.is_ascii_digit() || matches!(b, b'_' | b'-' | b'.' | b'/')
        })
}

fn validate_resource_location(raw: &str, allow_tag: bool, field_label: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err(format!("{} cannot be empty", field_label));
    }
    let (is_tag, body) = if let Some(rest) = trimmed.strip_prefix('#') {
        if !allow_tag {
            return Err(format!("{} cannot be a tag ({})", field_label, trimmed));
        }
        (true, rest)
    } else {
        (false, trimmed)
    };

    let (namespace, path) = match body.split_once(':') {
        Some((ns, p)) => (ns, p),
        None => ("minecraft", body),
    };

    if !is_valid_ns_segment(namespace) || !is_valid_path_segment(path) {
        return Err(format!(
            "Invalid {} resource location: '{}'",
            field_label, trimmed
        ));
    }

    if is_tag {
        Ok(format!("#{}:{}", namespace, path))
    } else {
        Ok(format!("{}:{}", namespace, path))
    }
}

fn normalize_category(raw: &str) -> Result<String, String> {
    let cat = raw.trim().to_ascii_lowercase();
    let effective = if cat.is_empty() { "misc" } else { cat.as_str() };
    if VALID_CATEGORIES.contains(&effective) {
        Ok(effective.to_string())
    } else {
        Err(format!("Unsupported recipe category: {}", raw))
    }
}

fn ingredient_to_json(id: &str) -> Value {
    let mut obj = Map::new();
    if let Some(tag) = id.strip_prefix('#') {
        obj.insert("tag".to_string(), Value::String(tag.to_string()));
    } else {
        obj.insert("item".to_string(), Value::String(id.to_string()));
    }
    Value::Object(obj)
}

fn parse_ingredient_json(val: &Value) -> Option<String> {
    let obj = val.as_object()?;
    if obj.len() != 1 {
        return None;
    }
    if let Some(Value::String(item)) = obj.get("item") {
        if !item.trim().is_empty() {
            return Some(item.trim().to_string());
        }
    }
    if let Some(Value::String(tag)) = obj.get("tag") {
        if !tag.trim().is_empty() {
            return Some(format!("#{}", tag.trim()));
        }
    }
    None
}

fn parse_recipe_file(id: &str, file_path: &PathBuf, raw_json: String) -> ModRecipeEntry {
    let file_path_str = file_path.to_string_lossy().to_string();
    let empty_grid = vec![None; 9];

    let Ok(Value::Object(obj)) = serde_json::from_str::<Value>(&raw_json) else {
        return ModRecipeEntry {
            id: id.to_string(),
            file_path: file_path_str,
            recipe_type: "invalid".to_string(),
            managed: false,
            category: "misc".to_string(),
            group: None,
            grid: empty_grid,
            result_item: String::new(),
            result_count: 1,
            raw_json,
        };
    };

    let recipe_type = obj
        .get("type")
        .and_then(|v| v.as_str())
        .unwrap_or("unknown")
        .to_string();

    let category = obj
        .get("category")
        .and_then(|v| v.as_str())
        .filter(|s| VALID_CATEGORIES.contains(s))
        .unwrap_or("misc")
        .to_string();

    let group = obj
        .get("group")
        .and_then(|v| v.as_str())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    let (result_item, result_count) = match obj.get("result") {
        Some(Value::Object(res_obj)) => {
            let item = res_obj
                .get("item")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();
            let count = res_obj
                .get("count")
                .and_then(|v| v.as_u64())
                .map(|c| c.clamp(1, 64) as u32)
                .unwrap_or(1);
            (item, count)
        }
        Some(Value::String(s)) => (s.clone(), 1),
        _ => (String::new(), 1),
    };

    let mut grid = vec![None; 9];
    let managed = match recipe_type.as_str() {
        TYPE_SHAPED => parse_shaped_grid(&obj, &mut grid),
        TYPE_SHAPELESS => parse_shapeless_grid(&obj, &mut grid),
        _ => false,
    };

    ModRecipeEntry {
        id: id.to_string(),
        file_path: file_path_str,
        recipe_type,
        managed,
        category,
        group,
        grid,
        result_item,
        result_count,
        raw_json,
    }
}

fn parse_shaped_grid(obj: &Map<String, Value>, grid: &mut [Option<String>]) -> bool {
    let Some(pattern) = obj.get("pattern").and_then(|v| v.as_array()) else {
        return false;
    };
    let Some(key_map) = obj.get("key").and_then(|v| v.as_object()) else {
        return false;
    };
    if pattern.is_empty() || pattern.len() > 3 {
        return false;
    }

    let mut parsed_keys: HashMap<char, String> = HashMap::new();
    for (k, v) in key_map {
        let mut chars = k.chars();
        let (Some(ch), None) = (chars.next(), chars.next()) else {
            return false;
        };
        let Some(ing) = parse_ingredient_json(v) else {
            return false;
        };
        parsed_keys.insert(ch, ing);
    }

    for (r, row_val) in pattern.iter().enumerate() {
        let Some(row_str) = row_val.as_str() else {
            return false;
        };
        if row_str.chars().count() > 3 {
            return false;
        }
        for (c, ch) in row_str.chars().enumerate() {
            if ch == ' ' {
                continue;
            }
            let Some(ing) = parsed_keys.get(&ch) else {
                return false;
            };
            grid[r * 3 + c] = Some(ing.clone());
        }
    }

    true
}

fn parse_shapeless_grid(obj: &Map<String, Value>, grid: &mut [Option<String>]) -> bool {
    let Some(ingredients) = obj.get("ingredients").and_then(|v| v.as_array()) else {
        return false;
    };
    if ingredients.is_empty() || ingredients.len() > 9 {
        return false;
    }

    for (idx, val) in ingredients.iter().enumerate() {
        let Some(ing) = parse_ingredient_json(val) else {
            return false;
        };
        grid[idx] = Some(ing);
    }

    true
}

fn build_recipe_json(spec: &RecipeSpec) -> Result<Value, String> {
    let recipe_type = spec.recipe_type.trim();
    if recipe_type != TYPE_SHAPED && recipe_type != TYPE_SHAPELESS {
        return Err(format!("Unsupported recipe type: {}", spec.recipe_type));
    }

    let category = normalize_category(&spec.category)?;
    let group = spec
        .group
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ToOwned::to_owned);

    if spec.grid.len() > 9 {
        return Err("Crafting grid cannot have more than 9 slots".to_string());
    }

    let mut normalized_grid: Vec<Option<String>> = vec![None; 9];
    for (idx, cell) in spec.grid.iter().enumerate() {
        if let Some(raw) = cell {
            let trimmed = raw.trim();
            if !trimmed.is_empty() {
                normalized_grid[idx] = Some(validate_resource_location(trimmed, true, "ingredient")?);
            }
        }
    }

    let result_item = validate_resource_location(&spec.result_item, false, "result item")?;
    if spec.result_count == 0 || spec.result_count > 64 {
        return Err("Output count must be between 1 and 64".to_string());
    }

    let mut root = Map::new();
    root.insert("type".to_string(), Value::String(recipe_type.to_string()));
    root.insert("category".to_string(), Value::String(category));
    if let Some(g) = group {
        root.insert("group".to_string(), Value::String(g));
    }

    if recipe_type == TYPE_SHAPED {
        let mut min_r = 3usize;
        let mut max_r = 0usize;
        let mut min_c = 3usize;
        let mut max_c = 0usize;
        let mut any = false;

        for r in 0..3 {
            for c in 0..3 {
                if normalized_grid[r * 3 + c].is_some() {
                    any = true;
                    min_r = min_r.min(r);
                    max_r = max_r.max(r);
                    min_c = min_c.min(c);
                    max_c = max_c.max(c);
                }
            }
        }

        if !any {
            return Err("Add at least one ingredient to the 3x3 crafting grid".to_string());
        }

        let mut sym_by_item: HashMap<String, char> = HashMap::new();
        let mut key_obj = Map::new();
        let mut pattern_rows = Vec::new();
        let mut next_sym = 0usize;

        for r in min_r..=max_r {
            let mut row = String::new();
            for c in min_c..=max_c {
                match &normalized_grid[r * 3 + c] {
                    Some(ing) => {
                        let ch = if let Some(&existing) = sym_by_item.get(ing) {
                            existing
                        } else {
                            let sym = *KEY_SYMBOLS
                                .get(next_sym)
                                .ok_or_else(|| "Too many unique ingredients".to_string())?;
                            next_sym += 1;
                            sym_by_item.insert(ing.clone(), sym);
                            key_obj.insert(sym.to_string(), ingredient_to_json(ing));
                            sym
                        };
                        row.push(ch);
                    }
                    None => row.push(' '),
                }
            }
            pattern_rows.push(Value::String(row));
        }

        root.insert("pattern".to_string(), Value::Array(pattern_rows));
        root.insert("key".to_string(), Value::Object(key_obj));
    } else {
        let ingredients: Vec<Value> = normalized_grid
            .iter()
            .filter_map(|cell| cell.as_deref().map(ingredient_to_json))
            .collect();
        if ingredients.is_empty() {
            return Err("Add at least one ingredient to the crafting grid".to_string());
        }
        root.insert("ingredients".to_string(), Value::Array(ingredients));
    }

    let mut result_obj = Map::new();
    result_obj.insert("item".to_string(), Value::String(result_item));
    result_obj.insert("count".to_string(), Value::Number(spec.result_count.into()));
    root.insert("result".to_string(), Value::Object(result_obj));

    Ok(Value::Object(root))
}

#[tauri::command]
pub fn list_mod_recipes(project_dir: String) -> Result<ModRecipesResult, String> {
    let ctx = resolve_project_context(&project_dir)?;
    let dir = recipes_dir_path(&ctx);
    let mut recipes = Vec::new();

    if dir.is_dir() {
        let mut files: Vec<(String, PathBuf)> = Vec::new();
        let entries = fs::read_dir(&dir)
            .map_err(|e| format!("Failed to read recipes directory {:?}: {}", dir, e))?;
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
            recipes.push(parse_recipe_file(&id, &path, raw));
        }
    }

    Ok(ModRecipesResult {
        mod_id: ctx.mod_id,
        recipes_dir: dir.to_string_lossy().to_string(),
        recipes,
    })
}

#[tauri::command]
pub fn upsert_mod_recipe(
    project_dir: String,
    recipe_spec: RecipeSpec,
) -> Result<UpsertRecipeResult, String> {
    let ctx = resolve_project_context(&project_dir)?;
    let id = validate_element_id(&recipe_spec.id)?;
    let json_val = build_recipe_json(&recipe_spec)?;

    let file_path = recipes_dir_path(&ctx).join(format!("{}.json", id));
    write_json_pretty(&file_path, &json_val)?;

    let mut json = serde_json::to_string_pretty(&json_val)
        .map_err(|e| format!("Failed to serialize recipe JSON: {}", e))?;
    json.push('\n');

    Ok(UpsertRecipeResult {
        id,
        file_path: file_path.to_string_lossy().to_string(),
        json,
    })
}

#[tauri::command]
pub fn delete_mod_recipe(project_dir: String, id: String) -> Result<(), String> {
    let ctx = resolve_project_context(&project_dir)?;
    let id = validate_element_id(&id)?;
    let file_path = recipes_dir_path(&ctx).join(format!("{}.json", id));
    if file_path.is_file() {
        fs::remove_file(&file_path)
            .map_err(|e| format!("Failed to remove recipe {:?}: {}", file_path, e))?;
    }
    Ok(())
}
