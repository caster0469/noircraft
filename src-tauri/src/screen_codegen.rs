use crate::mod_elements::{
    detect_line_ending, ensure_imports, ensure_register_in_constructor, find_after_statement,
    find_marker_span, find_matching_brace, insert_before_class_close, normalize_lf,
    remove_marker_statements, to_const_name, upsert_marker_statements, ProjectContext,
};
use crate::screens::ScreenSpec;
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};

pub(crate) const MARKER_MENUS_START: &str = "// <noircraft:menus-start>";
pub(crate) const MARKER_MENUS_END: &str = "// <noircraft:menus-end>";
pub(crate) const MARKER_CLIENT_SCREENS_START: &str = "// <noircraft:client-screens-start>";
pub(crate) const MARKER_CLIENT_SCREENS_END: &str = "// <noircraft:client-screens-end>";
pub(crate) const MARKER_MENU_SLOTS_START: &str = "// <noircraft:menu-slots-start>";
pub(crate) const MARKER_MENU_SLOTS_END: &str = "// <noircraft:menu-slots-end>";
pub(crate) const MARKER_SCREEN_WIDGETS_START: &str = "// <noircraft:screen-widgets-start>";
pub(crate) const MARKER_SCREEN_WIDGETS_END: &str = "// <noircraft:screen-widgets-end>";

pub(crate) struct ScreenJavaPaths {
    pub(crate) package_name: String,
    pub(crate) main_class: String,
    pub(crate) class_name: String,
    pub(crate) const_name: String,
    pub(crate) mod_menus_path: PathBuf,
    pub(crate) menu_path: PathBuf,
    pub(crate) screen_path: PathBuf,
}

pub(crate) struct GeneratedScreenJava {
    pub(crate) class_name: String,
    pub(crate) mod_menus_path: PathBuf,
    pub(crate) menu_path: PathBuf,
    pub(crate) screen_path: PathBuf,
    pub(crate) written_files: Vec<PathBuf>,
}

pub(crate) fn to_pascal_case(raw: &str) -> String {
    let mut out = String::new();
    for segment in raw.split(|c: char| !c.is_ascii_alphanumeric()) {
        if segment.is_empty() {
            continue;
        }
        let mut chars = segment.chars();
        if let Some(first) = chars.next() {
            out.push(first.to_ascii_uppercase());
            for ch in chars {
                out.push(ch);
            }
        }
    }
    if out.is_empty() {
        "Custom".to_string()
    } else if out.chars().next().unwrap().is_ascii_digit() {
        format!("Screen{}", out)
    } else {
        out
    }
}

fn sanitize_java_identifier(raw: &str, fallback: &str) -> String {
    let mut out = String::new();
    for ch in raw.trim().chars() {
        if ch.is_ascii_alphanumeric() || ch == '_' {
            out.push(ch);
        }
    }
    if out.is_empty() {
        return fallback.to_string();
    }
    if out.chars().next().unwrap().is_ascii_digit() {
        format!("on_{}", out)
    } else {
        out
    }
}

pub(crate) fn escape_java_string(value: &str) -> String {
    let mut out = String::with_capacity(value.len());
    for ch in value.chars() {
        match ch {
            '\\' => out.push_str("\\\\"),
            '"' => out.push_str("\\\""),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            _ => out.push(ch),
        }
    }
    out
}

pub(crate) fn extract_package_name(src: &str, main_file: &Path, root: &Path) -> String {
    for line in src.lines() {
        let trimmed = line.trim();
        if let Some(rest) = trimmed.strip_prefix("package ") {
            if let Some(pkg) = rest.strip_suffix(';') {
                let clean = pkg.trim();
                if !clean.is_empty() {
                    return clean.to_string();
                }
            }
        }
    }
    let java_root = root.join("src/main/java");
    if let Some(parent) = main_file.parent() {
        if let Ok(rel) = parent.strip_prefix(&java_root) {
            let pkg = rel
                .components()
                .filter_map(|c| c.as_os_str().to_str())
                .collect::<Vec<_>>()
                .join(".");
            if !pkg.is_empty() {
                return pkg;
            }
        }
    }
    "com.example.mod".to_string()
}

