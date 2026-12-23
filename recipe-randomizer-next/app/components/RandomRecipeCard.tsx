import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { recipeUrl, usableImage, type RandomRecipe } from "../lib/types";

interface RandomRecipeCardProps {
  recipe: RandomRecipe;
  onAnother: () => void;
}

export default function RandomRecipeCard({ recipe, onAnother }: RandomRecipeCardProps) {
  const reduceMotion = useReducedMotion();
  const image = usableImage(recipe.image);
  // Some recipes come back with an empty or malformed address.
  const link =
    [recipe.sourceUrl, recipe.spoonacularSourceUrl].find((url) =>
      /^https?:\/\//i.test(url ?? ""),
    ) ?? recipeUrl(recipe.id, recipe.title);
  const facts = [
    recipe.readyInMinutes && `Ready in ${recipe.readyInMinutes} min`,
    recipe.servings && `Serves ${recipe.servings}`,
  ].filter(Boolean) as string[];

  return (
    <motion.article
      initial={reduceMotion ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="grid items-center gap-8 md:grid-cols-[3fr_2fr]"
    >
      <div className="relative aspect-4/3 overflow-hidden rounded-2xl bg-line">
        {image && (
          <Image
            src={image}
            alt=""
            fill
            sizes="(min-width: 768px) 660px, 100vw"
            className="object-cover"
            priority
          />
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-4 wrap-anywhere">
        <p className="text-lg text-soft">Tonight, make</p>
        <h2 className="-mt-2 text-4xl font-semibold leading-tight tracking-tight">
          {recipe.title}
        </h2>

        {facts.length > 0 && (
          <p className="text-soft">{facts.join(", ")}</p>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-3">
          <a
            href={link}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-12 items-center rounded-full bg-leaf px-7 font-semibold text-on-leaf transition hover:opacity-90 active:scale-[0.98]"
          >
            View recipe
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          <button
            type="button"
            onClick={onAnother}
            className="min-h-12 rounded-full px-5 font-semibold underline decoration-2 underline-offset-4 transition hover:bg-line"
          >
            Pick another
          </button>
        </div>
      </div>
    </motion.article>
  );
}
