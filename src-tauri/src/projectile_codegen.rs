use crate::mod_elements::{
    detect_line_ending, ensure_imports, ensure_register_in_constructor, find_after_statement,
    find_marker_span, insert_before_class_close, normalize_lf, remove_marker_statements,
    to_const_name, update_creative_tab_marker, upsert_marker_statements, ProjectContext,
};
use crate::projectiles::ProjectileSpec;
use crate::screen_codegen::{
    escape_java_string, extract_main_class_name, extract_package_name, remove_unused_import,
    replace_marker_body, restore_line_ending, to_pascal_case, write_java_file,
};
use std::fs;
use std::path::PathBuf;

pub(crate) const MARKER_ENTITIES_START: &str = "// <noircraft:entities-start>";
pub(crate) const MARKER_ENTITIES_END: &str = "// <noircraft:entities-end>";
pub(crate) const MARKER_MOD_ITEMS_START: &str = "// <noircraft:items-start>";
pub(crate) const MARKER_MOD_ITEMS_END: &str = "// <noircraft:items-end>";
pub(crate) const MARKER_CLIENT_RENDERERS_START: &str =
    "// <noircraft:client-entity-renderers-start>";
pub(crate) const MARKER_CLIENT_RENDERERS_END: &str = "// <noircraft:client-entity-renderers-end>";
pub(crate) const MARKER_PROJECTILE_PARAMS_START: &str = "// <noircraft:projectile-params-start>";
pub(crate) const MARKER_PROJECTILE_PARAMS_END: &str = "// <noircraft:projectile-params-end>";
pub(crate) const MARKER_WEAPON_PARAMS_START: &str = "// <noircraft:weapon-params-start>";
pub(crate) const MARKER_WEAPON_PARAMS_END: &str = "// <noircraft:weapon-params-end>";

pub(crate) struct ProjectileJavaPaths {
    pub(crate) package_name: String,
    pub(crate) main_class: String,
    pub(crate) class_name: String,
    pub(crate) const_name: String,
    pub(crate) entity_const: String,
    pub(crate) entity_registry_id: String,
    pub(crate) mod_entities_path: PathBuf,
    pub(crate) mod_items_path: PathBuf,
    pub(crate) entity_path: PathBuf,
    pub(crate) weapon_path: PathBuf,
}

pub(crate) struct GeneratedProjectileJava {
    pub(crate) class_name: String,
    pub(crate) mod_entities_path: PathBuf,
    pub(crate) mod_items_path: PathBuf,
    pub(crate) entity_path: PathBuf,
    pub(crate) weapon_path: PathBuf,
    pub(crate) written_files: Vec<PathBuf>,
}

fn fmt_float_literal(value: f32) -> String {
    let clean = if value.is_finite() { value } else { 0.0 };
    let s = format!("{:.4}", clean);
    let trimmed = s.trim_end_matches('0').trim_end_matches('.');
    if trimmed.contains('.') {
        format!("{}F", trimmed)
    } else {
        format!("{}.0F", if trimmed.is_empty() { "0" } else { trimmed })
    }
}

fn fmt_double_literal(value: f32) -> String {
    let clean = if value.is_finite() { value as f64 } else { 0.0 };
    let s = format!("{:.4}", clean);
    let trimmed = s.trim_end_matches('0').trim_end_matches('.');
    if trimmed.contains('.') {
        format!("{}D", trimmed)
    } else {
        format!("{}.0D", if trimmed.is_empty() { "0" } else { trimmed })
    }
}

pub(crate) fn resolve_projectile_java_paths(
    ctx: &ProjectContext,
    id: &str,
) -> Result<ProjectileJavaPaths, String> {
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
    let entity_const = format!("{}_PROJECTILE", const_name);
    let entity_registry_id = format!("{}_projectile", id);

    Ok(ProjectileJavaPaths {
        package_name,
        main_class,
        class_name: class_name.clone(),
        const_name,
        entity_const,
        entity_registry_id,
        mod_entities_path: pkg_dir.join("ModEntities.java"),
        mod_items_path: pkg_dir.join("ModItems.java"),
        entity_path: pkg_dir
            .join("entity")
            .join(format!("{}ProjectileEntity.java", class_name)),
        weapon_path: pkg_dir
            .join("item")
            .join(format!("{}WeaponItem.java", class_name)),
    })
}

