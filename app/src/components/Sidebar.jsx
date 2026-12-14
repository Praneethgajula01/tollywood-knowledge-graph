import { useEffect, useMemo, useState } from 'react';
import { Focus, Maximize2, Network, X } from 'lucide-react';

let reviewsCache = null;
let reviewsPromise = null;

function loadReviews() {
  if (reviewsCache) return Promise.resolve(reviewsCache);
  if (!reviewsPromise) {
    reviewsPromise = fetch('/data/reviews.json')
      .then((res) => (res.ok ? res.json() : {}))
      .then((json) => {
        reviewsCache = json || {};
        return reviewsCache;
      })
      .catch(() => {
        reviewsCache = {};
        return reviewsCache;
      });
  }
  return reviewsPromise;
}

function formatCurrency(amount) {
  if (!amount || amount <= 0) return null;
  if (amount >= 1e9) return `$${(amount / 1e9).toFixed(2)}B`;
  if (amount >= 1e6) return `$${(amount / 1e6).toFixed(1)}M`;
  if (amount >= 1e3) return `$${(amount / 1e3).toFixed(0)}K`;
  return `$${amount.toLocaleString()}`;
}

function getMovieRating(movie) {
  if (!movie) return { rating: 0, votes: 0, source: null };
  if (movie.imdb_rating > 0) {
    return {
      rating: movie.imdb_rating,
      votes: movie.imdb_votes || 0,
      source: 'IMDb',
    };
  }
  if (movie.vote_average > 0) {
    return {
      rating: movie.vote_average,
      votes: movie.vote_count || 0,
      source: 'TMDB',
    };
  }
  return { rating: 0, votes: 0, source: null };
}

function getWatchVerdict(voteAverage, voteCount) {
  if (!voteAverage || !voteCount || voteCount < 10) {
    return { label: 'Not Enough Votes', color: '#8b949e' };
  }
  if (voteAverage >= 7.5 && voteCount >= 50) {
    return { label: 'Must Watch', color: '#2ea043' };
  }
  if (voteAverage >= 6.5) {
    return { label: 'Worth a Watch', color: '#ffb627' };
  }
  if (voteAverage >= 5.0) {
    return { label: 'Mixed', color: '#d29922' };
  }
  return { label: 'Skip / Niche', color: '#f85149' };
}