pub(crate) fn extract_main_class_name(src: &str, main_file: &Path) -> String {
    if let Some(idx) = src.find("public class ") {
        let rest = &src[idx + "public class ".len()..];
        let name: String = rest
            .chars()
            .take_while(|c| c.is_ascii_alphanumeric() || *c == '_')
            .collect();
        if !name.is_empty() {
            return name;
        }
    }
    main_file
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("ExampleMod")
        .to_string()
}

pub(crate) fn resolve_screen_java_paths(ctx: &ProjectContext, id: &str) -> Result<ScreenJavaPaths, String> {
    let raw_main = fs::read_to_string(&ctx.main_file)
        .map_err(|e| format!("Failed to read main mod class {:?}: {}", ctx.main_file, e))?;
    let package_name = extract_package_name(&raw_main, &ctx.main_file, &ctx.root);
    let main_class = extract_main_class_name(&raw_main, &ctx.main_file);
    let pkg_dir = ctx
        .main_file
        .parent()
        .ok_or_else(|| "Could not determine mod package directory".to_string())?;
    let class_name = to_pascal_case(id);
    let const_name = to_const_name(id);

    Ok(ScreenJavaPaths {
        package_name,
        main_class,
        class_name: class_name.clone(),
        const_name,
        mod_menus_path: pkg_dir.join("ModMenus.java"),
        menu_path: pkg_dir.join("menu").join(format!("{}Menu.java", class_name)),
        screen_path: pkg_dir
            .join("client/gui")
            .join(format!("{}Screen.java", class_name)),
    })
}

pub(crate) fn restore_line_ending(src: String, eol: &str) -> String {
    if eol == "\r\n" {
        src.replace('\n', "\r\n")
    } else {
        src
    }
}

pub(crate) fn write_java_file(path: &Path, content: &str) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create Java directory {:?}: {}", parent, e))?;
    }
    fs::write(path, content).map_err(|e| format!("Failed to write Java file {:?}: {}", path, e))
}

pub(crate) fn remove_unused_import(src: &mut String, import_fqcn: &str, symbol: &str) {
    let target_line = format!("import {};", import_fqcn);
    let body_without_imports: String = src
        .lines()
        .filter(|line| line.trim() != target_line)
        .collect::<Vec<_>>()
        .join("\n");

    let still_used = contains_identifier(&body_without_imports, symbol);
    if !still_used {
        let had_trailing_nl = src.ends_with('\n');
        let lines: Vec<&str> = src.lines().filter(|l| l.trim() != target_line).collect();
        let mut next = lines.join("\n");
        if had_trailing_nl && !lines.is_empty() {
            next.push('\n');
        }
        *src = next;
    }
}

fn contains_identifier(text: &str, ident: &str) -> bool {
    if ident.is_empty() {
        return false;
    }
    let bytes = text.as_bytes();
    let ident_bytes = ident.as_bytes();
    let mut start = 0usize;
    while let Some(off) = text[start..].find(ident) {
        let abs = start + off;
        let end = abs + ident_bytes.len();
        let before_ok = abs == 0
            || !is_ident_char(bytes[abs - 1]);
        let after_ok = end >= bytes.len()
            || !is_ident_char(bytes[end]);
        if before_ok && after_ok {
            return true;
        }
        start = abs + 1;
    }
    false
}

fn is_ident_char(b: u8) -> bool {
    b.is_ascii_alphanumeric() || b == b'_' || b == b'$'
}

pub(crate) fn replace_marker_body(
    src: &mut String,
    start_marker: &str,
    end_marker: &str,
    new_body: &str,
) -> Result<(), String> {
    let (body_start, body_end) = find_marker_span(src, start_marker, end_marker)
        .ok_or_else(|| format!("Marker block {} .. {} not found", start_marker, end_marker))?;
    let mut replacement = new_body.to_string();
    if !replacement.is_empty() && !replacement.ends_with('\n') {
        replacement.push('\n');
    }
    src.replace_range(body_start..body_end, &replacement);
    Ok(())
}

