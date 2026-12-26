import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Network,
  Search,
  Film,
  UserRound,
} from "lucide-react";
import "./site.css";

const params = new URLSearchParams(location.search);
const pageSize = 24;
const localPosters = new Set([
  148265, 158023, 23790, 459713, 579974, 592898, 801688, 894803,
]);
const fmt = (n) => n.toLocaleString("en-US");
const roles = (p) =>
  p.roles.map((r) => (r === "actor" ? "Actor" : "Director")).join(" · ");
const filmPath = (id) => "/movies/" + id;
const personPath = (id) => "/people/" + id;
const graphPath = (role, id) => "/explore?" + role + "=" + id;
const normalize = (s) => (s || "").normalize("NFKC").toLowerCase().trim();
const read = async (name) => {
  const res = await fetch("/catalogue/" + name + ".json");
  if (!res.ok) throw Error("Catalogue unavailable");
  return res.json();
};
function Artwork({ item, person = false, eager = false }) {
  const [failed, setFailed] = useState(false);
  const src =
    !person && localPosters.has(item.id)
      ? "/stills/" + item.id + ".jpg"
      : item.image && "https://image.tmdb.org/t/p/w342" + item.image;
  return (
    <div className={"artwork " + (person ? "portrait" : "")}>
      {src && !failed ? (
        <img
          src={src}
          alt=""
          loading={eager ? "eager" : "lazy"}
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="art-fallback" aria-hidden="true">
          {person ? <UserRound /> : <Film />}
          {(item.title || item.name)
            .split(" ")
            .slice(0, 2)
            .map((s) => s[0])
            .join("")}
        </span>
      )}
    </div>
  );
}
function Cards({ items, person = false, directed }) {
  return (
    <div className="cards">
      {items.map((item) => (
        <a
          className="card"
          key={item.id}
          href={person ? personPath(item.id) : filmPath(item.id)}
        >
          <Artwork item={item} person={person} />
          <strong>{item.title || item.name}</strong>
          {directed?.has(item.id) && <small>Director credit</small>}
          <small>
            {person
              ? roles(item) + " · " + item.count + " films"
              : [item.year, item.genres?.[0]].filter(Boolean).join(" · ")}
          </small>
        </a>
      ))}
    </div>
  );
}
function Section({ title, href, link, children }) {
  return (
    <section className="collection">
      <div className="section-head">
        <h2>{title}</h2>
        {href && (
          <a href={href}>
            {link} <ArrowRight size={16} />
          </a>
        )}
      </div>
      {children}
    </section>
  );
}
function Header({ path }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <header className="mast">
        <div className="nav-inner">
          <a className="brand" href="/home">
            <img src="/atlas.svg" alt="" />
            Telugu Chitram
          </a>
          <nav aria-label="Primary">
            {[
              ["Discover", "/home"],
              ["Movies", "/movies"],
              ["People", "/people"],
              ["Graph Explorer", "/explore"],
            ].map(([name, url]) => (
              <a
                key={url}
                aria-current={
                  (path === "" && url === "/home") || path === url || path.startsWith(url + "/")
                    ? "page"
                    : undefined
                }
                href={url}
              >
                {name}
              </a>
            ))}
          </nav>
          <button
            className="search-toggle"
            aria-label="Search the atlas"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <Search size={20} />
          </button>
        </div>
      </header>
      {open && (
        <form className="global-search" action="/search">
          <Search size={19} />
          <input
            autoFocus
            name="q"
            aria-label="Search films and people"
            placeholder="Search films and people"
            defaultValue={params.get("q") || ""}
          />
          <button>Search</button>
        </form>
      )}
    </>
  );
}
function Home({ data }) {
  const rrr = data.films.find((f) => f.id === 579974);
  return (
    <>
      {rrr && (
        <section className="feature">
          <div className="feature-copy">
            <span className="eyebrow">
              Featured film <b> / </b> {rrr.year}
            </span>
            <h1>{rrr.title}</h1>
            <div className="telugu" lang="te">
              {rrr.original}
            </div>
            <p>
              S. S. Rajamouli brings Ram Charan and N.T. Rama Rao Jr. together
              in a story of friendship and rebellion.
            </p>
            <div className="actions">
              <a className="btn bright" href={filmPath(rrr.id)}>
                Explore film <ArrowRight size={17} />
              </a>
              <a className="btn glass" href={graphPath("movie", rrr.id)}>
                <Network size={17} /> View in graph
              </a>
            </div>
          </div>
        </section>
      )}
      <div className="wrap">
        <Section
          title="Films to start with"
          href="/movies"
          link="Browse all movies"
        >
          <Cards items={data.films} />
        </Section>
        <Section title="Browse by decade">
          <div className="decades">
            {[1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020].map((d) => (
              <a key={d} href={"/movies?decade=" + d}>
                {d}s <ArrowUpRight size={14} />
              </a>
            ))}
          </div>
        </Section>
        <a className="graph-callout" href="/explore">
          <Network size={38} />
          <div>
            <h2>Explore the knowledge graph</h2>
            <p>
              Follow the cast and director connections across{" "}
              {fmt(data.movieCount)} films.
            </p>
          </div>
          <ArrowRight />
        </a>
      </div>
    </>
  );
}
function Pagination({ total, page }) {
  const pages = Math.ceil(total / pageSize);
  function link(n) {
    const q = new URLSearchParams(params);
    q.set("page", n);
    return "?" + q;
  }
  return (
    pages > 1 && (
      <div className="pager">
        {page > 1 && <a href={link(page - 1)}>← Previous</a>}
        <span>
          Page {page} of {pages}
        </span>
        {page < pages && <a href={link(page + 1)}>Next →</a>}
      </div>
    )
  );
}
function Browse({ data, person = false }) {
  const label = person ? "People" : "Movies";
  const term = params.get("q") || "",
    genre = params.get("genre") || "",
    decade = params.get("decade") || "",
    role = params.get("role") || "";
  const matches = data.filter((i) =>
    person
      ? normalize(i.name).includes(normalize(term)) &&
        (!role || i.roles.includes(role))
      : normalize(i.title + " " + i.original).includes(normalize(term)) &&
        (!genre || i.genres.includes(genre)) &&
        (!decade ||
          (i.year && Math.floor(i.year / 10) * 10 === Number(decade))),
  );
  const page = Math.min(
    Math.max(parseInt(params.get("page"), 10) || 1, 1),
    Math.ceil(matches.length / pageSize) || 1,
  );
  const decades = person
    ? []
    : [
        ...new Set(
          data.filter((m) => m.year).map((m) => Math.floor(m.year / 10) * 10),
        ),
      ].sort((a, b) => b - a);
  return (
    <div className="wrap">
      <h1 className="title">{label}</h1>
      <form className="filters">
        <input
          type="search"
          name="q"
          defaultValue={term}
          placeholder={person ? "Find a person" : "Find a movie"}
          aria-label={"Search " + label}
        />
        {person ? (
          <select aria-label="Role" name="role" defaultValue={role}>
            <option value="">All roles</option>
            <option value="actor">Actors</option>
            <option value="director">Directors</option>
          </select>
        ) : (
          <>
            <select name="genre" aria-label="Genre" defaultValue={genre}>
              <option value="">All genres</option>
              {[...new Set(data.flatMap((m) => m.genres))].sort().map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
            <select name="decade" aria-label="Decade" defaultValue={decade}>
              <option value="">All decades</option>
              {decades.map((d) => (
                <option key={d} value={d}>
                  {d}s
                </option>
              ))}
            </select>
          </>
        )}
        <button>Apply</button>
        {(term || genre || role || decade) && (
          <a href={person ? "/people" : "/movies"}>Clear</a>
        )}
      </form>
      <p className="count">
        {fmt(matches.length)} {person ? "people" : "movies"}
      </p>
      <Cards
        items={matches.slice((page - 1) * pageSize, page * pageSize)}
        person={person}
      />
      {!matches.length && <p>Try a different name or clear the filters.</p>}
      <Pagination total={matches.length} page={page} />
    </div>
  );
}
function FilmPage({ data: m }) {
  const directors = m.credits.filter((c) => c.role === "director");
  return (
    <div className="wrap">
      <a className="crumb" href="/movies">
        ← Movies
      </a>
      <div className="profile">
        <Artwork item={m} eager />
        <div>
          <small className="eyebrow dark">
            {[m.year, ...(m.genres || [])].filter(Boolean).join(" / ")}
          </small>
          <h1 className="title">{m.title}</h1>
          {m.original_title !== m.title && (
            <p className="original" lang="te">
              {m.original_title}
            </p>
          )}
          {directors.length > 0 && (
            <p>
              Directed by{" "}
              {directors.map((d, i) => (
                <span key={d.id}>
                  {i > 0 && ", "}
                  <a href={personPath(d.id)}>{d.name}</a>
                </span>
              ))}
            </p>
          )}
          {m.overview && <p className="synopsis">{m.overview}</p>}
          {m.vote_count > 0 && (
            <small>
              TMDB {Number(m.vote_average).toFixed(1)}/10 · {fmt(m.vote_count)}{" "}
              votes
            </small>
          )}
          <div className="actions">
            <a className="btn rust" href={graphPath("movie", m.id)}>
              <Network size={17} /> View in graph
            </a>
          </div>
        </div>
      </div>
      <Section title="Cast">
        {m.credits.some((c) => c.role === "actor") ? (
          <div className="credits">
            {m.credits
              .filter((c) => c.role === "actor")
              .map((c, i) => (
                <a key={i} href={personPath(c.id)}>
                  <strong>{c.name}</strong>
                  <small>{c.character || "Cast member"}</small>
                </a>
              ))}
          </div>
        ) : (
          <p>Cast credits are unavailable for this film.</p>
        )}
      </Section>
    </div>
  );
}
function PersonPage({ data: { person: p, movies } }) {
  const nodes = p.nodes;
  const filmMap = new Map(movies.map((m) => [m.id, m]));
  const titleQuery = params.get("film") || "";
  const allFilms = p.films
    .map((id) => filmMap.get(id))
    .filter(Boolean)
    .filter((m) =>
      normalize(m.title + " " + m.original).includes(normalize(titleQuery)),
    )
    .sort((a, b) => b.year - a.year);
  const page = Math.min(
    Math.max(parseInt(params.get("page"), 10) || 1, 1),
    Math.ceil(allFilms.length / pageSize) || 1,
  );
  return (
    <div className="wrap">
      <a className="crumb" href="/people">
        ← People
      </a>
      <div className="profile">
        <Artwork item={p} person eager />
        <div>
          <small className="eyebrow dark">{roles(p)}</small>
          <h1 className="title">{p.name}</h1>
          <p>{fmt(p.films.length)} credited films in the atlas</p>
          <div className="actions">
            {nodes.map((role) => (
              <a key={role} className="btn rust" href={graphPath(role, p.id)}>
                <Network size={17} />
                {nodes.length > 1 ? "Explore as " + role : "View in graph"}
              </a>
            ))}
          </div>
        </div>
      </div>
      {p.collaborators.length > 0 && (
        <Section title="Frequent collaborators">
          <div className="credits">
            {p.collaborators.map((c) => (
              <div key={c.id}>
                <a href={personPath(c.id)}>
                  <strong>{c.name}</strong>
                </a>
                <small>
                  {c.count} shared {c.count === 1 ? "film" : "films"} ·{" "}
                  <a href={filmPath(c.example)}>
                    {filmMap.get(c.example)?.title}
                  </a>
                </small>
              </div>
            ))}
          </div>
        </Section>
      )}
      <Section title="Filmography">
        <form className="filters film-filter">
          <input
            name="film"
            type="search"
            defaultValue={titleQuery}
            aria-label="Find a film in this filmography"
            placeholder="Find a film in this filmography"
          />
          <button>Find film</button>
          {titleQuery && <a href={personPath(p.id)}>Clear</a>}
        </form>
        {allFilms.length === 0 && <p>No matching credits.</p>}
        <Cards
          directed={new Set(p.directed)}
          items={allFilms.slice((page - 1) * pageSize, page * pageSize)}
        />
        <Pagination total={allFilms.length} page={page} />
      </Section>
    </div>
  );
}
function Results({ data: [movies, people] }) {
  const q = params.get("q") || "",
    term = normalize(q);
  const films = term
      ? movies.filter((m) =>
          normalize(m.title + " " + m.original).includes(term),
        )
      : [],
    persons = term
      ? people.filter((p) => normalize(p.name).includes(term))
      : [];
  return (
    <div className="wrap">
      <h1 className="title">Search the atlas</h1>
      <form className="filters">
        <input
          aria-label="Search films and people"
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Movie or person"
        />
        <button>Search</button>
      </form>
      {term && !films.length && !persons.length && (
        <p>No matches for “{q}”. Try another spelling or a Telugu title.</p>
      )}
      {[
        [films, "Movies", "/movies"],
        [persons, "People", "/people"],
      ].map(
        ([list, label, url]) =>
          list.length > 0 && (
            <Section
              key={url}
              title={label}
              href={url + "?q=" + encodeURIComponent(q)}
              link={"See all " + list.length}
            >
              <Cards items={list.slice(0, 6)} person={url === "/people"} />
            </Section>
          ),
      )}
    </div>
  );
}
async function resolve(path) {
  if (path === "" || path === "/" || path === "/home") return [Home, await read("home"), "Discover"];
  if (path === "/movies") return [Browse, await read("movies"), "Movies"];
  if (path === "/people") return [Browse, await read("people"), "People"];
  if (path === "/search")
    return [
      Results,
      await Promise.all([read("movies"), read("people")]),
      "Search",
    ];
  const match = path.match(/^\/(movies|people)\/(\d+)$/);
  if (match) {
    const id = Number(match[2]),
      isFilm = match[1] === "movies";
    const entity = (await read((isFilm ? "film" : "person") + "-" + (id % 64)))[
      id
    ];
    if (entity)
      return isFilm
        ? [FilmPage, entity, entity.title]
        : [
            PersonPage,
            { person: entity, movies: await read("movies") },
            entity.name,
          ];
  }
  return [null, null, "Page unavailable"];
}
export default function Site({ path }) {
  const [state, setState] = useState(null),
    [failed, setFailed] = useState(false);
  useEffect(() => {
    resolve(path)
      .then((result) => {
        document.title = result[2] + " · Telugu Chitram";
        setState(result);
      })
      .catch(() => setFailed(true));
  }, [path]);
  const Page = state?.[0];
  return (
    <div className="atlas">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <Header path={path} />
      <main id="content">
        {Page ? (
          <Page data={state[1]} person={path === "/people"} />
        ) : (
          <div className="wrap status" role="status">
            {failed ? (
              <>
                <p>The catalogue could not load.</p>
                <button onClick={() => location.reload()}>Try again</button>
              </>
            ) : state ? (
              <>
                <h1>Page unavailable</h1>
                <a href="/home">Return to Discover</a>
              </>
            ) : (
              "Loading the atlas…"
            )}
          </div>
        )}
      </main>
      <footer>
        <div>
          <a className="brand" href="/home">
            Telugu Chitram
          </a>
          <p>A Telugu cinema knowledge graph.</p>
        </div>
        <div>
          Film data and imagery from{" "}
          <a href="https://www.themoviedb.org/">TMDB</a>.<br />
          This product uses the TMDB API but is not endorsed or certified by
          TMDB.
        </div>
      </footer>
    </div>
  );
}