const Sidebar = ({ selectedNodeId, setSelectedNodeId, setHoveredNodeId, sigmaInstance, castNetworkMode = true, setCastNetworkMode, yearRange, selectedGenres = [], isLoading }) => {
  const [nodeData, setNodeData] = useState(null);
  const [cast, setCast] = useState([]);
  const [movieDirectors, setMovieDirectors] = useState([]);
  const [topActor, setTopActor] = useState(null); // Actor with most movies
  const [topActress, setTopActress] = useState(null); // Actress with most movies
  const [topDirector, setTopDirector] = useState(null); // Prolific director
  const [reviews, setReviews] = useState([]);
  const [expandedReviews, setExpandedReviews] = useState({});

  useEffect(() => {
    setExpandedReviews({});
    if (nodeData?.type !== 'movie' || !nodeData?.data?.id) {
      setReviews([]);
      return;
    }
    let cancelled = false;
    loadReviews().then((allReviews) => {
      if (!cancelled) {
        setReviews(allReviews[String(nodeData.data.id)] || []);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [nodeData]);

  const handleSelectNode = (nodeId) => {
    if (!nodeId || !setSelectedNodeId) return;

    if (sigmaInstance) {
      const graph = sigmaInstance.getGraph();
      if (graph && graph.hasNode(nodeId)) {
        setSelectedNodeId(nodeId);
        const nodeDisplayData = sigmaInstance.getNodeDisplayData(nodeId);
        const camera = sigmaInstance.getCamera();
        if (camera && nodeDisplayData) {
          camera.animate(
            { x: nodeDisplayData.x, y: nodeDisplayData.y, ratio: camera.getState().ratio },
            { duration: 500 }
          );
        }
      }
    } else {
      setSelectedNodeId(nodeId);
    }
  };

  const fitNetworkInView = () => {
    if (!sigmaInstance || !selectedNodeId) return;
    const graph = sigmaInstance.getGraph();
    if (!graph || !graph.hasNode(selectedNodeId)) return;

    const movieNeighbors = graph.neighbors(selectedNodeId);
    let targetNodes = [selectedNodeId, ...movieNeighbors];

    if (castNetworkMode) {
      const actorSet = new Set();
      movieNeighbors.forEach(m => {
        graph.neighbors(m).forEach(n => {
          if (graph.getNodeAttribute(n, 'nodeType') === 'actor') {
            actorSet.add(n);
          }
        });
      });
      targetNodes.push(...Array.from(actorSet));
    }

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const id of targetNodes) {
      if (graph.hasNode(id)) {
        const displayData = sigmaInstance.getNodeDisplayData(id);
        if (displayData && isFinite(displayData.x) && isFinite(displayData.y)) {
          if (displayData.x < minX) minX = displayData.x;
          if (displayData.x > maxX) maxX = displayData.x;
          if (displayData.y < minY) minY = displayData.y;
          if (displayData.y > maxY) maxY = displayData.y;
        }
      }
    }

    if (!isFinite(minX)) return;

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    const spanX = Math.max(maxX - minX, 0.05);
    const spanY = Math.max(maxY - minY, 0.05);

    const zoomMax = sigmaInstance.getSetting("zoomMax") || 1;
    const targetRatio = Math.min(zoomMax, Math.max(spanX, spanY) * 1.35);

    const camera = sigmaInstance.getCamera();
    if (camera) {
      camera.animate(
        { x: centerX, y: centerY, ratio: targetRatio },
        { duration: 600 }
      );
    }
  };

  const centerDirector = () => {
    if (!sigmaInstance || !selectedNodeId) return;
    const graph = sigmaInstance.getGraph();
    if (!graph || !graph.hasNode(selectedNodeId)) return;

    const nodeDisplayData = sigmaInstance.getNodeDisplayData(selectedNodeId);
    const zoomMax = sigmaInstance.getSetting("zoomMax") || 1;
    const camera = sigmaInstance.getCamera();
    if (camera && nodeDisplayData) {
      camera.animate(
        { x: nodeDisplayData.x, y: nodeDisplayData.y, ratio: Math.min(zoomMax * 0.35, camera.getState().ratio) },
        { duration: 500 }
      );
    }
  };

  const getMovieNodeId = (movie) => {
    if (!sigmaInstance) return null;
    const graph = sigmaInstance.getGraph();
    if (!graph) return null;

    const id1 = `movie_${movie.movie_id}`;
    if (graph.hasNode(id1)) return id1;
    const id2 = `movie_${movie.id}`;
    if (graph.hasNode(id2)) return id2;
    return null;
  };

  const getActorNodeId = (actor) => {
    if (!sigmaInstance) return null;
    const graph = sigmaInstance.getGraph();
    if (!graph) return null;

    const id1 = `actor_${actor.id}`;
    if (graph.hasNode(id1)) return id1;
    return null;
  };

  useEffect(() => {
    if (selectedNodeId && sigmaInstance) {
      const graph = sigmaInstance.getGraph();
      if (graph.hasNode(selectedNodeId)) {
        const attrs = graph.getNodeAttributes(selectedNodeId);
        setNodeData(attrs);

        if (attrs.nodeType === 'movie') {
          const neighbors = graph.neighbors(selectedNodeId);
          const actors = neighbors
            .map(n => {
              const actorAttrs = graph.getNodeAttributes(n);
              const movieData = actorAttrs.data?.movies?.find(m => `movie_${m.movie_id}` === selectedNodeId || `movie_${m.id}` === selectedNodeId);
              return {
                nodeId: n,
                ...actorAttrs,
                character: movieData ? movieData.character : ''
              };
            })
            .filter(a => a.nodeType === 'actor');
          setCast(actors);

          const dirs = neighbors
            .map(n => ({ nodeId: n, ...graph.getNodeAttributes(n) }))
            .filter(d => d.nodeType === 'director');
          setMovieDirectors(dirs);
        } else {
          setCast([]);
          setMovieDirectors([]);
        }
      } else {
        setNodeData(null);
        setCast([]);
        setMovieDirectors([]);
      }
    } else {
      setNodeData(null);
      setCast([]);
      setMovieDirectors([]);
    }
  }, [selectedNodeId, sigmaInstance]);

  // Compute top stats when graph is available
  useEffect(() => {
    if (sigmaInstance) {
      const graph = sigmaInstance.getGraph();
      const actorMap = { male: null, female: null };
      let topDir = null;

      graph.forEachNode((nodeKey, attrs) => {
        if (attrs.nodeType === 'actor') {
          const movieCount = attrs.data?.movies?.length || 0;
          const gender = attrs.data?.gender || 'unknown';
          if (gender === 'male') {
            if (!actorMap.male || movieCount > actorMap.male.count) {
              actorMap.male = { label: attrs.label, count: movieCount };
            }
          } else if (gender === 'female') {
            if (!actorMap.female || movieCount > actorMap.female.count) {
              actorMap.female = { label: attrs.label, count: movieCount };
            }
          }
        } else if (attrs.nodeType === 'director') {
          const movieCount = attrs.data?.movies?.length || attrs.data?.movie_count || 0;
          if (!topDir || movieCount > topDir.count) {
            topDir = { label: attrs.label, count: movieCount };
          }
        }
      });
      setTopActor(actorMap.male);
      setTopActress(actorMap.female);
      setTopDirector(topDir);
    }
  }, [sigmaInstance]);

  const eraStats = useMemo(() => {
    if (!sigmaInstance || isLoading) return null;
    const graph = sigmaInstance.getGraph();
    if (!graph || graph.order === 0) return null;

    const [startYear, endYear] = yearRange || [1910, 2026];
    let movieCount = 0;
    let directorDebutCount = 0;
    const actorIds = new Set();
    const activeDirectorIds = new Set();
    const yearCounts = new Map();
    const genreCounts = new Map();
    const actorMovieCounts = new Map();
    const directorMovieCounts = new Map();
    let ratingSum = 0;
    let ratedCount = 0;
    let topMovie = null;
    let topBoxOfficeMovie = null;

    graph.forEachNode((node, attrs) => {
      if (attrs.nodeType === 'director') {
        const dy = attrs.data?.debut_year;
        if (dy && dy >= startYear && dy <= endYear) {
          directorDebutCount += 1;
        }
        return;
      }

      if (attrs.nodeType !== 'movie') return;
      const y = attrs.data?.year;
      if (!y || y < startYear || y > endYear) return;
      if (selectedGenres.length > 0) {
        const mGenres = attrs.data?.genres || [];
        if (!mGenres.some((g) => selectedGenres.includes(g))) return;
      }

      movieCount += 1;
      yearCounts.set(y, (yearCounts.get(y) || 0) + 1);

      const genres = attrs.data?.genres || [];
      genres.forEach((g) => genreCounts.set(g, (genreCounts.get(g) || 0) + 1));

      const { rating: va, votes: vc } = getMovieRating(attrs.data);
      if (va > 0 && vc >= 10) {
        ratingSum += va;
        ratedCount += 1;
        // Bayesian weighted rating (IMDb Top 250 formula) to prevent low-vote hype from dominating
        const m = 500;
        const C = 6.5;
        const weightedScore = (vc / (vc + m)) * va + (m / (vc + m)) * C;
        if (!topMovie || weightedScore > topMovie.weightedScore) {
          topMovie = { nodeId: node, label: attrs.label, year: y, vote_average: va, vote_count: vc, weightedScore };
        }
      }

      const rev = attrs.data?.revenue || 0;
      if (rev > 0 && (!topBoxOfficeMovie || rev > topBoxOfficeMovie.revenue)) {
        topBoxOfficeMovie = { nodeId: node, label: attrs.label, year: y, revenue: rev };
      }

      graph.forEachNeighbor(node, (nbr) => {
        const nType = graph.getNodeAttribute(nbr, 'nodeType');
        if (nType === 'actor') {
          actorIds.add(nbr);
          actorMovieCounts.set(nbr, (actorMovieCounts.get(nbr) || 0) + 1);
        } else if (nType === 'director') {
          activeDirectorIds.add(nbr);
          directorMovieCounts.set(nbr, (directorMovieCounts.get(nbr) || 0) + 1);
        }
      });
    });

    let peakYear = null;
    yearCounts.forEach((count, year) => {
      if (!peakYear || count > peakYear.count) {
        peakYear = { year, count };
      }
    });

    const topGenres = Array.from(genreCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, count]) => ({ name, count }));

    let topActorInEra = null;
    actorMovieCounts.forEach((count, nodeId) => {
      if (!topActorInEra || count > topActorInEra.count) {
        topActorInEra = { nodeId, label: graph.getNodeAttribute(nodeId, 'label'), count };
      }
    });

    let topDirectorInEra = null;
    directorMovieCounts.forEach((count, nodeId) => {
      if (!topDirectorInEra || count > topDirectorInEra.count) {
        topDirectorInEra = { nodeId, label: graph.getNodeAttribute(nodeId, 'label'), count };
      }
    });

    return {
      startYear,
      endYear,
      movieCount,
      actorCount: actorIds.size,
      directorDebutCount,
      activeDirectorCount: activeDirectorIds.size,
      avgRating: ratedCount > 0 ? ratingSum / ratedCount : null,
      peakYear,
      topGenres,
      topActor: topActorInEra,
      topDirector: topDirectorInEra,
      topMovie,
      topBoxOfficeMovie,
    };
  }, [sigmaInstance, isLoading, yearRange, selectedGenres]);

  if (!nodeData) {
    if (!eraStats) {
      return (
        <div className="panel" style={{ alignItems: 'center', justifyContent: 'center', height: '100%', color: 'white' }}>
          Select a node to view details
        </div>
      );
    }

    const topMovieVerdict = eraStats.topMovie
      ? getWatchVerdict(eraStats.topMovie.vote_average, eraStats.topMovie.vote_count)
      : null;

    return (
      <div className="panel" style={{ overflowY: 'auto' }}>
        <div className="detail-header" style={{ marginBottom: '12px' }}>
          <div>
            <span className="badge" style={{ marginBottom: '6px', display: 'inline-block' }}>
              {eraStats.startYear} – {eraStats.endYear}
            </span>
            <h2 style={{ margin: 0 }}>Live Era Snapshot</h2>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '14px' }}>
          <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}>
            <div style={{ fontSize: '0.72rem', opacity: 0.7 }}>Movies</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>{eraStats.movieCount.toLocaleString()}</div>
          </div>
          <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}>
            <div style={{ fontSize: '0.72rem', opacity: 0.7 }}>Actors</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>{eraStats.actorCount.toLocaleString()}</div>
          </div>
          <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}>
            <div style={{ fontSize: '0.72rem', opacity: 0.7 }}>Director Debuts</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>{eraStats.directorDebutCount.toLocaleString()}</div>
          </div>
          <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}>
            <div style={{ fontSize: '0.72rem', opacity: 0.7 }}>Avg Rating</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>
              {eraStats.avgRating ? eraStats.avgRating.toFixed(2) : '—'}
            </div>
          </div>
        </div>

        <div className="meta-list">
          {eraStats.peakYear && (
            <div className="meta-item">
              <span className="meta-label">Peak Year</span>
              <span className="meta-value">{eraStats.peakYear.year} ({eraStats.peakYear.count} movies)</span>
            </div>
          )}

          {eraStats.topGenres.length > 0 && (
            <div className="meta-item">
              <span className="meta-label">Top Genres</span>
              <span className="meta-value">{eraStats.topGenres.map((g) => g.name).join(', ')}</span>
            </div>
          )}

          {eraStats.topActor && (
            <div
              className="result clickable"
              style={{ cursor: 'pointer' }}
              onClick={() => handleSelectNode(eraStats.topActor.nodeId)}
              title="Click to view actor on graph"
            >
              <span className="title">Most Prolific Actor: {eraStats.topActor.label}</span>
              <span className="sub">{eraStats.topActor.count} movies in era</span>
            </div>
          )}

          {eraStats.topDirector && (
            <div
              className="result clickable"
              style={{ cursor: 'pointer' }}
              onClick={() => handleSelectNode(eraStats.topDirector.nodeId)}
              title="Click to view director on graph"
            >
              <span className="title">Most Prolific Director: {eraStats.topDirector.label}</span>
              <span className="sub">{eraStats.topDirector.count} movies in era</span>
            </div>
          )}

          {eraStats.topMovie && (
            <div
              className="result clickable"
              style={{ cursor: 'pointer' }}
              onClick={() => handleSelectNode(eraStats.topMovie.nodeId)}
              title="Click to view movie on graph"
            >
              <span className="title">Highest Rated: {eraStats.topMovie.label}</span>
              <span className="sub" style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                <span>{eraStats.topMovie.year} • {eraStats.topMovie.vote_average.toFixed(1)}</span>
                {topMovieVerdict && (
                  <span
                    style={{
                      fontSize: '0.72em',
                      fontWeight: 600,
                      padding: '1px 6px',
                      borderRadius: '999px',
                      backgroundColor: topMovieVerdict.color,
                      color: '#ffffff',
                    }}
                  >
                    {topMovieVerdict.label}
                  </span>
                )}
              </span>
            </div>
          )}
          {eraStats.topBoxOfficeMovie && (
            <div
              className="result clickable"
              style={{ cursor: 'pointer' }}
              onClick={() => handleSelectNode(eraStats.topBoxOfficeMovie.nodeId)}
              title="Click to view movie on graph"
            >
              <span className="title">Highest Box Office: {eraStats.topBoxOfficeMovie.label}</span>
              <span className="sub">
                {eraStats.topBoxOfficeMovie.year} • {formatCurrency(eraStats.topBoxOfficeMovie.revenue)}
              </span>
            </div>
          )}
        </div>
      </div>
    );
  }

  const { nodeType: type, data, label } = nodeData;

  const handleDeselect = () => {
    if (setSelectedNodeId) setSelectedNodeId(null);
    if (sigmaInstance) {
      const initialCamera = sigmaInstance.getSetting("initialCameraState");
      const camera = sigmaInstance.getCamera();
      if (camera && initialCamera) {
        camera.animate(initialCamera, { duration: 500 });
      }
    }
  };

  return (
    <div className="panel">
      <div className="sidebar-header">
        <div className="sidebar-header-top">
          <div className={`badge badge-${type}`}>
            {type === 'director' ? '◆ DIRECTOR' : type}
          </div>
          <button
            className="sidebar-close-btn"
            onClick={handleDeselect}
            title="Deselect node & reset view"
          >
            <X size={15} />
          </button>
        </div>
        <h2>{label}</h2>
        <a className="atlas-profile" href={(type === 'movie' ? '/movies/' : '/people/') + data.id}>
          {type === 'movie' ? 'Open film page' : 'Open person profile'} ↗
        </a>
      </div>

      <div className="sidebar-content">
        {type === 'movie' && data.poster_url && (
          <img src={data.poster_url} alt={label} className="sidebar-image" />
        )}
        {(type === 'actor' || type === 'director') && data.profile_url && (
          <div className="image-container">
            <img src={data.profile_url} alt={label} className={`sidebar-image ${type}`} />
          </div>
        )}

        {type === 'movie' && (
          <div className="meta-list">
            <div className="meta-item">
              <span className="meta-label">Year</span>
              <span className="meta-value">{data.year || 'Unknown'}</span>
            </div>

            {/* Directors of this movie */}
            {movieDirectors.length > 0 ? (
              <div className="meta-item">
                <span className="meta-label">Director</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {movieDirectors.map(dir => (
                    <span
                      key={dir.nodeId}
                      className="result clickable"
                      style={{
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '4px 10px',
                        borderRadius: '16px',
                        backgroundColor: 'rgba(2, 132, 199, 0.25)',
                        border: '1px solid rgba(56, 189, 248, 0.4)',
                        color: '#bae6fd',
                        fontSize: '12px',
                        fontWeight: '600'
                      }}
                      onClick={() => handleSelectNode(dir.nodeId)}
                      onMouseEnter={() => setHoveredNodeId && setHoveredNodeId(dir.nodeId)}
                      onMouseLeave={() => setHoveredNodeId && setHoveredNodeId(null)}
                      title="Click to focus Director on graph"
                    >
                      ◆ {dir.label}
                    </span>
                  ))}
                </div>
              </div>
            ) : data.directors && data.directors.length > 0 ? (
              <div className="meta-item">
                <span className="meta-label">Director</span>
                <span className="meta-value">{data.directors.map(d => d.name).join(', ')}</span>
              </div>
            ) : null}

            {data.genres && (
              <div className="meta-item">
                <span className="meta-label">Genres</span>
                <span className="meta-value">{data.genres.join(', ')}</span>
              </div>
            )}
            {(() => {
              const { rating, votes, source } = getMovieRating(data);
              if (!rating) return null;
              const verdict = getWatchVerdict(rating, votes);
              return (
                <div className="meta-item">
                  <span className="meta-label">Rating</span>
                  <span className="meta-value rating" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span>{Number(rating).toFixed(1)}</span>
                    <span style={{ fontSize: '0.78em', opacity: 0.75 }}>
                      {source}{votes ? ` • ${votes.toLocaleString()} votes` : ''}
                    </span>
                    <span
                      style={{
                        fontSize: '0.72em',
                        fontWeight: 600,
                        padding: '2px 8px',
                        borderRadius: '999px',
                        backgroundColor: verdict.color,
                        color: '#ffffff',
                      }}
                    >
                      {verdict.label}
                    </span>
                  </span>
                </div>
              );
            })()}
            {data.revenue > 0 && (
              <div className="meta-item">
                <span className="meta-label">Box Office</span>
                <span className="meta-value">{formatCurrency(data.revenue)}</span>
              </div>
            )}
            {data.overview && (
              <div className="overview-container">
                <span className="meta-label block">Overview</span>
                <p className="overview-text">{data.overview}</p>
              </div>
            )}

            {reviews.length > 0 && (
              <div className="movie-reviews-list" style={{ marginTop: '14px' }}>
                <span className="meta-label block" style={{ marginBottom: '8px' }}>
                  Reviews ({reviews.length})
                </span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '260px', overflowY: 'auto', paddingRight: '4px' }}>
                  {reviews.map((rev, idx) => {
                    const isExpanded = Boolean(expandedReviews[idx]);
                    const isLong = rev.content && rev.content.length > 180;
                    const text = isLong && !isExpanded ? `${rev.content.slice(0, 180)}...` : rev.content;
                    return (
                      <div
                        key={`${rev.author || 'anon'}-${idx}`}
                        style={{
                          padding: '8px 10px',
                          borderRadius: '6px',
                          background: 'rgba(255, 255, 255, 0.04)',
                          border: '1px solid rgba(255, 255, 255, 0.08)',
                          fontSize: '0.82rem',
                          lineHeight: 1.45,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', opacity: 0.85, fontSize: '0.76rem' }}>
                          <strong>{rev.author || 'TMDB User'}</strong>
                          <span>
                            {rev.rating ? `★ ${rev.rating}/10` : ''}
                            {rev.rating && rev.created_at ? ' • ' : ''}
                            {rev.created_at || ''}
                          </span>
                        </div>
                        <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{text}</p>
                        {isLong && (
                          <button
                            type="button"
                            onClick={() => setExpandedReviews((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#ffb627',
                              cursor: 'pointer',
                              padding: '4px 0 0',
                              fontSize: '0.76rem',
                            }}
                          >
                            {isExpanded ? 'Show less' : 'Read more'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {cast.length > 0 && (
              <div className="movie-cast-list">
                <span className="meta-label block" style={{ marginTop: '16px', marginBottom: '12px' }}>Cast</span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '350px', overflowY: 'auto', paddingRight: '4px' }}>
                  {cast.map((actor, idx) => (
                    <div
                      key={actor.nodeId || actor.data?.id || idx}
                      className="result clickable"
                      style={{ cursor: 'pointer' }}
                      onClick={() => handleSelectNode(actor.nodeId)}
                      onMouseEnter={() => setHoveredNodeId && setHoveredNodeId(actor.nodeId)}
                      onMouseLeave={() => setHoveredNodeId && setHoveredNodeId(null)}
                      title="Click to view actor on graph"
                    >
                      <span className="title">{actor.label}</span>
                      <span className="sub">{actor.character || 'Actor'}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {type === 'actor' && (
          <div className="meta-list">
            <div className="meta-item">
              <span className="meta-label">Era / Year</span>
              <span className="meta-value">{data.dobLabel || (data.dobYear ? `c. ${data.dobYear}` : 'Unknown')}</span>
            </div>
            <div className="meta-item">
              <span className="meta-label">Known For</span>
              <span className="meta-value">{data.movies ? data.movies.length : 0} Movies</span>
            </div>
            {data.movies && data.movies.length > 0 && (
              <div className="actor-movies-list">
                <span className="meta-label block" style={{ marginTop: '16px', marginBottom: '12px' }}>Filmography</span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '400px', overflowY: 'auto', paddingRight: '4px' }}>
                  {[...data.movies]
                    .sort((a, b) => (b.year || 0) - (a.year || 0))
                    .map((movie, idx) => {
                      const movieNodeId = getMovieNodeId(movie);
                      const isAvailable = Boolean(movieNodeId);
                      return (
                        <div
                          key={movie.movie_id || movie.id || idx}
                          className={`result ${isAvailable ? 'clickable' : ''}`}
                          style={{ cursor: isAvailable ? 'pointer' : 'default', opacity: isAvailable ? 1 : 0.6 }}
                          onClick={() => isAvailable && handleSelectNode(movieNodeId)}
                          onMouseEnter={() => isAvailable && setHoveredNodeId && setHoveredNodeId(movieNodeId)}
                          onMouseLeave={() => isAvailable && setHoveredNodeId && setHoveredNodeId(null)}
                          title={isAvailable ? "Click to view movie on graph" : "Movie not on graph"}
                        >
                          <span className="title">{movie.title}</span>
                          <span className="sub">{movie.year || 'Unknown Year'} {movie.character ? ` • ${movie.character}` : ''}</span>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        )}

        {type === 'director' && (
          <div className="meta-list">
            {/* Interactive Graph Action Controls */}


            <div className="meta-item">
              <span className="meta-label">Debut Era</span>
              <span className="meta-value">{data.debutLabel || (data.debut_year ? `c. ${data.debut_year}` : 'Unknown')}</span>
            </div>
            <div className="meta-item">
              <span className="meta-label">Career Output</span>
              <span className="meta-value">{data.movies ? data.movies.length : data.movie_count || 0} Films</span>
            </div>
            {data.top_genres && data.top_genres.length > 0 && (
              <div className="meta-item">
                <span className="meta-label">Key Genres</span>
                <span className="meta-value">{data.top_genres.join(', ')}</span>
              </div>
            )}

            {/* Filmography */}
            {data.movies && data.movies.length > 0 && (
              <div className="director-movies-list">
                <span className="meta-label block" style={{ marginTop: '16px', marginBottom: '12px' }}>Filmography</span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '350px', overflowY: 'auto', paddingRight: '4px' }}>
                  {[...data.movies]
                    .sort((a, b) => (b.year || 0) - (a.year || 0))
                    .map((movie, idx) => {
                      const movieNodeId = getMovieNodeId(movie);
                      const isAvailable = Boolean(movieNodeId);
                      return (
                        <div
                          key={movie.movie_id || movie.id || idx}
                          className={`result ${isAvailable ? 'clickable' : ''}`}
                          style={{ cursor: isAvailable ? 'pointer' : 'default', opacity: isAvailable ? 1 : 0.6 }}
                          onClick={() => isAvailable && handleSelectNode(movieNodeId)}
                          onMouseEnter={() => isAvailable && setHoveredNodeId && setHoveredNodeId(movieNodeId)}
                          onMouseLeave={() => isAvailable && setHoveredNodeId && setHoveredNodeId(null)}
                          title={isAvailable ? "Click to view movie on graph" : "Movie not on graph"}
                        >
                          <span className="title">{movie.title}</span>
                          <span className="sub">{movie.year || 'Unknown Year'} {movie.vote_average ? ` • ${Number(movie.vote_average).toFixed(1)}` : ''}</span>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* Top Frequent Actor Collaborators */}
            {data.top_actors && data.top_actors.length > 0 && (
              <div className="director-collaborators-list">
                <span className="meta-label block" style={{ marginTop: '16px', marginBottom: '12px' }}>Frequent Actors</span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '220px', overflowY: 'auto', paddingRight: '4px' }}>
                  {data.top_actors.map((actor, idx) => {
                    const actorNodeId = getActorNodeId(actor);
                    const isAvailable = Boolean(actorNodeId);
                    return (
                      <div
                        key={actor.id || idx}
                        className={`result ${isAvailable ? 'clickable' : ''}`}
                        style={{ cursor: isAvailable ? 'pointer' : 'default', opacity: isAvailable ? 1 : 0.7 }}
                        onClick={() => isAvailable && handleSelectNode(actorNodeId)}
                        onMouseEnter={() => isAvailable && setHoveredNodeId && setHoveredNodeId(actorNodeId)}
                        onMouseLeave={() => isAvailable && setHoveredNodeId && setHoveredNodeId(null)}
                        title={isAvailable ? "Click to view actor on graph" : "Actor not on graph"}
                      >
                        <span className="title">{actor.name}</span>
                        <span className="sub">{actor.count} {actor.count === 1 ? 'film' : 'films'}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Sidebar;