// --- 1. ModMenus.java ---

fn build_mod_menus_template(pkg: &str, main_class: &str) -> String {
    format!(
        "package {pkg};\n\
\n\
import net.minecraft.world.inventory.MenuType;\n\
import net.minecraftforge.common.extensions.IForgeMenuType;\n\
import net.minecraftforge.eventbus.api.IEventBus;\n\
import net.minecraftforge.registries.DeferredRegister;\n\
import net.minecraftforge.registries.ForgeRegistries;\n\
import net.minecraftforge.registries.RegistryObject;\n\
\n\
public class ModMenus {{\n\
    public static final DeferredRegister<MenuType<?>> MENUS =\n\
            DeferredRegister.create(ForgeRegistries.MENU_TYPES, {main_class}.MODID);\n\
\n\
    {MARKER_MENUS_START}\n\
    {MARKER_MENUS_END}\n\
\n\
    public static void register(IEventBus eventBus) {{\n\
        MENUS.register(eventBus);\n\
    }}\n\
}}\n"
    )
}

fn upsert_mod_menus_file(paths: &ScreenJavaPaths, id: &str) -> Result<(), String> {
    let menu_fqcn = format!("{}.menu.{}Menu", paths.package_name, paths.class_name);
    let (eol, mut src) = if paths.mod_menus_path.is_file() {
        let raw = fs::read_to_string(&paths.mod_menus_path)
            .map_err(|e| format!("Failed to read ModMenus.java: {}", e))?;
        (detect_line_ending(&raw), normalize_lf(&raw))
    } else {
        (
            "\n",
            build_mod_menus_template(&paths.package_name, &paths.main_class),
        )
    };

    ensure_imports(
        &mut src,
        &[
            "net.minecraft.world.inventory.MenuType",
            "net.minecraftforge.common.extensions.IForgeMenuType",
            "net.minecraftforge.eventbus.api.IEventBus",
            "net.minecraftforge.registries.DeferredRegister",
            "net.minecraftforge.registries.ForgeRegistries",
            "net.minecraftforge.registries.RegistryObject",
            menu_fqcn.as_str(),
        ],
    );

    if find_marker_span(&src, MARKER_MENUS_START, MARKER_MENUS_END).is_none() {
        let snippet = format!("    {}\n    {}\n", MARKER_MENUS_START, MARKER_MENUS_END);
        if let Some(pos) = find_after_statement(&src, "DeferredRegister<MenuType<?>> MENUS") {
            src.insert_str(pos, &format!("\n{}", snippet));
        } else {
            insert_before_class_close(&mut src, &snippet)?;
        }
    }

    let menu_class = format!("{}Menu", paths.class_name);
    let stmt = format!(
        "    public static final RegistryObject<MenuType<{menu_class}>> {} =\n            MENUS.register(\"{id}\", () -> IForgeMenuType.create({menu_class}::new));\n",
        paths.const_name
    );
    let id_pat = format!("\"{}\"", id);
    let decl_pat = format!("> {} =", paths.const_name);
    let decl_pat_tight = format!("> {}=", paths.const_name);

    upsert_marker_statements(
        &mut src,
        MARKER_MENUS_START,
        MARKER_MENUS_END,
        |s| {
            (s.contains("MENUS.register(") && s.contains(&id_pat))
                || s.contains(&decl_pat)
                || s.contains(&decl_pat_tight)
        },
        vec![stmt],
    )?;

    write_java_file(&paths.mod_menus_path, &restore_line_ending(src, eol))
}