// --- 1. ModEntities.java ---

fn build_mod_entities_template(pkg: &str, main_class: &str) -> String {
    format!(
        "package {pkg};\n\
\n\
import net.minecraft.world.entity.EntityType;\n\
import net.minecraft.world.entity.MobCategory;\n\
import net.minecraftforge.eventbus.api.IEventBus;\n\
import net.minecraftforge.registries.DeferredRegister;\n\
import net.minecraftforge.registries.ForgeRegistries;\n\
import net.minecraftforge.registries.RegistryObject;\n\
\n\
public class ModEntities {{\n\
    public static final DeferredRegister<EntityType<?>> ENTITIES =\n\
            DeferredRegister.create(ForgeRegistries.ENTITY_TYPES, {main_class}.MODID);\n\
\n\
    {MARKER_ENTITIES_START}\n\
    {MARKER_ENTITIES_END}\n\
\n\
    public static void register(IEventBus eventBus) {{\n\
        ENTITIES.register(eventBus);\n\
    }}\n\
}}\n"
    )
}

fn upsert_mod_entities_file(paths: &ProjectileJavaPaths) -> Result<(), String> {
    let entity_class = format!("{}ProjectileEntity", paths.class_name);
    let entity_fqcn = format!("{}.entity.{}", paths.package_name, entity_class);
    let (eol, mut src) = if paths.mod_entities_path.is_file() {
        let raw = fs::read_to_string(&paths.mod_entities_path)
            .map_err(|e| format!("Failed to read ModEntities.java: {}", e))?;
        (detect_line_ending(&raw), normalize_lf(&raw))
    } else {
        (
            "\n",
            build_mod_entities_template(&paths.package_name, &paths.main_class),
        )
    };

    ensure_imports(
        &mut src,
        &[
            "net.minecraft.world.entity.EntityType",
            "net.minecraft.world.entity.MobCategory",
            "net.minecraftforge.eventbus.api.IEventBus",
            "net.minecraftforge.registries.DeferredRegister",
            "net.minecraftforge.registries.ForgeRegistries",
            "net.minecraftforge.registries.RegistryObject",
            entity_fqcn.as_str(),
        ],
    );

    if find_marker_span(&src, MARKER_ENTITIES_START, MARKER_ENTITIES_END).is_none() {
        let snippet = format!("    {}\n    {}\n", MARKER_ENTITIES_START, MARKER_ENTITIES_END);
        if let Some(pos) = find_after_statement(&src, "DeferredRegister<EntityType<?>> ENTITIES") {
            src.insert_str(pos, &format!("\n{}", snippet));
        } else {
            insert_before_class_close(&mut src, &snippet)?;
        }
    }

    let stmt = format!(
        "    public static final RegistryObject<EntityType<{entity_class}>> {} =\n            ENTITIES.register(\"{}\", () -> EntityType.Builder.<{entity_class}>of({entity_class}::new, MobCategory.MISC)\n                    .sized(0.25F, 0.25F)\n                    .clientTrackingRange(64)\n                    .updateInterval(10)\n                    .build(\"{}\"));\n",
        paths.entity_const, paths.entity_registry_id, paths.entity_registry_id
    );
    let id_pat = format!("\"{}\"", paths.entity_registry_id);
    let decl_pat = format!("> {} =", paths.entity_const);
    let decl_pat_tight = format!("> {}=", paths.entity_const);

    upsert_marker_statements(
        &mut src,
        MARKER_ENTITIES_START,
        MARKER_ENTITIES_END,
        |s| {
            (s.contains("ENTITIES.register(") && s.contains(&id_pat))
                || s.contains(&decl_pat)
                || s.contains(&decl_pat_tight)
        },
        vec![stmt],
    )?;

    write_java_file(&paths.mod_entities_path, &restore_line_ending(src, eol))
}

