-- AlterTable
ALTER TABLE "recipes" ADD COLUMN "total_time_minutes" INTEGER GENERATED ALWAYS AS (
    CASE
        WHEN "prepTime" IS NULL AND "cookTime" IS NULL THEN NULL
        ELSE COALESCE("prepTime", 0) + COALESCE("cookTime", 0)
    END
) STORED;