fn remove_from_mod_menus_file(paths: &ScreenJavaPaths, id: &str) -> Result<(), String> {
    if !paths.mod_menus_path.is_file() {
        return Ok(());
    }
    let raw = fs::read_to_string(&paths.mod_menus_path)
        .map_err(|e| format!("Failed to read ModMenus.java: {}", e))?;
    let eol = detect_line_ending(&raw);
    let mut src = normalize_lf(&raw);

    let id_pat = format!("\"{}\"", id);
    let decl_pat = format!("> {} =", paths.const_name);
    let decl_pat_tight = format!("> {}=", paths.const_name);

    remove_marker_statements(&mut src, MARKER_MENUS_START, MARKER_MENUS_END, |s| {
        (s.contains("MENUS.register(") && s.contains(&id_pat))
            || s.contains(&decl_pat)
            || s.contains(&decl_pat_tight)
    })?;

    let menu_class = format!("{}Menu", paths.class_name);
    let menu_fqcn = format!("{}.menu.{}", paths.package_name, menu_class);
    remove_unused_import(&mut src, &menu_fqcn, &menu_class);

    write_java_file(&paths.mod_menus_path, &restore_line_ending(src, eol))
}

// --- 2. Main Mod Class wiring ---

fn ensure_client_setup_marker(src: &mut String) -> Result<(), String> {
    if find_marker_span(src, MARKER_CLIENT_SCREENS_START, MARKER_CLIENT_SCREENS_END).is_some() {
        return Ok(());
    }

    if let Some(idx) = src.find("void clientSetup(") {
        if let Some(open_off) = src[idx..].find('{') {
            let open = idx + open_off;
            if let Some(close) = find_matching_brace(src, open) {
                let existing_body = src[open + 1..close].trim_matches('\n').to_string();
                let block = format!(
                    "        event.enqueueWork(() -> {{\n            {}\n            {}\n        }});",
                    MARKER_CLIENT_SCREENS_START, MARKER_CLIENT_SCREENS_END
                );
                let replacement = if existing_body.trim().is_empty() {
                    format!("\n{}\n    ", block)
                } else {
                    format!("\n{}\n{}\n    ", existing_body, block)
                };
                src.replace_range(open + 1..close, &replacement);
                return Ok(());
            }
        }
    }

    ensure_register_in_constructor(src, "modEventBus.addListener(this::clientSetup);");
    let method = format!(
        "    private void clientSetup(final FMLClientSetupEvent event) {{\n\
        event.enqueueWork(() -> {{\n\
            {MARKER_CLIENT_SCREENS_START}\n\
            {MARKER_CLIENT_SCREENS_END}\n\
        }});\n\
    }}\n"
    );
    insert_before_class_close(src, &method)
}

fn upsert_main_mod_screen_wiring(ctx: &ProjectContext, paths: &ScreenJavaPaths) -> Result<(), String> {
    let raw = fs::read_to_string(&ctx.main_file)
        .map_err(|e| format!("Failed to read main mod class {:?}: {}", ctx.main_file, e))?;
    let eol = detect_line_ending(&raw);
    let mut src = normalize_lf(&raw);

    let screen_fqcn = format!("{}.client.gui.{}Screen", paths.package_name, paths.class_name);
    ensure_imports(
        &mut src,
        &[
            "net.minecraft.client.gui.screens.MenuScreens",
            "net.minecraftforge.fml.event.lifecycle.FMLClientSetupEvent",
            screen_fqcn.as_str(),
        ],
    );

    ensure_register_in_constructor(&mut src, "ModMenus.register(modEventBus);");
    ensure_client_setup_marker(&mut src)?;

    let screen_class = format!("{}Screen", paths.class_name);
    let menu_ref = format!("ModMenus.{}.get()", paths.const_name);
    let stmt = format!("            MenuScreens.register({menu_ref}, {screen_class}::new);\n");
    let screen_ref = format!("{screen_class}::new");

    upsert_marker_statements(
        &mut src,
        MARKER_CLIENT_SCREENS_START,
        MARKER_CLIENT_SCREENS_END,
        |s| s.contains(&menu_ref) || s.contains(&screen_ref),
        vec![stmt],
    )?;

    write_java_file(&ctx.main_file, &restore_line_ending(src, eol))
}