fn remove_from_mod_entities_file(paths: &ProjectileJavaPaths) -> Result<(), String> {
    if !paths.mod_entities_path.is_file() {
        return Ok(());
    }
    let raw = fs::read_to_string(&paths.mod_entities_path)
        .map_err(|e| format!("Failed to read ModEntities.java: {}", e))?;
    let eol = detect_line_ending(&raw);
    let mut src = normalize_lf(&raw);

    let id_pat = format!("\"{}\"", paths.entity_registry_id);
    let decl_pat = format!("> {} =", paths.entity_const);
    let decl_pat_tight = format!("> {}=", paths.entity_const);

    remove_marker_statements(
        &mut src,
        MARKER_ENTITIES_START,
        MARKER_ENTITIES_END,
        |s| {
            (s.contains("ENTITIES.register(") && s.contains(&id_pat))
                || s.contains(&decl_pat)
                || s.contains(&decl_pat_tight)
        },
    )?;

    let entity_class = format!("{}ProjectileEntity", paths.class_name);
    let entity_fqcn = format!("{}.entity.{}", paths.package_name, entity_class);
    remove_unused_import(&mut src, &entity_fqcn, &entity_class);

    write_java_file(&paths.mod_entities_path, &restore_line_ending(src, eol))
}

// --- 2. ModItems.java ---

fn build_mod_items_template(pkg: &str, main_class: &str) -> String {
    format!(
        "package {pkg};\n\
\n\
import net.minecraft.world.item.Item;\n\
import net.minecraftforge.eventbus.api.IEventBus;\n\
import net.minecraftforge.registries.DeferredRegister;\n\
import net.minecraftforge.registries.ForgeRegistries;\n\
import net.minecraftforge.registries.RegistryObject;\n\
\n\
public class ModItems {{\n\
    public static final DeferredRegister<Item> ITEMS =\n\
            DeferredRegister.create(ForgeRegistries.ITEMS, {main_class}.MODID);\n\
\n\
    {MARKER_MOD_ITEMS_START}\n\
    {MARKER_MOD_ITEMS_END}\n\
\n\
    public static void register(IEventBus eventBus) {{\n\
        ITEMS.register(eventBus);\n\
    }}\n\
}}\n"
    )
}

fn upsert_mod_items_file(
    paths: &ProjectileJavaPaths,
    id: &str,
    spec: &ProjectileSpec,
) -> Result<(), String> {
    let weapon_class = format!("{}WeaponItem", paths.class_name);
    let weapon_fqcn = format!("{}.item.{}", paths.package_name, weapon_class);
    let (eol, mut src) = if paths.mod_items_path.is_file() {
        let raw = fs::read_to_string(&paths.mod_items_path)
            .map_err(|e| format!("Failed to read ModItems.java: {}", e))?;
        (detect_line_ending(&raw), normalize_lf(&raw))
    } else {
        (
            "\n",
            build_mod_items_template(&paths.package_name, &paths.main_class),
        )
    };

    ensure_imports(
        &mut src,
        &[
            "net.minecraft.world.item.Item",
            "net.minecraftforge.eventbus.api.IEventBus",
            "net.minecraftforge.registries.DeferredRegister",
            "net.minecraftforge.registries.ForgeRegistries",
            "net.minecraftforge.registries.RegistryObject",
            weapon_fqcn.as_str(),
        ],
    );

    if find_marker_span(&src, MARKER_MOD_ITEMS_START, MARKER_MOD_ITEMS_END).is_none() {
        let snippet = format!("    {}\n    {}\n", MARKER_MOD_ITEMS_START, MARKER_MOD_ITEMS_END);
        if let Some(pos) = find_after_statement(&src, "DeferredRegister<Item> ITEMS") {
            src.insert_str(pos, &format!("\n{}", snippet));
        } else {
            insert_before_class_close(&mut src, &snippet)?;
        }
    }

    let stacks = if spec.mode == "throwable" { 16 } else { 1 };
    let stmt = format!(
        "    public static final RegistryObject<Item> {} =\n            ITEMS.register(\"{id}\", () -> new {weapon_class}(new Item.Properties().stacksTo({stacks})));\n",
        paths.const_name
    );
    let id_pat = format!("\"{}\"", id);
    let decl_pat = format!("> {} =", paths.const_name);
    let decl_pat_tight = format!("> {}=", paths.const_name);

    upsert_marker_statements(
        &mut src,
        MARKER_MOD_ITEMS_START,
        MARKER_MOD_ITEMS_END,
        |s| {
            (s.contains("ITEMS.register(") && s.contains(&id_pat))
                || s.contains(&decl_pat)
                || s.contains(&decl_pat_tight)
        },
        vec![stmt],
    )?;

    write_java_file(&paths.mod_items_path, &restore_line_ending(src, eol))
}

