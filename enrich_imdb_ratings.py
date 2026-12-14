#!/usr/bin/env python3
"""
Enrich data/movies.json (and app/public/data/movies.json) with official IMDb
ratings from https://datasets.imdbws.com/title.ratings.tsv.gz.

No API key required; free public dataset updated daily by IMDb.
"""

import gzip
import io
import json
from pathlib import Path

import requests

IMDB_RATINGS_URL = "https://datasets.imdbws.com/title.ratings.tsv.gz"
DATA_DIR = Path("data")
PUBLIC_DATA_DIR = Path("app/public/data")


def main():
    movies_path = DATA_DIR / "movies.json"
    if not movies_path.exists():
        raise SystemExit(f"Error: {movies_path} not found.")

    movies = json.loads(movies_path.read_text(encoding="utf-8"))
    needed_ids = {m.get("imdb_id") for m in movies if m.get("imdb_id")}
    print(f"Loaded {len(movies)} movies ({len(needed_ids)} with imdb_id).")

    print(f"Downloading {IMDB_RATINGS_URL}...")
    resp = requests.get(IMDB_RATINGS_URL, timeout=120)
    resp.raise_for_status()

    imdb_ratings = {}
    with gzip.GzipFile(fileobj=io.BytesIO(resp.content)) as gz:
        text_stream = io.TextIOWrapper(gz, encoding="utf-8")
        header = text_stream.readline()  # skip header
        for line in text_stream:
            parts = line.rstrip("\n").split("\t")
            if len(parts) < 3:
                continue
            tconst = parts[0]
            if tconst in needed_ids:
                try:
                    imdb_ratings[tconst] = (float(parts[1]), int(parts[2]))
                except ValueError:
                    continue

    matched = 0
    for m in movies:
        iid = m.get("imdb_id")
        if iid and iid in imdb_ratings:
            rating, votes = imdb_ratings[iid]
            m["imdb_rating"] = rating
            m["imdb_votes"] = votes
            matched += 1

    out_str = json.dumps(movies, ensure_ascii=False)
    movies_path.write_text(out_str, encoding="utf-8")
    if PUBLIC_DATA_DIR.exists():
        (PUBLIC_DATA_DIR / "movies.json").write_text(out_str, encoding="utf-8")

    print(f"Matched IMDb ratings for {matched}/{len(movies)} movies and synced to app/public/data/movies.json.")


if __name__ == "__main__":
    main()