fn remove_main_mod_screen_wiring(ctx: &ProjectContext, paths: &ScreenJavaPaths) -> Result<(), String> {
    if !ctx.main_file.is_file() {
        return Ok(());
    }
    let raw = fs::read_to_string(&ctx.main_file)
        .map_err(|e| format!("Failed to read main mod class {:?}: {}", ctx.main_file, e))?;
    let eol = detect_line_ending(&raw);
    let mut src = normalize_lf(&raw);

    let screen_class = format!("{}Screen", paths.class_name);
    let menu_ref = format!("ModMenus.{}.get()", paths.const_name);
    let screen_ref = format!("{screen_class}::new");

    remove_marker_statements(
        &mut src,
        MARKER_CLIENT_SCREENS_START,
        MARKER_CLIENT_SCREENS_END,
        |s| s.contains(&menu_ref) || s.contains(&screen_ref),
    )?;

    let screen_fqcn = format!("{}.client.gui.{}", paths.package_name, screen_class);
    remove_unused_import(&mut src, &screen_fqcn, &screen_class);

    write_java_file(&ctx.main_file, &restore_line_ending(src, eol))
}

// --- 3. menu/<ClassName>Menu.java ---

fn count_custom_slots(spec: &ScreenSpec) -> u32 {
    let mut max_idx = 0u32;
    let mut count = 0u32;
    for w in &spec.widgets {
        if w.widget_type == "slot" {
            count += 1;
            let idx = w.slot_index.unwrap_or(0);
            if idx + 1 > max_idx {
                max_idx = idx + 1;
            }
        }
    }
    max_idx.max(count)
}

fn build_menu_slots_body(spec: &ScreenSpec) -> String {
    let mut lines = Vec::new();
    for w in &spec.widgets {
        match w.widget_type.as_str() {
            "slot" => {
                let idx = w.slot_index.unwrap_or(0);
                // Slot item position sits inside the 1px recessed slot border.
                let sx = w.x + 1;
                let sy = w.y + 1;
                lines.push(format!("        // slot: {} (index {})", w.id, idx));
                lines.push(format!(
                    "        this.addSlot(new Slot(this.container, {idx}, {sx}, {sy}));"
                ));
            }
            "player_inventory" => {
                let start_x = w.x + 1;
                let start_y = w.y + 1;
                let hotbar_y = start_y + 58; // 3 * 18 + 4px classic gap
                lines.push(format!("        // player_inventory: {} (9x3 + 9)", w.id));
                lines.push("        for (int row = 0; row < 3; row++) {".to_string());
                lines.push("            for (int col = 0; col < 9; col++) {".to_string());
                lines.push(format!(
                    "                this.addSlot(new Slot(playerInventory, col + row * 9 + 9, {start_x} + col * 18, {start_y} + row * 18));"
                ));
                lines.push("            }".to_string());
                lines.push("        }".to_string());
                lines.push("        for (int col = 0; col < 9; col++) {".to_string());
                lines.push(format!(
                    "            this.addSlot(new Slot(playerInventory, col, {start_x} + col * 18, {hotbar_y}));"
                ));
                lines.push("        }".to_string());
            }
            _ => {}
        }
    }
    lines.join("\n")
}

fn build_menu_template(paths: &ScreenJavaPaths, custom_slot_count: u32) -> String {
    let menu_class = format!("{}Menu", paths.class_name);
    let pkg = &paths.package_name;
    let const_name = &paths.const_name;
    format!(
        "package {pkg}.menu;\n\
\n\
import {pkg}.ModMenus;\n\
import net.minecraft.network.FriendlyByteBuf;\n\
import net.minecraft.world.Container;\n\
import net.minecraft.world.SimpleContainer;\n\
import net.minecraft.world.entity.player.Inventory;\n\
import net.minecraft.world.entity.player.Player;\n\
import net.minecraft.world.inventory.AbstractContainerMenu;\n\
import net.minecraft.world.inventory.Slot;\n\
import net.minecraft.world.item.ItemStack;\n\
\n\
public class {menu_class} extends AbstractContainerMenu {{\n\
    private final Container container;\n\
\n\
    public {menu_class}(int containerId, Inventory playerInventory, FriendlyByteBuf extraData) {{\n\
        this(containerId, playerInventory, new SimpleContainer({custom_slot_count}));\n\
    }}\n\
\n\
    public {menu_class}(int containerId, Inventory playerInventory, Container container) {{\n\
        super(ModMenus.{const_name}.get(), containerId);\n\
        this.container = container;\n\
\n\
        {MARKER_MENU_SLOTS_START}\n\
        {MARKER_MENU_SLOTS_END}\n\
    }}\n\
\n\
    @Override\n\
    public ItemStack quickMoveStack(Player player, int index) {{\n\
        return ItemStack.EMPTY;\n\
    }}\n\
\n\
    @Override\n\
    public boolean stillValid(Player player) {{\n\
        return this.container.stillValid(player);\n\
    }}\n\
}}\n"
    )
}