fn remove_from_mod_items_file(paths: &ProjectileJavaPaths, id: &str) -> Result<(), String> {
    if !paths.mod_items_path.is_file() {
        return Ok(());
    }
    let raw = fs::read_to_string(&paths.mod_items_path)
        .map_err(|e| format!("Failed to read ModItems.java: {}", e))?;
    let eol = detect_line_ending(&raw);
    let mut src = normalize_lf(&raw);

    let id_pat = format!("\"{}\"", id);
    let decl_pat = format!("> {} =", paths.const_name);
    let decl_pat_tight = format!("> {}=", paths.const_name);

    remove_marker_statements(
        &mut src,
        MARKER_MOD_ITEMS_START,
        MARKER_MOD_ITEMS_END,
        |s| {
            (s.contains("ITEMS.register(") && s.contains(&id_pat))
                || s.contains(&decl_pat)
                || s.contains(&decl_pat_tight)
        },
    )?;

    let weapon_class = format!("{}WeaponItem", paths.class_name);
    let weapon_fqcn = format!("{}.item.{}", paths.package_name, weapon_class);
    remove_unused_import(&mut src, &weapon_fqcn, &weapon_class);

    write_java_file(&paths.mod_items_path, &restore_line_ending(src, eol))
}

// --- 3. Main Mod Class wiring ---

fn ensure_client_entity_renderers_marker(src: &mut String, main_class: &str) -> Result<(), String> {
    if find_marker_span(
        src,
        MARKER_CLIENT_RENDERERS_START,
        MARKER_CLIENT_RENDERERS_END,
    )
    .is_some()
    {
        return Ok(());
    }

    let block = format!(
        "    @Mod.EventBusSubscriber(modid = {main_class}.MODID, bus = Mod.EventBusSubscriber.Bus.MOD, value = Dist.CLIENT)\n\
    public static class ClientEntityEvents {{\n\
        @SubscribeEvent\n\
        public static void onRegisterRenderers(EntityRenderersEvent.RegisterRenderers event) {{\n\
            {MARKER_CLIENT_RENDERERS_START}\n\
            {MARKER_CLIENT_RENDERERS_END}\n\
        }}\n\
    }}\n"
    );
    insert_before_class_close(src, &block)
}

fn upsert_main_mod_projectile_wiring(
    ctx: &ProjectContext,
    paths: &ProjectileJavaPaths,
) -> Result<(), String> {
    let raw = fs::read_to_string(&ctx.main_file)
        .map_err(|e| format!("Failed to read main mod class {:?}: {}", ctx.main_file, e))?;
    let eol = detect_line_ending(&raw);
    let mut src = normalize_lf(&raw);

    ensure_imports(
        &mut src,
        &[
            "net.minecraft.client.renderer.entity.ThrownItemRenderer",
            "net.minecraft.world.item.CreativeModeTabs",
            "net.minecraftforge.api.distmarker.Dist",
            "net.minecraftforge.client.event.EntityRenderersEvent",
            "net.minecraftforge.eventbus.api.SubscribeEvent",
            "net.minecraftforge.fml.common.Mod",
        ],
    );

    ensure_register_in_constructor(&mut src, "ModEntities.register(modEventBus);");
    ensure_register_in_constructor(&mut src, "ModItems.register(modEventBus);");
    ensure_client_entity_renderers_marker(&mut src, &paths.main_class)?;

    let entity_ref = format!("ModEntities.{}.get()", paths.entity_const);
    let stmt = format!(
        "            event.registerEntityRenderer({entity_ref}, ThrownItemRenderer::new);\n"
    );
    upsert_marker_statements(
        &mut src,
        MARKER_CLIENT_RENDERERS_START,
        MARKER_CLIENT_RENDERERS_END,
        |s| s.contains(&entity_ref),
        vec![stmt],
    )?;

    let creative_entry = format!("ModItems.{}", paths.const_name);
    update_creative_tab_marker(&mut src, &creative_entry, &[], Some("COMBAT"))?;

    write_java_file(&ctx.main_file, &restore_line_ending(src, eol))
}

