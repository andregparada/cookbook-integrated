-- CreateTable
CREATE TABLE "utensils" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalized_name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "utensils_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_RecipeToUtensil" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_RecipeToUtensil_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "utensils_normalized_name_key" ON "utensils"("normalized_name");

-- CreateIndex
CREATE INDEX "_RecipeToUtensil_B_index" ON "_RecipeToUtensil"("B");

-- AddForeignKey
ALTER TABLE "_RecipeToUtensil" ADD CONSTRAINT "_RecipeToUtensil_A_fkey" FOREIGN KEY ("A") REFERENCES "recipes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_RecipeToUtensil" ADD CONSTRAINT "_RecipeToUtensil_B_fkey" FOREIGN KEY ("B") REFERENCES "utensils"("id") ON DELETE CASCADE ON UPDATE CASCADE;
