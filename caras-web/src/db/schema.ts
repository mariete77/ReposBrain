import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  customType,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

/* ───────────── Tablas de Better Auth (usuario, sesión, 2FA…) ───────────── */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  twoFactorEnabled: boolean("two_factor_enabled").default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

export const twoFactor = pgTable(
  "two_factor",
  {
    id: text("id").primaryKey(),
    secret: text("secret").notNull(),
    backupCodes: text("backup_codes").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    verified: boolean("verified").default(true),
    failedVerificationCount: integer("failed_verification_count").default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
  },
  (t) => [index("two_factor_user_idx").on(t.userId)],
);

export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

/* ───────────────────────────── Dominio ───────────────────────────── */

/** Tipo de rasgo:
 *  - "opciones": un valor de la lista (p. ej. color de ojos)
 *  - "si_no":    sí / no
 *  - "multiple": varios valores de la lista (p. ej. marcas: cicatriz + lunar)
 *  A "opciones" y "si_no" se les añade siempre "no_visible".
 */
export type TipoRasgo = "opciones" | "si_no" | "multiple";

export const rasgos = pgTable("rasgos", {
  id: serial("id").primaryKey(),
  clave: text("clave").notNull().unique(),
  nombre: text("nombre").notNull(),
  tipo: text("tipo").$type<TipoRasgo>().notNull(),
  opciones: jsonb("opciones").$type<string[]>().notNull().default([]),
  /** Pista para la IA: qué mirar exactamente. */
  ayuda: text("ayuda"),
  activo: boolean("activo").notNull().default(true),
  orden: integer("orden").notNull().default(100),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const proyectos = pgTable("proyectos", {
  id: uuid("id").primaryKey().defaultRandom(),
  nombre: text("nombre").notNull(),
  descripcion: text("descripcion"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Un valor de rasgo guardado en una foto. v = valor (o lista), c = confianza 0-1. */
export type ValorRasgo = { v: string | string[]; c: number; src: "ia" | "manual" };
export type RasgosFoto = Record<string, ValorRasgo>;

/**
 * Un sujeto agrupa VARIAS fotos de la misma persona. Se crea SIEMPRE a mano:
 * la app no compara caras ni sugiere coincidencias. Sus rasgos son la
 * combinación de los de sus fotos (se recalculan al cambiar la agrupación).
 */
export const sujetos = pgTable(
  "sujetos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    proyectoId: uuid("proyecto_id")
      .notNull()
      .references(() => proyectos.id, { onDelete: "cascade" }),
    nombre: text("nombre").notNull(),
    notas: text("notas"),
    rasgos: jsonb("rasgos").$type<RasgosFoto>().notNull().default({}),
    /**
     * Posición del sujeto en el mapa del proyecto (coordenadas del lienzo).
     * null = todavía no lo ha colocado el usuario: el mapa lo pone en espiral.
     */
    mapaX: real("mapa_x"),
    mapaY: real("mapa_y"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("sujetos_proyecto_idx").on(t.proyectoId, t.createdAt),
    index("sujetos_rasgos_gin").using("gin", t.rasgos),
  ],
);

export type EstadoFoto = "pendiente" | "analizando" | "hecho" | "error";

export const fotos = pgTable(
  "fotos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    proyectoId: uuid("proyecto_id")
      .notNull()
      .references(() => proyectos.id, { onDelete: "cascade" }),
    nombre: text("nombre").notNull(),
    claveImagen: text("clave_imagen").notNull(),
    claveMiniatura: text("clave_miniatura").notNull(),
    ancho: integer("ancho"),
    alto: integer("alto"),
    estado: text("estado").$type<EstadoFoto>().notNull().default("pendiente"),
    error: text("error"),
    /** Sujeto al que el usuario ha asignado esta foto (nunca automático). */
    sujetoId: uuid("sujeto_id").references(() => sujetos.id, { onDelete: "set null" }),
    rasgos: jsonb("rasgos").$type<RasgosFoto>().notNull().default({}),
    descripcion: text("descripcion"),
    notas: text("notas"),
    modelo: text("modelo"),
    versionPrompt: text("version_prompt"),
    respuestaIa: jsonb("respuesta_ia"),
    confianzaMedia: real("confianza_media"),
    revisada: boolean("revisada").notNull().default(false),
    analizadaEn: timestamp("analizada_en", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("fotos_proyecto_idx").on(t.proyectoId, t.createdAt),
    index("fotos_rasgos_gin").using("gin", t.rasgos),
    index("fotos_sujeto_idx").on(t.sujetoId),
  ],
);

/**
 * Tipo de relación entre dos sujetos (conocido, consorte, familiar…).
 * Lo crea y edita el usuario desde /rasgos; la app no deduce ninguno.
 */
export const tiposRelacion = pgTable("tipos_relacion", {
  id: serial("id").primaryKey(),
  clave: text("clave").notNull().unique(),
  nombre: text("nombre").notNull(),
  activo: boolean("activo").notNull().default(true),
  orden: integer("orden").notNull().default(100),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Relación entre dos sujetos del mismo proyecto, SIEMPRE creada a mano.
 * No es dirigida: se guarda siempre con sujetoA < sujetoB (los uuid como
 * texto) para que A–B y B–A sean la misma relación.
 */
export const relaciones = pgTable(
  "relaciones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    proyectoId: uuid("proyecto_id")
      .notNull()
      .references(() => proyectos.id, { onDelete: "cascade" }),
    sujetoA: uuid("sujeto_a")
      .notNull()
      .references(() => sujetos.id, { onDelete: "cascade" }),
    sujetoB: uuid("sujeto_b")
      .notNull()
      .references(() => sujetos.id, { onDelete: "cascade" }),
    tipoId: integer("tipo_id")
      .notNull()
      .references(() => tiposRelacion.id, { onDelete: "restrict" }),
    nota: text("nota"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("relaciones_par_tipo_uq").on(t.sujetoA, t.sujetoB, t.tipoId),
    check("relaciones_distintas_ck", sql`${t.sujetoA} <> ${t.sujetoB}`),
    index("relaciones_sujeto_a_idx").on(t.sujetoA),
    index("relaciones_sujeto_b_idx").on(t.sujetoB),
    index("relaciones_proyecto_idx").on(t.proyectoId),
  ],
);

/** Registro de auditoría: solo se inserta, nunca se modifica. */
export const auditoria = pgTable(
  "auditoria",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id"),
    accion: text("accion").notNull(),
    objeto: text("objeto"),
    detalle: jsonb("detalle"),
    ip: text("ip"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("auditoria_fecha_idx").on(t.createdAt)],
);

/** Fotos guardadas dentro de Postgres (ALMACEN=bd). */
const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });

export const imagenes = pgTable("imagenes", {
  clave: text("clave").primaryKey(),
  datos: bytea("datos").notNull(),
  bytes: integer("bytes").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
