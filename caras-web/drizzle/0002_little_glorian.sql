CREATE TABLE "sujetos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proyecto_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"notas" text,
	"rasgos" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "fotos" ADD COLUMN "sujeto_id" uuid;--> statement-breakpoint
ALTER TABLE "sujetos" ADD CONSTRAINT "sujetos_proyecto_id_proyectos_id_fk" FOREIGN KEY ("proyecto_id") REFERENCES "public"."proyectos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sujetos_proyecto_idx" ON "sujetos" USING btree ("proyecto_id","created_at");--> statement-breakpoint
CREATE INDEX "sujetos_rasgos_gin" ON "sujetos" USING gin ("rasgos");--> statement-breakpoint
ALTER TABLE "fotos" ADD CONSTRAINT "fotos_sujeto_id_sujetos_id_fk" FOREIGN KEY ("sujeto_id") REFERENCES "public"."sujetos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "fotos_sujeto_idx" ON "fotos" USING btree ("sujeto_id");