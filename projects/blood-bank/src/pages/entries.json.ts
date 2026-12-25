import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { sortEntries } from "../lib/catalog.ts";

export const GET: APIRoute = async () => {
  const raw = await getCollection("entries");
  const entries = sortEntries(
    raw.map((item) => ({
      slug: item.id,
      ...item.data,
      url: `https://blood-bank-lang.netlify.app/entry/${item.id}/`,
    })),
    "newest",
  );

  return new Response(
    JSON.stringify(
      {
        name: "Blood Bank",
        description: "Curated, Git-backed directory of projects, demos, and ports built with the Blood programming language.",
        count: entries.length,
        generatedAt: new Date().toISOString().slice(0, 10),
        entries,
      },
      null,
      2,
    ),
    {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
      },
    },
  );
};