fn upsert_menu_file(paths: &ScreenJavaPaths, spec: &ScreenSpec) -> Result<(), String> {
    let slot_count = count_custom_slots(spec);
    let (eol, mut src) = if paths.menu_path.is_file() {
        let raw = fs::read_to_string(&paths.menu_path)
            .map_err(|e| format!("Failed to read menu Java file {:?}: {}", paths.menu_path, e))?;
        (detect_line_ending(&raw), normalize_lf(&raw))
    } else {
        ("\n", build_menu_template(paths, slot_count))
    };

    let mod_menus_fqcn = format!("{}.ModMenus", paths.package_name);
    ensure_imports(
        &mut src,
        &[
            mod_menus_fqcn.as_str(),
            "net.minecraft.network.FriendlyByteBuf",
            "net.minecraft.world.Container",
            "net.minecraft.world.SimpleContainer",
            "net.minecraft.world.entity.player.Inventory",
            "net.minecraft.world.entity.player.Player",
            "net.minecraft.world.inventory.AbstractContainerMenu",
            "net.minecraft.world.inventory.Slot",
            "net.minecraft.world.item.ItemStack",
        ],
    );

    let slots_body = build_menu_slots_body(spec);
    replace_marker_body(
        &mut src,
        MARKER_MENU_SLOTS_START,
        MARKER_MENU_SLOTS_END,
        &slots_body,
    )?;

    write_java_file(&paths.menu_path, &restore_line_ending(src, eol))
}

// --- 4. client/gui/<ClassName>Screen.java ---

struct ButtonHookSpec {
    widget_id: String,
    method_name: String,
    label: String,
    x: i32,
    y: i32,
    w: i32,
    h: i32,
}

fn collect_button_hooks(spec: &ScreenSpec) -> Vec<ButtonHookSpec> {
    let mut used = HashSet::new();
    let mut out = Vec::new();
    for w in &spec.widgets {
        if w.widget_type != "button" {
            continue;
        }
        let fallback = format!("on{}", to_pascal_case(&w.id));
        let raw_hook = w.event_hook.as_deref().unwrap_or("");
        let base = sanitize_java_identifier(raw_hook, &fallback);
        let mut method_name = base.clone();
        let mut suffix = 2usize;
        while used.contains(&method_name) {
            method_name = format!("{base}_{suffix}");
            suffix += 1;
        }
        used.insert(method_name.clone());
        let label = w
            .label
            .as_deref()
            .filter(|s| !s.is_empty())
            .unwrap_or(&w.id)
            .to_string();
        out.push(ButtonHookSpec {
            widget_id: w.id.clone(),
            method_name,
            label,
            x: w.x,
            y: w.y,
            w: w.w,
            h: w.h,
        });
    }
    out
}