fn remove_main_mod_projectile_wiring(
    ctx: &ProjectContext,
    paths: &ProjectileJavaPaths,
) -> Result<(), String> {
    if !ctx.main_file.is_file() {
        return Ok(());
    }
    let raw = fs::read_to_string(&ctx.main_file)
        .map_err(|e| format!("Failed to read main mod class {:?}: {}", ctx.main_file, e))?;
    let eol = detect_line_ending(&raw);
    let mut src = normalize_lf(&raw);

    let entity_ref = format!("ModEntities.{}.get()", paths.entity_const);
    let _ = remove_marker_statements(
        &mut src,
        MARKER_CLIENT_RENDERERS_START,
        MARKER_CLIENT_RENDERERS_END,
        |s| s.contains(&entity_ref),
    );

    let creative_entry = format!("ModItems.{}", paths.const_name);
    let _ = update_creative_tab_marker(&mut src, &creative_entry, &[], None);

    write_java_file(&ctx.main_file, &restore_line_ending(src, eol))
}

// --- 4. entity/<ClassName>ProjectileEntity.java ---

fn build_projectile_params_body(spec: &ProjectileSpec) -> String {
    let damage = fmt_float_literal(spec.damage);
    let max_range = fmt_double_literal(spec.max_range);
    let use_gravity = if spec.gravity { "true" } else { "false" };
    let explosion = fmt_float_literal(spec.explosion_power);
    format!(
        "    private static final float DAMAGE = {damage};\n\
    private static final double MAX_RANGE = {max_range};\n\
    private static final boolean USE_GRAVITY = {use_gravity};\n\
    private static final float EXPLOSION_POWER = {explosion};"
    )
}

fn build_projectile_entity_template(paths: &ProjectileJavaPaths) -> String {
    let pkg = &paths.package_name;
    let entity_class = format!("{}ProjectileEntity", paths.class_name);
    let entity_const = &paths.entity_const;
    let item_const = &paths.const_name;
    format!(
        "package {pkg}.entity;\n\
\n\
import {pkg}.ModEntities;\n\
import {pkg}.ModItems;\n\
import net.minecraft.nbt.CompoundTag;\n\
import net.minecraft.world.entity.EntityType;\n\
import net.minecraft.world.entity.LivingEntity;\n\
import net.minecraft.world.entity.projectile.ThrowableItemProjectile;\n\
import net.minecraft.world.item.Item;\n\
import net.minecraft.world.level.Level;\n\
import net.minecraft.world.phys.EntityHitResult;\n\
import net.minecraft.world.phys.HitResult;\n\
import net.minecraft.world.phys.Vec3;\n\
\n\
public class {entity_class} extends ThrowableItemProjectile {{\n\
    {MARKER_PROJECTILE_PARAMS_START}\n\
    {MARKER_PROJECTILE_PARAMS_END}\n\
\n\
    private Vec3 spawnPos = Vec3.ZERO;\n\
    private boolean hasSpawnPos = false;\n\
    private boolean impactHandled = false;\n\
\n\
    public {entity_class}(EntityType<? extends {entity_class}> type, Level level) {{\n\
        super(type, level);\n\
        this.setNoGravity(!USE_GRAVITY);\n\
    }}\n\
\n\
    public {entity_class}(Level level, LivingEntity shooter) {{\n\
        super(ModEntities.{entity_const}.get(), shooter, level);\n\
        this.setNoGravity(!USE_GRAVITY);\n\
        this.recordSpawnPosition();\n\
    }}\n\
\n\
    public {entity_class}(Level level, double x, double y, double z) {{\n\
        super(ModEntities.{entity_const}.get(), x, y, z, level);\n\
        this.setNoGravity(!USE_GRAVITY);\n\
        this.recordSpawnPosition();\n\
    }}\n\
\n\
    public void recordSpawnPosition() {{\n\
        this.spawnPos = this.position();\n\
        this.hasSpawnPos = true;\n\
    }}\n\
\n\
    @Override\n\
    protected Item getDefaultItem() {{\n\
        return ModItems.{item_const}.get();\n\
    }}\n\
\n\
    @Override\n\
    public void tick() {{\n\
        super.tick();\n\
        if (!this.level().isClientSide) {{\n\
            if (!this.hasSpawnPos) {{\n\
                this.recordSpawnPosition();\n\
            }}\n\
            if (this.position().distanceToSqr(this.spawnPos) > MAX_RANGE * MAX_RANGE) {{\n\
                this.discard();\n\
            }}\n\
        }}\n\
    }}\n\
\n\
    @Override\n\
    protected void onHitEntity(EntityHitResult result) {{\n\
        super.onHitEntity(result);\n\
        result.getEntity().hurt(this.damageSources().thrown(this, this.getOwner()), DAMAGE);\n\
    }}\n\
\n\
    @Override\n\
    protected void onHit(HitResult result) {{\n\
        super.onHit(result);\n\
        if (!this.level().isClientSide && !this.impactHandled) {{\n\
            this.impactHandled = true;\n\
            if (EXPLOSION_POWER > 0.0F) {{\n\
                this.level().explode(\n\
                        this,\n\
                        this.getX(),\n\
                        this.getY(),\n\
                        this.getZ(),\n\
                        EXPLOSION_POWER,\n\
                        Level.ExplosionInteraction.NONE\n\
                );\n\
            }}\n\
            this.discard();\n\
        }}\n\
    }}\n\
\n\
    @Override\n\
    public void addAdditionalSaveData(CompoundTag tag) {{\n\
        super.addAdditionalSaveData(tag);\n\
        tag.putBoolean(\"HasSpawnPos\", this.hasSpawnPos);\n\
        tag.putDouble(\"SpawnX\", this.spawnPos.x);\n\
        tag.putDouble(\"SpawnY\", this.spawnPos.y);\n\
        tag.putDouble(\"SpawnZ\", this.spawnPos.z);\n\
    }}\n\
\n\
    @Override\n\
    public void readAdditionalSaveData(CompoundTag tag) {{\n\
        super.readAdditionalSaveData(tag);\n\
        this.hasSpawnPos = tag.getBoolean(\"HasSpawnPos\");\n\
        if (this.hasSpawnPos) {{\n\
            this.spawnPos = new Vec3(\n\
                    tag.getDouble(\"SpawnX\"),\n\
                    tag.getDouble(\"SpawnY\"),\n\
                    tag.getDouble(\"SpawnZ\")\n\
            );\n\
        }}\n\
    }}\n\
}}\n"
    )
}

