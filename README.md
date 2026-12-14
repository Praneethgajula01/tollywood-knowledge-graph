# 🎬 Tollywood Knowledge Graph

Welcome to the **Tollywood Knowledge Graph**! This project explores the rich and interconnected world of Telugu cinema by mapping out the relationships between movies, actors, directors, and crew members. 

By representing Tollywood as a network, we can discover fascinating insights, visualize actor collaborations, and see how the industry has evolved over time.

---

## 🧠 What is a Knowledge Graph?

A Knowledge Graph is a way of storing and organizing data not in rows and columns, but as a **network of relationships**. 

Imagine a web where:
- **Nodes** represent entities like **Movies**, **Actors**, and **Directors**.
- **Edges (Links)** represent the relationships between them (e.g., "Prabhas" *acted in* "Baahubali", or "S.S. Rajamouli" *directed* "RRR").

Instead of just searching for a movie, a Knowledge Graph allows you to ask complex, interconnected questions like:
> *"Which actors frequently collaborate with this director?"* or *"How are these two actors connected through mutual co-stars?"*

---

## 🎞️ Data Source: TMDB

All the data powering this knowledge graph is sourced from **[The Movie Database (TMDB)](https://www.themoviedb.org/)**. 

TMDB is a community-built movie and TV database. Every piece of data has been added by users dating back to 2008. The data collection scripts in this repository (`collect_telugu_movies.py`, `enrich_dataset.py`) interact with the TMDB API to fetch:
- Telugu movie metadata (Titles, Release Dates, Posters)
- Cast & Crew details
- Collaboration histories

> **Note:** This product uses the TMDB API but is not endorsed or certified by TMDB.

---

## 💻 Tech Stack

This project is divided into two main parts: Data Collection/Processing and the Web Application Interface.

### 🐍 Data Pipeline (Python)
The backend scripts are responsible for fetching, parsing, and structuring the TMDB data into graph format.
- **Python 3**
- **Requests:** For querying the TMDB API.
- **JSON:** For local caching and data storage.
- Custom algorithms to compute collaboration axes and graph edges.

### ⚛️ Frontend Web App (React)
The frontend visualizes the generated graph data in an interactive web application.
- **React.js:** For building the interactive user interface.
- **Vite:** Next-generation frontend tooling for fast builds.
- **CSS3 / HTML5:** For styling and structure.
- **Graphology and Sigma.js:** Graph construction and interactive rendering.

---

## Run Chitra Atlas locally

Extract the complete ZIP first. Install Node.js 22.12 or newer (Node.js 24 is also supported). Open PowerShell or a terminal in the extracted `telugu-movies-kg` folder. Run:

```sh
cd app
npm ci
npm run dev -- --open /home
```

Vite prints the local address. Append `/home` to that address for Discover, or open the base address for the original graph. The default development port is 5173. Stop the server with Ctrl+C. If Windows blocks the PowerShell npm script, use `npm.cmd` in place of `npm`.

### Pages

| Address | Page |
|---|---|
| `/` or `/explore` | Original knowledge graph workspace |
| `/home` | Discover, featured films and decade browsing |
| `/movies` | Movie catalogue with title, genre and decade filters |
| `/people` | People directory with name and role filters |
| `/search?q=Ram+Charan` | Search films and people |
| `/movies/579974` | RRR, cast and director credits |
| `/people/147023` | Ram Charan’s filmography and frequent collaborators |
| `/explore?movie=579974` | Open the graph with RRR selected |

### Production build

From the same `app` directory, run:

```sh
npm run build
npm run preview -- --open /home
```

The production build is in `app/dist`. To host it, serve this directory at the domain root and configure a single-page app fallback to `index.html` for page URLs such as `/people/147023`. Serve existing asset files directly. Graph rendering requires a WebGL-capable browser.

### Data and images

Browsing uses the supplied JSON exports in `app/public/data`. You can run the website without executing the Python collector or setting a TMDB API key. On startup and production build, `scripts/catalogue.mjs` generates small browse indexes and groups of detail records from the current exports. After updating the exports, restart the dev server or rebuild. People with acting and directing credits share a single profile by TMDB person ID. Shared-film counts are calculated from the cast and directors listed in this collection.

The featured film images are bundled. Other posters and portraits load from TMDB and use a local placeholder when unavailable.