fn build_screen_widgets_body(spec: &ScreenSpec, hooks: &[ButtonHookSpec]) -> String {
    let mut lines = Vec::new();
    lines.push(format!("    private static final int GUI_WIDTH = {};", spec.width));
    lines.push(format!("    private static final int GUI_HEIGHT = {};", spec.height));
    lines.push(String::new());

    // init(): button widgets via Button.builder
    lines.push("    @Override".to_string());
    lines.push("    protected void init() {".to_string());
    lines.push("        super.init();".to_string());
    for btn in hooks {
        let escaped_label = escape_java_string(&btn.label);
        lines.push(format!("        // button: {}", btn.widget_id));
        lines.push("        this.addRenderableWidget(".to_string());
        lines.push(format!(
            "                Button.builder(Component.literal(\"{escaped_label}\"), button -> this.{}())",
            btn.method_name
        ));
        lines.push(format!(
            "                        .bounds(this.leftPos + {}, this.topPos + {}, {}, {})",
            btn.x, btn.y, btn.w, btn.h
        ));
        lines.push("                        .build()".to_string());
        lines.push("        );".to_string());
    }
    lines.push("    }".to_string());
    lines.push(String::new());

    // renderBg(): bind texture & progress rendering
    lines.push("    @Override".to_string());
    lines.push(
        "    protected void renderBg(GuiGraphics guiGraphics, float partialTick, int mouseX, int mouseY) {"
            .to_string(),
    );
    lines.push(
        "        guiGraphics.blit(TEXTURE, this.leftPos, this.topPos, 0, 0, this.imageWidth, this.imageHeight);"
            .to_string(),
    );
    for w in &spec.widgets {
        if w.widget_type == "progress" {
            lines.push(format!("        // progress: {} ({}x{})", w.id, w.w, w.h));
            lines.push(format!(
                "        guiGraphics.fill(this.leftPos + {}, this.topPos + {}, this.leftPos + {}, this.topPos + {}, 0x33FFFFFF);",
                w.x,
                w.y,
                w.x + w.w,
                w.y + w.h
            ));
        }
    }
    lines.push("    }".to_string());
    lines.push(String::new());

    // renderLabels(): label widgets
    lines.push("    @Override".to_string());
    lines.push(
        "    protected void renderLabels(GuiGraphics guiGraphics, int mouseX, int mouseY) {"
            .to_string(),
    );
    for w in &spec.widgets {
        if w.widget_type == "label" {
            let text = w.label.as_deref().filter(|s| !s.is_empty()).unwrap_or(&w.id);
            let escaped = escape_java_string(text);
            lines.push(format!("        // label: {}", w.id));
            lines.push(format!(
                "        guiGraphics.drawString(this.font, Component.literal(\"{escaped}\"), {}, {}, 0x404040, false);",
                w.x, w.y
            ));
        }
    }
    lines.push("    }".to_string());

    lines.join("\n")
}

fn build_screen_template(paths: &ScreenJavaPaths, id: &str) -> String {
    let pkg = &paths.package_name;
    let main_class = &paths.main_class;
    let menu_class = format!("{}Menu", paths.class_name);
    let screen_class = format!("{}Screen", paths.class_name);
    format!(
        "package {pkg}.client.gui;\n\
\n\
import {pkg}.{main_class};\n\
import {pkg}.menu.{menu_class};\n\
import net.minecraft.client.gui.GuiGraphics;\n\
import net.minecraft.client.gui.components.Button;\n\
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;\n\
import net.minecraft.network.chat.Component;\n\
import net.minecraft.resources.ResourceLocation;\n\
import net.minecraft.world.entity.player.Inventory;\n\
\n\
public class {screen_class} extends AbstractContainerScreen<{menu_class}> {{\n\
    private static final ResourceLocation TEXTURE =\n\
            new ResourceLocation({main_class}.MODID, \"textures/gui/{id}.png\");\n\
\n\
    public {screen_class}({menu_class} menu, Inventory playerInventory, Component title) {{\n\
        super(menu, playerInventory, title);\n\
        this.imageWidth = GUI_WIDTH;\n\
        this.imageHeight = GUI_HEIGHT;\n\
    }}\n\
\n\
    {MARKER_SCREEN_WIDGETS_START}\n\
    {MARKER_SCREEN_WIDGETS_END}\n\
\n\
    @Override\n\
    public void render(GuiGraphics guiGraphics, int mouseX, int mouseY, float partialTick) {{\n\
        this.renderBackground(guiGraphics);\n\
        super.render(guiGraphics, mouseX, mouseY, partialTick);\n\
        this.renderTooltip(guiGraphics, mouseX, mouseY);\n\
    }}\n\
}}\n"
    )
}

