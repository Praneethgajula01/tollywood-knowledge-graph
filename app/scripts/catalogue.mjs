// Derive browse indexes from the same local exports used by the graph.
import { mkdir, readFile, writeFile } from "node:fs/promises";
const base = new URL("../public/", import.meta.url);
const output = new URL("catalogue/", base);
await mkdir(output, { recursive: true });
const read = async (name) =>
  JSON.parse(await readFile(new URL("data/" + name + ".json", base), "utf8"));
const save = (name, value) =>
  writeFile(new URL(name + ".json", output), JSON.stringify(value));
const [movies, actors, directors] = await Promise.all(
  ["movies", "actors", "directors"].map(read),
);
const people = new Map();
function person(row) {
  if (!people.has(row.id))
    people.set(row.id, {
      id: row.id,
      name: row.name,
      image: null,
      roles: [],
      nodes: [],
      films: new Set(),
    });
  return people.get(row.id);
}
for (const [role, rows] of [
  ["actor", actors],
  ["director", directors],
]) {
  for (const row of rows) {
    const p = person(row);
    p.image ||= row.profile_path;
    p.roles.push(role);
    if (row.movies?.length) p.nodes.push(role);
  }
}
const filmDetails = new Map();
for (const film of movies) {
  const {
    id,
    title,
    original_title,
    year,
    genres,
    overview,
    poster_path,
    vote_average,
    vote_count,
  } = film;
  const credits = [];
  for (const [role, rows] of [
    ["director", film.directors],
    ["actor", film.cast],
  ]) {
    for (const row of rows || []) {
      const p = person(row);
      if (!p.roles.includes(role)) p.roles.push(role);
      p.films.add(id);
      credits.push({
        id: p.id,
        name: p.name,
        role,
        character: row.character || "",
      });
    }
  }
  filmDetails.set(id, {
    id,
    title,
    original_title,
    year,
    genres,
    overview,
    image: poster_path,
    vote_average,
    vote_count,
    credits,
  });
}
const movieIndex = movies
  .slice()
  .sort((a, b) => b.popularity - a.popularity)
  .map((m) => ({
    id: m.id,
    title: m.title,
    original: m.original_title,
    year: m.year,
    genres: m.genres || [],
    image: m.poster_path,
  }));
const personIndex = [...people.values()]
  .map(({ id, name, image, roles, films }) => ({
    id,
    name,
    image,
    roles,
    count: films.size,
  }))
  .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
async function shards(name, records) {
  const groups = Array.from({ length: 64 }, () => ({}));
  for (const record of records) groups[record.id % 64][record.id] = record;
  await Promise.all(groups.map((group, i) => save(name + "-" + i, group)));
}
const personDetails = [...people.values()].map((p) => {
  const shared = new Map();
  const directed = [];
  for (const id of p.films) {
    const credits = filmDetails.get(id).credits;
    if (credits.some((c) => c.id === p.id && c.role === "director"))
      directed.push(id);
    const others = new Set(credits.map((c) => c.id));
    others.delete(p.id);
    for (const other of others) {
      if (!shared.has(other)) shared.set(other, []);
      shared.get(other).push(id);
    }
  }
  const collaborators = [...shared.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 5)
    .map(([id, films]) => ({
      id,
      name: people.get(id).name,
      count: films.length,
      example: films[0],
    }));
  return { ...p, films: [...p.films], directed, collaborators };
});
const picks = [579974, 459713, 592898, 158023, 148265, 23790];
await Promise.all([
  save("movies", movieIndex),
  save("people", personIndex),
  save("home", {
    films: picks
      .map((id) => movieIndex.find((m) => m.id === id))
      .filter(Boolean),
    movieCount: movies.length,
    peopleCount: people.size,
  }),
  shards("film", filmDetails.values()),
  shards("person", personDetails),
]);
console.log(
  "Catalogue ready:",
  movies.length,
  "films and",
  people.size,
  "people.",
);
