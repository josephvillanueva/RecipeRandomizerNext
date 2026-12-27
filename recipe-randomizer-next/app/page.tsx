"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import RecipeFilter, { parseIngredients } from "./components/RecipeFilter";
import RecipeDisplay from "./components/RecipeDisplay";
import RandomRecipeCard from "./components/RandomRecipeCard";
import type { ApiError, IngredientMatch, RandomRecipe } from "./lib/types";
// The same normalized list the API uses as its cache key, so equivalent
// searches share one URL and one CDN cache entry.
import { normalizeIngredients } from "./lib/search-cache.mjs";

type ViewState =
  | { kind: "idle" }
  | { kind: "loading"; label: string }
  | { kind: "error"; message: string; ingredients?: string[] }
  | { kind: "matches"; ingredients: string[]; recipes: IngredientMatch[] }
  | { kind: "random"; recipe: RandomRecipe };

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url).catch(() => {
    throw new Error("You seem to be offline. Check your connection and try again.");
  });
  const body = (await response.json().catch(() => ({}))) as T & ApiError;
  if (!response.ok) {
    throw new Error(
      body.error ??
        (response.status === 429
          ? "You're going a bit fast. Please wait a little and try again."
          : "Something went wrong. Please try again."),
    );
  }
  return body;
}

const searchUrl = (ingredients: string[]) =>
  ingredients.length > 0
    ? `?${new URLSearchParams({ ingredients: ingredients.join(",") })}`
    : window.location.pathname;

export default function Page() {
  const [view, setView] = useState<ViewState>({ kind: "idle" });
  const [chips, setChips] = useState<string[]>([]);
  // Only the latest request may change the page, so a slow answer cannot
  // replace a newer one or come back after "Start over".
  const latest = useRef(0);

  const findRecipes = useCallback(async (ingredients: string[]) => {
    const request = ++latest.current;
    setView({ kind: "loading", label: "Finding recipes that use what you have" });
    try {
      const recipes = await getJson<IngredientMatch[]>(
        `/api/recipes/filter?${new URLSearchParams({ ingredients: normalizeIngredients(ingredients).join(",") })}`,
      );
      if (request !== latest.current) return;
      setView({ kind: "matches", ingredients, recipes });
    } catch (error) {
      if (request !== latest.current) return;
      setView({
        kind: "error",
        message: (error as Error).message,
        ingredients,
      });
    }
  }, []);

  // The search lives in the address, so Back, refresh and sharing keep it.
  useEffect(() => {
    const restore = () => {
      const ingredients = parseIngredients(
        new URLSearchParams(window.location.search).get("ingredients") ?? "",
      );
      setChips(ingredients);
      if (ingredients.length > 0) {
        void findRecipes(ingredients);
      } else {
        latest.current += 1;
        setView({ kind: "idle" });
      }
    };
    if (window.location.search) restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [findRecipes]);

  const search = (ingredients: string[]) => {
    const url = searchUrl(ingredients);
    if (url !== window.location.search) window.history.pushState(null, "", url);
    void findRecipes(ingredients);
  };

  const startOver = () => {
    latest.current += 1;
    if (window.location.search) window.history.pushState(null, "", searchUrl([]));
    setView({ kind: "idle" });
  };

  const surpriseMe = async () => {
    const request = ++latest.current;
    setView({ kind: "loading", label: "Picking a recipe for you" });
    try {
      const recipe = await getJson<RandomRecipe>("/api/recipes/random");
      if (request !== latest.current) return;
      setView({ kind: "random", recipe });
    } catch (error) {
      if (request !== latest.current) return;
      setView({
        kind: "error",
        message: (error as Error).message,
      });
    }
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-pantry">
        <div className="mx-auto max-w-6xl px-5 pb-10 pt-6 sm:pb-14">
          <h1 className="text-base font-semibold">Recipe Randomizer</h1>
          <div className="mt-10 sm:mt-14">
            <RecipeFilter
              chips={chips}
              setChips={setChips}
              onSearch={search}
              onSurprise={surpriseMe}
              onClear={startOver}
              busy={view.kind === "loading"}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10" aria-live="polite">
        {view.kind === "idle" && (
          <p className="max-w-md text-lg text-soft">
            You&apos;ll see the dishes that use the most of what you have, and
            what you&apos;d still need to buy.
          </p>
        )}
        {view.kind === "loading" && <LoadingGrid label={view.label} />}
        {view.kind === "error" && (
          <div
            role="alert"
            className="max-w-xl rounded-2xl bg-red-50 p-5 text-red-900 dark:bg-red-950 dark:text-red-200"
          >
            <p>{view.message}</p>
            <button
              type="button"
              onClick={() =>
                view.ingredients ? findRecipes(view.ingredients) : surpriseMe()
              }
              className="mt-2 min-h-11 font-semibold underline underline-offset-4"
            >
              Try again
            </button>
          </div>
        )}
        {view.kind === "matches" && (
          <RecipeDisplay recipes={view.recipes} ingredients={view.ingredients} />
        )}
        {view.kind === "random" && (
          <RandomRecipeCard recipe={view.recipe} onAnother={surpriseMe} />
        )}
      </main>

      <footer className="mx-auto w-full max-w-6xl px-5 py-8 text-sm text-soft">
        Recipe data from Spoonacular. Built by{" "}
        <a
          className="font-medium text-ink underline"
          href="https://joseph-villanueva-portfolio.vercel.app"
        >
          Joseph Villanueva
        </a>
      </footer>
    </div>
  );
}

function LoadingGrid({ label }: { label: string }) {
  return (
    <div>
      <p className="mb-6 text-lg text-soft">{label}</p>
      <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i}>
            <div className="aspect-4/3 animate-pulse rounded-2xl bg-line" />
            <div className="mt-4 h-5 w-3/4 animate-pulse rounded-sm bg-line" />
            <div className="mt-2 h-4 w-1/2 animate-pulse rounded-sm bg-line" />
          </div>
        ))}
      </div>
    </div>
  );
}
