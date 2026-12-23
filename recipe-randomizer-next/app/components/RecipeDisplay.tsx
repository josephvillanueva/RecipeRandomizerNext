import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { recipeUrl, usableImage, type IngredientMatch } from "../lib/types";
import { ingredientLabels } from "../lib/recipes.mjs";

interface RecipeDisplayProps {
  recipes: IngredientMatch[];
  ingredients: string[];
}

function RecipeCard({ recipe, index }: { recipe: IngredientMatch; index: number }) {
  const reduceMotion = useReducedMotion();
  const image = usableImage(recipe.image);
  const have = ingredientLabels(recipe.usedIngredients);
  const missing = ingredientLabels(recipe.missedIngredients);

  return (
    <motion.li
      initial={reduceMotion ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.4,
        delay: Math.min(index, 8) * 0.04,
        ease: [0.16, 1, 0.3, 1],
      }}
      className="group relative flex min-w-0 flex-col wrap-anywhere"
    >
      <div className="relative aspect-4/3 overflow-hidden rounded-2xl bg-line">
        {image && (
          <Image
            src={image}
            alt=""
            fill
            sizes="(min-width: 1024px) 370px, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition duration-300 group-hover:scale-[1.03]"
            // Only the first row is likely to be above the fold.
            priority={index < 3}
          />
        )}
      </div>

      <h4 className="mt-4 text-lg font-semibold leading-snug">
        {/* The link covers the card, so the photo is clickable too. */}
        <a
          href={recipeUrl(recipe.id, recipe.title)}
          target="_blank"
          rel="noreferrer"
          className="after:absolute after:inset-0 after:rounded-2xl group-hover:underline"
        >
          {recipe.title}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </h4>
      {recipe.intro && <p className="mt-1 text-soft">{recipe.intro}</p>}
      <p className="mt-2">
        {have.length > 0 && `Uses ${have.join(", ")}. `}
        {missing.length > 0 && (
          <>
            <span className="font-semibold">Buy {missing.join(", ")}.</span>
          </>
        )}
      </p>
    </motion.li>
  );
}

export default function RecipeDisplay({ recipes, ingredients }: RecipeDisplayProps) {
  if (recipes.length === 0) {
    return (
      <div className="max-w-md wrap-anywhere">
        <h2 className="text-2xl font-semibold tracking-tight">No recipes found</h2>
        <p className="mt-2 text-soft">
          Nothing uses {ingredients.join(", ")}. Try fewer ingredients, or more
          common ones.
        </p>
      </div>
    );
  }

  // The API returns these in order: nothing missing first.
  const complete = recipes.filter((recipe) => recipe.missedIngredientCount === 0);
  const partial = recipes.filter((recipe) => recipe.missedIngredientCount > 0);
  const groups = [
    { title: "Cook these now", recipes: complete },
    {
      title: complete.length > 0 ? "With a few extras" : "Closest matches",
      recipes: partial,
    },
  ].filter((group) => group.recipes.length > 0);

  return (
    <section aria-labelledby="results-heading">
      <h2 id="results-heading" className="sr-only">
        {recipes.length} recipes
      </h2>
      {groups.map((group, groupIndex) => (
        <div key={group.title} className={groupIndex > 0 ? "mt-14" : undefined}>
          <h3 className="text-2xl font-semibold tracking-tight">{group.title}</h3>
          <ul className="mt-5 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {group.recipes.map((recipe, index) => (
              <RecipeCard
                key={recipe.id}
                recipe={recipe}
                index={groupIndex === 0 ? index : index + 3}
              />
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
