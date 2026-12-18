-- CreateTable
CREATE TABLE "recipe_utensils" (
    "id" TEXT NOT NULL,
    "recipe_id" TEXT NOT NULL,
    "utensil_id" TEXT NOT NULL,
    "optional" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "recipe_utensils_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "recipe_utensils_recipe_id_utensil_id_key" ON "recipe_utensils"("recipe_id", "utensil_id");

-- CreateIndex
CREATE INDEX "recipe_utensils_utensil_id_idx" ON "recipe_utensils"("utensil_id");

-- AddForeignKey
ALTER TABLE "recipe_utensils" ADD CONSTRAINT "recipe_utensils_recipe_id_fkey" FOREIGN KEY ("recipe_id") REFERENCES "recipes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipe_utensils" ADD CONSTRAINT "recipe_utensils_utensil_id_fkey" FOREIGN KEY ("utensil_id") REFERENCES "utensils"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Copy implicit join rows. "A" is the recipe, "B" is the utensil.
INSERT INTO "recipe_utensils" ("id", "recipe_id", "utensil_id", "optional")
SELECT gen_random_uuid()::text, "A", "B", false
FROM "_RecipeToUtensil";

-- DropTable
DROP TABLE "_RecipeToUtensil";

-- AlterTable
ALTER TABLE "recipe_ingredients" ADD COLUMN "optional" BOOLEAN NOT NULL DEFAULT false;
