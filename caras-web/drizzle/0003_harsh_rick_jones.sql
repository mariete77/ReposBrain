CREATE TABLE "relaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proyecto_id" uuid NOT NULL,
	"sujeto_a" uuid NOT NULL,
	"sujeto_b" uuid NOT NULL,
	"tipo_id" integer NOT NULL,
	"nota" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "relaciones_par_tipo_uq" UNIQUE("sujeto_a","sujeto_b","tipo_id"),
	CONSTRAINT "relaciones_distintas_ck" CHECK ("relaciones"."sujeto_a" <> "relaciones"."sujeto_b")
);
--> statement-breakpoint
CREATE TABLE "tipos_relacion" (
	"id" serial PRIMARY KEY NOT NULL,
	"clave" text NOT NULL,
	"nombre" text NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"orden" integer DEFAULT 100 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tipos_relacion_clave_unique" UNIQUE("clave")
);
--> statement-breakpoint
ALTER TABLE "relaciones" ADD CONSTRAINT "relaciones_proyecto_id_proyectos_id_fk" FOREIGN KEY ("proyecto_id") REFERENCES "public"."proyectos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "relaciones" ADD CONSTRAINT "relaciones_sujeto_a_sujetos_id_fk" FOREIGN KEY ("sujeto_a") REFERENCES "public"."sujetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "relaciones" ADD CONSTRAINT "relaciones_sujeto_b_sujetos_id_fk" FOREIGN KEY ("sujeto_b") REFERENCES "public"."sujetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "relaciones" ADD CONSTRAINT "relaciones_tipo_id_tipos_relacion_id_fk" FOREIGN KEY ("tipo_id") REFERENCES "public"."tipos_relacion"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "relaciones_sujeto_a_idx" ON "relaciones" USING btree ("sujeto_a");--> statement-breakpoint
CREATE INDEX "relaciones_sujeto_b_idx" ON "relaciones" USING btree ("sujeto_b");--> statement-breakpoint
CREATE INDEX "relaciones_proyecto_idx" ON "relaciones" USING btree ("proyecto_id");