fn upsert_projectile_entity_file(
    paths: &ProjectileJavaPaths,
    spec: &ProjectileSpec,
) -> Result<(), String> {
    let (eol, mut src) = if paths.entity_path.is_file() {
        let raw = fs::read_to_string(&paths.entity_path)
            .map_err(|e| format!("Failed to read entity Java file {:?}: {}", paths.entity_path, e))?;
        (detect_line_ending(&raw), normalize_lf(&raw))
    } else {
        ("\n", build_projectile_entity_template(paths))
    };

    let body = build_projectile_params_body(spec);
    replace_marker_body(
        &mut src,
        MARKER_PROJECTILE_PARAMS_START,
        MARKER_PROJECTILE_PARAMS_END,
        &body,
    )?;

    write_java_file(&paths.entity_path, &restore_line_ending(src, eol))
}

// --- 5. item/<ClassName>WeaponItem.java ---

fn build_weapon_params_body(spec: &ProjectileSpec) -> String {
    let mode = escape_java_string(&spec.mode);
    let pose = escape_java_string(&spec.hold_pose);
    let consume = if spec.consume_on_use { "true" } else { "false" };
    let cooldown = spec.cooldown_ticks;
    let pellets = spec.pellet_count.max(1);
    let velocity = fmt_float_literal(spec.velocity);
    let spread = fmt_float_literal(spec.spread_degrees);
    let mx = fmt_double_literal(spec.muzzle_offset[0]);
    let my = fmt_double_literal(spec.muzzle_offset[1]);
    let mz = fmt_double_literal(spec.muzzle_offset[2]);
    let ammo = escape_java_string(spec.ammo_item_id.as_deref().unwrap_or(""));
    format!(
        "    private static final String MODE = \"{mode}\";\n\
    private static final String HOLD_POSE = \"{pose}\";\n\
    private static final boolean CONSUME_ON_USE = {consume};\n\
    private static final int COOLDOWN_TICKS = {cooldown};\n\
    private static final int PELLET_COUNT = {pellets};\n\
    private static final float VELOCITY = {velocity};\n\
    private static final float SPREAD_DEGREES = {spread};\n\
    private static final double MUZZLE_OFFSET_X = {mx};\n\
    private static final double MUZZLE_OFFSET_Y = {my};\n\
    private static final double MUZZLE_OFFSET_Z = {mz};\n\
    private static final String AMMO_ITEM_ID = \"{ammo}\";"
    )
}

