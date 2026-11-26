CREATE TABLE "imagenes" (
	"clave" text PRIMARY KEY NOT NULL,
	"datos" "bytea" NOT NULL,
	"bytes" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
