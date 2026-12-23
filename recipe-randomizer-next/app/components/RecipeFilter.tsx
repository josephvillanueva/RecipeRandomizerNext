"use client";

import {
  useState,
  type Dispatch,
  type FormEvent,
  type KeyboardEvent,
  type SetStateAction,
} from "react";

interface RecipeFilterProps {
  chips: string[];
  setChips: Dispatch<SetStateAction<string[]>>;
  onSearch: (ingredients: string[]) => void;
  onSurprise: () => void;
  onClear: () => void;
  busy: boolean;
}

const EXAMPLES = ["chicken", "rice", "garlic", "tomato", "egg", "spinach"];

export function parseIngredients(text: string): string[] {
  const parts = text.split(",").map((part) => part.trim().toLowerCase());
  return [...new Set(parts.filter(Boolean))];
}

export default function RecipeFilter({
  chips,
  setChips,
  onSearch,
  onSurprise,
  onClear,
  busy,
}: RecipeFilterProps) {
  const [draft, setDraft] = useState("");

  const addChips = (items: string[]) => {
    if (items.length === 0) return;
    setChips((current) => [...new Set([...current, ...items])]);
  };

  const removeChip = (chip: string) =>
    setChips((current) => current.filter((c) => c !== chip));

  const handleChange = (value: string) => {
    // A comma, typed or pasted, turns everything before it into chips.
    if (value.includes(",")) {
      const parts = value.split(",");
      addChips(parseIngredients(parts.slice(0, -1).join(",")));
      setDraft(parts[parts.length - 1]);
    } else {
      setDraft(value);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && draft.trim()) {
      event.preventDefault();
      addChips(parseIngredients(draft));
      setDraft("");
    } else if (event.key === "Backspace" && !draft && chips.length > 0) {
      setChips((current) => current.slice(0, -1));
    }
  };

  const allIngredients = [...new Set([...chips, ...parseIngredients(draft)])];

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (allIngredients.length === 0) return;
    setChips(allIngredients);
    setDraft("");
    onSearch(allIngredients);
  };

  const handleClear = () => {
    setChips([]);
    setDraft("");
    onClear();
  };

  return (
    <form onSubmit={handleSubmit}>
      {/* The search reads as a sentence: "I have chicken, rice and ..." */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-3 text-4xl font-semibold tracking-tight sm:text-6xl">
        <label htmlFor="ingredient-input">I have</label>
        {chips.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => removeChip(chip)}
            aria-label={`Remove ${chip}`}
            className="group inline-flex max-w-full items-center gap-2 rounded-full bg-card px-4 pb-1.5 pt-0.5 sm:px-6 sm:pb-2.5 sm:pt-1"
          >
            <span className="truncate">{chip}</span>
            <span
              aria-hidden="true"
              className="text-2xl font-normal text-soft group-hover:text-ink sm:text-3xl"
            >
              ×
            </span>
          </button>
        ))}
        <input
          id="ingredient-input"
          value={draft}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={chips.length ? "and..." : "eggs, rice..."}
          autoComplete="off"
          aria-describedby="ingredient-hint"
          className="min-w-40 flex-1 rounded-none border-0 border-b-2 border-ink/40 bg-transparent pb-1 outline-hidden placeholder:text-ink/55 focus:border-ink focus-visible:outline-hidden sm:min-w-64"
        />
      </div>
      <p id="ingredient-hint" className="sr-only">
        Press Enter or type a comma after each ingredient. Backspace removes the
        last one.
      </p>

      <ul className="mt-6 flex flex-wrap gap-2" aria-label="Common ingredients">
        {EXAMPLES.filter((example) => !chips.includes(example)).map((example) => (
          <li key={example}>
            <button
              type="button"
              onClick={() => addChips([example])}
              className="min-h-10 rounded-full border border-ink/35 px-4 text-sm font-medium transition hover:border-ink hover:bg-pantry-deep"
            >
              <span aria-hidden="true">+ </span>
              {example}
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-10 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={allIngredients.length === 0 || busy}
          className="min-h-12 rounded-full bg-leaf px-7 font-semibold text-on-leaf transition hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-pantry-deep disabled:text-ink/70 disabled:hover:opacity-100"
        >
          Find recipes
        </button>
        <button
          type="button"
          onClick={onSurprise}
          disabled={busy}
          className="min-h-12 rounded-full px-5 font-semibold underline decoration-2 underline-offset-4 transition hover:bg-pantry-deep disabled:cursor-not-allowed disabled:opacity-60"
        >
          Surprise me
        </button>
        {(chips.length > 0 || draft) && (
          <button
            type="button"
            onClick={handleClear}
            className="min-h-12 rounded-full px-5 font-medium transition hover:bg-pantry-deep"
          >
            Start over
          </button>
        )}
      </div>
    </form>
  );
}