fn build_weapon_item_template(paths: &ProjectileJavaPaths) -> String {
    let pkg = &paths.package_name;
    let weapon_class = format!("{}WeaponItem", paths.class_name);
    let entity_class = format!("{}ProjectileEntity", paths.class_name);
    format!(
        "package {pkg}.item;\n\
\n\
import {pkg}.entity.{entity_class};\n\
import java.util.function.Consumer;\n\
import net.minecraft.client.model.HumanoidModel;\n\
import net.minecraft.resources.ResourceLocation;\n\
import net.minecraft.sounds.SoundEvents;\n\
import net.minecraft.sounds.SoundSource;\n\
import net.minecraft.util.RandomSource;\n\
import net.minecraft.world.InteractionHand;\n\
import net.minecraft.world.InteractionResultHolder;\n\
import net.minecraft.world.entity.LivingEntity;\n\
import net.minecraft.world.entity.player.Player;\n\
import net.minecraft.world.item.Item;\n\
import net.minecraft.world.item.ItemStack;\n\
import net.minecraft.world.level.Level;\n\
import net.minecraft.world.phys.Vec3;\n\
import net.minecraftforge.client.extensions.common.IClientItemExtensions;\n\
import net.minecraftforge.registries.ForgeRegistries;\n\
\n\
public class {weapon_class} extends Item {{\n\
    {MARKER_WEAPON_PARAMS_START}\n\
    {MARKER_WEAPON_PARAMS_END}\n\
\n\
    public {weapon_class}(Properties properties) {{\n\
        super(properties);\n\
    }}\n\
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
\n\
    @Override\n\
    public InteractionResultHolder<ItemStack> use(Level level, Player player, InteractionHand hand) {{\n\
        ItemStack stack = player.getItemInHand(hand);\n\
        boolean isRanged = \"ranged\".equals(MODE);\n\
\n\
        if (isRanged && !AMMO_ITEM_ID.isEmpty() && !player.getAbilities().instabuild) {{\n\
            if (!consumeAmmo(player, AMMO_ITEM_ID)) {{\n\
                return InteractionResultHolder.fail(stack);\n\
            }}\n\
        }}\n\
\n\
        level.playSound(\n\
                null,\n\
                player.getX(),\n\
                player.getY(),\n\
                player.getZ(),\n\
                isRanged ? SoundEvents.CROSSBOW_SHOOT : SoundEvents.SNOWBALL_THROW,\n\
                SoundSource.PLAYERS,\n\
                0.7F,\n\
                0.9F + level.getRandom().nextFloat() * 0.2F\n\
        );\n\
\n\
        if (!level.isClientSide) {{\n\
            Vec3 forward = player.getLookAngle().normalize();\n\
            Vec3 worldUp = Math.abs(forward.y) > 0.99D ? new Vec3(1.0D, 0.0D, 0.0D) : new Vec3(0.0D, 1.0D, 0.0D);\n\
            Vec3 right = forward.cross(worldUp).normalize();\n\
            Vec3 up = right.cross(forward).normalize();\n\
\n\
            Vec3 muzzlePos = player.getEyePosition()\n\
                    .add(right.scale(MUZZLE_OFFSET_X))\n\
                    .add(up.scale(MUZZLE_OFFSET_Y))\n\
                    .add(forward.scale(MUZZLE_OFFSET_Z));\n\
\n\
            int count = isRanged ? Math.max(1, PELLET_COUNT) : 1;\n\
            RandomSource random = level.getRandom();\n\
            for (int i = 0; i < count; i++) {{\n\
                Vec3 dir = applySpread(forward, right, up, SPREAD_DEGREES, random);\n\
                {entity_class} projectile = new {entity_class}(level, player);\n\
                projectile.setItem(stack.copy());\n\
                projectile.setPos(muzzlePos.x, muzzlePos.y, muzzlePos.z);\n\
                projectile.recordSpawnPosition();\n\
                projectile.setDeltaMovement(dir.scale(VELOCITY));\n\
                level.addFreshEntity(projectile);\n\
            }}\n\
        }}\n\
\n\
        if (COOLDOWN_TICKS > 0) {{\n\
            player.getCooldowns().addCooldown(this, COOLDOWN_TICKS);\n\
        }}\n\
\n\
        if (!isRanged && CONSUME_ON_USE && !player.getAbilities().instabuild) {{\n\
            stack.shrink(1);\n\
        }}\n\
\n\
        return InteractionResultHolder.sidedSuccess(stack, level.isClientSide());\n\
    }}\n\
\n\
    private static Vec3 applySpread(Vec3 forward, Vec3 right, Vec3 up, float spreadDegrees, RandomSource random) {{\n\
        if (spreadDegrees <= 0.0F) {{\n\
            return forward;\n\
        }}\n\
        double maxTan = Math.tan(Math.toRadians(spreadDegrees));\n\
        double angle = random.nextDouble() * Math.PI * 2.0D;\n\
        double radius = Math.sqrt(random.nextDouble()) * maxTan;\n\
        return forward\n\
                .add(right.scale(Math.cos(angle) * radius))\n\
                .add(up.scale(Math.sin(angle) * radius))\n\
                .normalize();\n\
    }}\n\
\n\
    private static boolean consumeAmmo(Player player, String ammoId) {{\n\
        ResourceLocation key = ResourceLocation.tryParse(ammoId);\n\
        if (key == null) {{\n\
            return false;\n\
        }}\n\
        Item ammoItem = ForgeRegistries.ITEMS.getValue(key);\n\
        if (ammoItem == null) {{\n\
            return false;\n\
        }}\n\
        for (int i = 0; i < player.getInventory().getContainerSize(); i++) {{\n\
            ItemStack invStack = player.getInventory().getItem(i);\n\
            if (invStack.is(ammoItem)) {{\n\
                invStack.shrink(1);\n\
                return true;\n\
            }}\n\
        }}\n\
        return false;\n\
    }}\n\
}}\n"
    )
}

fn upsert_weapon_item_file(
    paths: &ProjectileJavaPaths,
    spec: &ProjectileSpec,
) -> Result<(), String> {
    let (eol, mut src) = if paths.weapon_path.is_file() {
        let raw = fs::read_to_string(&paths.weapon_path)
            .map_err(|e| format!("Failed to read weapon Java file {:?}: {}", paths.weapon_path, e))?;
        (detect_line_ending(&raw), normalize_lf(&raw))
    } else {
        ("\n", build_weapon_item_template(paths))
    };

    let body = build_weapon_params_body(spec);
    replace_marker_body(
        &mut src,
        MARKER_WEAPON_PARAMS_START,
        MARKER_WEAPON_PARAMS_END,
        &body,
    )?;

    write_java_file(&paths.weapon_path, &restore_line_ending(src, eol))
}

// --- Public Entrypoints ---

pub(crate) fn sync_projectile_java_files(
    ctx: &ProjectContext,
    id: &str,
    spec: &ProjectileSpec,
) -> Result<GeneratedProjectileJava, String> {
    let paths = resolve_projectile_java_paths(ctx, id)?;
    upsert_projectile_entity_file(&paths, spec)?;
    upsert_weapon_item_file(&paths, spec)?;
    upsert_mod_entities_file(&paths)?;
    upsert_mod_items_file(&paths, id, spec)?;
    upsert_main_mod_projectile_wiring(ctx, &paths)?;

    let written_files = vec![
        paths.entity_path.clone(),
        paths.weapon_path.clone(),
        paths.mod_entities_path.clone(),
        paths.mod_items_path.clone(),
        ctx.main_file.clone(),
    ];

    Ok(GeneratedProjectileJava {
        class_name: paths.class_name,
        mod_entities_path: paths.mod_entities_path,
        mod_items_path: paths.mod_items_path,
        entity_path: paths.entity_path,
        weapon_path: paths.weapon_path,
        written_files,
    })
}

pub(crate) fn remove_projectile_java_files(ctx: &ProjectContext, id: &str) -> Result<(), String> {
    let paths = resolve_projectile_java_paths(ctx, id)?;
    remove_main_mod_projectile_wiring(ctx, &paths)?;
    remove_from_mod_entities_file(&paths)?;
    remove_from_mod_items_file(&paths, id)?;

    for path in [&paths.entity_path, &paths.weapon_path] {
        if path.is_file() {
            fs::remove_file(path)
                .map_err(|e| format!("Failed to remove generated Java file {:?}: {}", path, e))?;
        }
    }

    Ok(())
}