fn has_method_declaration(src: &str, method_name: &str) -> bool {
    let needle = format!("void {}", method_name);
    for (idx, _) in src.match_indices(&needle) {
        let rest = &src[idx + needle.len()..];
        let after_ws = rest.trim_start_matches([' ', '\t']);
        if after_ws.starts_with('(') {
            return true;
        }
    }
    false
}

fn upsert_screen_file(paths: &ScreenJavaPaths, spec: &ScreenSpec, id: &str) -> Result<(), String> {
    let (eol, mut src) = if paths.screen_path.is_file() {
        let raw = fs::read_to_string(&paths.screen_path)
            .map_err(|e| format!("Failed to read screen Java file {:?}: {}", paths.screen_path, e))?;
        (detect_line_ending(&raw), normalize_lf(&raw))
    } else {
        ("\n", build_screen_template(paths, id))
    };

    let main_fqcn = format!("{}.{}", paths.package_name, paths.main_class);
    let menu_fqcn = format!("{}.menu.{}Menu", paths.package_name, paths.class_name);
    ensure_imports(
        &mut src,
        &[
            main_fqcn.as_str(),
            menu_fqcn.as_str(),
            "net.minecraft.client.gui.GuiGraphics",
            "net.minecraft.client.gui.components.Button",
            "net.minecraft.client.gui.screens.inventory.AbstractContainerScreen",
            "net.minecraft.network.chat.Component",
            "net.minecraft.resources.ResourceLocation",
            "net.minecraft.world.entity.player.Inventory",
        ],
    );

    let hooks = collect_button_hooks(spec);
    let body = build_screen_widgets_body(spec, &hooks);
    replace_marker_body(
        &mut src,
        MARKER_SCREEN_WIDGETS_START,
        MARKER_SCREEN_WIDGETS_END,
        &body,
    )?;

    // Append missing button hook stubs OUTSIDE the marker block so user edits are never overwritten.
    for btn in &hooks {
        if !has_method_declaration(&src, &btn.method_name) {
            let stub = format!(
                "    private void {}() {{\n        // TODO: Handle button '{}' click\n    }}\n",
                btn.method_name, btn.widget_id
            );
            insert_before_class_close(&mut src, &stub)?;
        }
    }

    write_java_file(&paths.screen_path, &restore_line_ending(src, eol))
}

// --- Public Entrypoints ---

pub(crate) fn sync_screen_java_files(
    ctx: &ProjectContext,
    id: &str,
    spec: &ScreenSpec,
) -> Result<GeneratedScreenJava, String> {
    let paths = resolve_screen_java_paths(ctx, id)?;
    upsert_menu_file(&paths, spec)?;
    upsert_screen_file(&paths, spec, id)?;
    upsert_mod_menus_file(&paths, id)?;
    upsert_main_mod_screen_wiring(ctx, &paths)?;

    let written_files = vec![
        paths.menu_path.clone(),
        paths.screen_path.clone(),
        paths.mod_menus_path.clone(),
        ctx.main_file.clone(),
    ];

    Ok(GeneratedScreenJava {
        class_name: paths.class_name,
        mod_menus_path: paths.mod_menus_path,
        menu_path: paths.menu_path,
        screen_path: paths.screen_path,
        written_files,
    })
}

pub(crate) fn remove_screen_java_files(ctx: &ProjectContext, id: &str) -> Result<(), String> {
    let paths = resolve_screen_java_paths(ctx, id)?;
    remove_main_mod_screen_wiring(ctx, &paths)?;
    remove_from_mod_menus_file(&paths, id)?;

    for path in [&paths.menu_path, &paths.screen_path] {
        if path.is_file() {
            fs::remove_file(path)
                .map_err(|e| format!("Failed to remove generated Java file {:?}: {}", path, e))?;
        }
    }

    Ok(())
}
