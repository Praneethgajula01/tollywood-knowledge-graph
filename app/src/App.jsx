import { useState, useEffect } from 'react';
import { SigmaContainer, useLoadGraph, useRegisterEvents, useSigma } from '@react-sigma/core';
import { NodeSquareProgram } from '@sigma/node-square';
import { NodeCircleProgram } from 'sigma/rendering';
import { NodeDiamondProgram } from './rendering/NodeDiamondProgram';
import { loadGraphData } from './data/parser';
import Sidebar from './components/Sidebar';
import SearchBar from './components/SearchBar';
import YearTimelineFilter, { MIN_YEAR, MAX_YEAR } from './components/YearTimelineFilter';
import GenreFilter from './components/GenreFilter';

import DobScale from './components/DobScale';

const DENSITY_LIMITS = { light: 450, medium: 1200, full: Infinity };

const GraphManager = ({ setHoveredNode, hoveredNodeId, selectedNodeId, setSelectedNode, isLoading, setIsLoading, setSigmaInstance, castNetworkMode = true, yearRange, selectedGenres = [], showDirectors = false, density = 'light' }) => {
  const loadGraph = useLoadGraph();
  const sigma = useSigma();
  const registerEvents = useRegisterEvents();

  useEffect(() => {
    setSigmaInstance(sigma);
  }, [sigma, setSigmaInstance]);

  useEffect(() => {
    loadGraphData().then(graph => {
      loadGraph(graph);
      const focusRequestedNode = requestedNode && graph.hasNode(requestedNode);
      if (focusRequestedNode) setSelectedNode(requestedNode);
      setIsLoading(false);
      
      // Wait for the camera to fit the graph, then lock zoom out and record initial state
      setTimeout(() => {
        if (sigma && sigma.getCamera()) {
          const state = sigma.getCamera().getState();
          sigma.setSetting("zoomMax", state.ratio);
          sigma.setSetting("initialCameraState", { x: state.x, y: state.y, ratio: state.ratio });
          if (focusRequestedNode) {
            let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
            graph.forEachNode((_, a) => {
              if (typeof a.x === 'number' && typeof a.y === 'number') {
                if (a.x < minX) minX = a.x;
                if (a.x > maxX) maxX = a.x;
                if (a.y < minY) minY = a.y;
                if (a.y > maxY) maxY = a.y;
              }
            });
            const gx = graph.getNodeAttribute(requestedNode, 'x');
            const gy = graph.getNodeAttribute(requestedNode, 'y');
            if (typeof gx === 'number' && typeof gy === 'number' && isFinite(minX)) {
              const cx = (gx - minX) / (maxX - minX || 1);
              const cy = (gy - minY) / (maxY - minY || 1);
              sigma.getCamera().animate({ x: cx, y: cy, ratio: 0.25 }, { duration: 350 });
            }
          }
        }
      }, 100);
    }).catch(error => {
      console.error("Failed to load graph data", error);
      setIsLoading(false);
    });
  }, [loadGraph, setIsLoading, setSelectedNode, sigma]);

  useEffect(() => {
    registerEvents({
      enterNode: (event) => setHoveredNode(event.node),
      leaveNode: () => setHoveredNode(null),
      clickNode: (event) => {
        setSelectedNode(event.node);
      },
      clickStage: () => {
        setSelectedNode(null);
        const initialCamera = sigma.getSetting("initialCameraState");
        if (initialCamera && sigma.getCamera()) {
          sigma.getCamera().animate(initialCamera, { duration: 500 });
        }
      },
    });
  }, [registerEvents, setHoveredNode, setSelectedNode, sigma]);

  useEffect(() => {
    const graph = sigma.getGraph();
    if (!graph) return;

    const isYearFiltered = Boolean(yearRange && (yearRange[0] > MIN_YEAR || yearRange[1] < MAX_YEAR));
    const isGenreFiltered = selectedGenres.length > 0;
    const isDensityFiltered = density !== 'full';
    const isFiltered = isYearFiltered || isGenreFiltered || isDensityFiltered;

    let allowedMovies = null;
    if (isDensityFiltered) {
      const limit = DENSITY_LIMITS[density] || 200;
      const movieList = [];
      graph.forEachNode((node, attrs) => {
        if (attrs.nodeType === 'movie') {
          movieList.push({ node, pop: attrs.data?.popularity || 0 });
        }
      });
      movieList.sort((a, b) => b.pop - a.pop);
      allowedMovies = new Set(movieList.slice(0, limit).map((m) => m.node));
    }

    let visibleNodes = null;
    if (isFiltered) {
      visibleNodes = new Set();
      const [minY, maxY] = yearRange || [MIN_YEAR, MAX_YEAR];
      graph.forEachNode((node, attrs) => {
        if (attrs.nodeType === 'movie') {
          if (allowedMovies && !allowedMovies.has(node)) return;
          const y = attrs.data?.year;
          const yearOk = !isYearFiltered || (y && y >= minY && y <= maxY);
          const genreOk = !isGenreFiltered || (Array.isArray(attrs.data?.genres) && attrs.data.genres.some((g) => selectedGenres.includes(g)));
          if (yearOk && genreOk) {
            visibleNodes.add(node);
            graph.forEachNeighbor(node, (nbr) => {
              if (showDirectors || graph.getNodeAttribute(nbr, 'nodeType') !== 'director') {
                visibleNodes.add(nbr);
              }
            });
          }
        }
      });
    }

    const isNodeVisible = (node) => {
      if (!showDirectors && graph.getNodeAttribute(node, 'nodeType') === 'director') return false;
      if (isFiltered && !visibleNodes.has(node)) return false;
      return true;
    };

    const activeNodeId = hoveredNodeId || selectedNodeId;

    if (!activeNodeId) {
      if (!isFiltered && showDirectors) {
        sigma.setSetting("nodeReducer", null);
        sigma.setSetting("edgeReducer", null);
      } else {
        sigma.setSetting("nodeReducer", (node, data) =>
          isNodeVisible(node) ? data : { ...data, hidden: true }
        );
        sigma.setSetting("edgeReducer", (edge, data) => {
          const u = graph.source(edge);
          const v = graph.target(edge);
          return isNodeVisible(u) && isNodeVisible(v) ? data : { ...data, hidden: true };
        });
      }
      return;
    }

    if (!graph.hasNode(activeNodeId)) return;

    const selectedType = selectedNodeId && graph.hasNode(selectedNodeId) ? graph.getNodeAttribute(selectedNodeId, 'nodeType') : null;
    const hoveredType = hoveredNodeId && graph.hasNode(hoveredNodeId) ? graph.getNodeAttribute(hoveredNodeId, 'nodeType') : null;

    // --- CASE 1: COLLABORATION SPOTLIGHT (Hovering Actor while Director selected, or vice versa) ---
    const isDirectorActorCollab = (
      selectedNodeId &&
      hoveredNodeId &&
      selectedNodeId !== hoveredNodeId &&
      ((selectedType === 'director' && hoveredType === 'actor') ||
       (selectedType === 'actor' && hoveredType === 'director'))
    );

    if (isDirectorActorCollab) {
      const directorId = selectedType === 'director' ? selectedNodeId : hoveredNodeId;
      const actorId = selectedType === 'actor' ? selectedNodeId : hoveredNodeId;

      const directorMovies = new Set(graph.neighbors(directorId));
      const actorMovies = new Set(graph.neighbors(actorId));
      const sharedMovies = new Set([...directorMovies].filter(m => actorMovies.has(m)));

      sigma.setSetting("nodeReducer", (node, data) => {
        const res = { ...data };
        if (node === directorId || node === actorId) {
          res.forceLabel = true;
          res.size = (data.size || 5) * 1.6;
          res.highlighted = true;
          res.zIndex = 3;
        } else if (sharedMovies.has(node)) {
          res.forceLabel = true;
          res.size = (data.size || 5) * 1.4;
          res.highlighted = true;
          res.zIndex = 2;
        } else if (directorMovies.has(node)) {
          // Dim non-collaborating movies of this director
          res.color = "rgba(180, 180, 180, 0.2)";
          res.label = "";
          res.zIndex = 0;
        } else {
          res.hidden = true;
        }
        return res;
      });

      sigma.setSetting("edgeReducer", (edge, data) => {
        const res = { ...data };
        const u = graph.source(edge);
        const v = graph.target(edge);

        const connectsDirToShared = (u === directorId && sharedMovies.has(v)) || (v === directorId && sharedMovies.has(u));
        const connectsActorToShared = (u === actorId && sharedMovies.has(v)) || (v === actorId && sharedMovies.has(u));

        if (connectsDirToShared) {
          res.color = "rgba(56, 189, 248, 1)"; // Glowing azure
          res.size = 2.0;
          res.zIndex = 3;
        } else if (connectsActorToShared) {
          res.color = "rgba(251, 146, 60, 1)"; // Glowing amber
          res.size = 2.0;
          res.zIndex = 3;
        } else {
          res.hidden = true;
        }
        return res;
      });
      return;
    }

    // --- CASE 2: FILM SPOTLIGHT (Hovering a movie while Director selected) ---
    const isDirectorMovieCollab = (
      selectedNodeId &&
      hoveredNodeId &&
      selectedNodeId !== hoveredNodeId &&
      ((selectedType === 'director' && hoveredType === 'movie') ||
       (selectedType === 'movie' && hoveredType === 'director'))
    );

    if (isDirectorMovieCollab) {
      const directorId = selectedType === 'director' ? selectedNodeId : hoveredNodeId;
      const movieId = selectedType === 'movie' ? selectedNodeId : hoveredNodeId;

      const movieActors = new Set(
        graph.neighbors(movieId).filter(n => graph.getNodeAttribute(n, 'nodeType') === 'actor')
      );
      const directorMovies = new Set(graph.neighbors(directorId));

      sigma.setSetting("nodeReducer", (node, data) => {
        const res = { ...data };
        if (node === directorId || node === movieId) {
          res.forceLabel = true;
          res.size = (data.size || 5) * 1.7;
          res.highlighted = true;
          res.zIndex = 3;
        } else if (movieActors.has(node)) {
          res.forceLabel = true;
          res.highlighted = true;
          res.zIndex = 2;
        } else if (directorMovies.has(node)) {
          res.color = "rgba(180, 180, 180, 0.2)";
          res.label = "";
          res.zIndex = 0;
        } else {
          res.hidden = true;
        }
        return res;
      });

      sigma.setSetting("edgeReducer", (edge, data) => {
        const res = { ...data };
        const u = graph.source(edge);
        const v = graph.target(edge);

        const isDirEdge = (u === directorId && v === movieId) || (v === directorId && u === movieId);
        const isActorEdge = (u === movieId && movieActors.has(v)) || (v === movieId && movieActors.has(u));

        if (isDirEdge) {
          res.color = "rgba(56, 189, 248, 1)";
          res.size = 2.2;
          res.zIndex = 3;
        } else if (isActorEdge) {
          res.color = "rgba(251, 146, 60, 0.9)";
          res.size = 1.3;
          res.zIndex = 2;
        } else {
          res.hidden = true;
        }
        return res;
      });
      return;
    }

    // --- CASE 3: DIRECTOR SELECTION (With optional 2-hop Cast Network) ---
    const activeType = graph.getNodeAttribute(activeNodeId, 'nodeType');

    if (activeType === 'director') {
      const directMovies = new Set(graph.neighbors(activeNodeId));
      const connectedActors = new Set();

      if (castNetworkMode) {
        directMovies.forEach(m => {
          graph.neighbors(m).forEach(n => {
            if (graph.getNodeAttribute(n, 'nodeType') === 'actor') {
              connectedActors.add(n);
            }
          });
        });
      }

      sigma.setSetting("nodeReducer", (node, data) => {
        const res = { ...data };
        if (node === activeNodeId) {
          res.forceLabel = true;
          res.size = (data.size || 5) * 1.6;
          res.highlighted = true;
          res.zIndex = 3;
        } else if (directMovies.has(node)) {
          res.forceLabel = true;
          res.highlighted = true;
          res.zIndex = 2;
        } else if (castNetworkMode && connectedActors.has(node)) {
          res.zIndex = 1;
        } else {
          if (selectedNodeId) {
            res.hidden = true;
          } else {
            res.color = "rgba(200, 195, 185, 0.3)";
            res.label = "";
            res.zIndex = 0;
          }
        }
        return res;
      });

      sigma.setSetting("edgeReducer", (edge, data) => {
        const res = { ...data };
        if (graph.hasExtremity(edge, activeNodeId)) {
          res.color = "rgba(2, 132, 199, 0.95)";
          res.size = 1.1;
          res.zIndex = 2;
        } else if (castNetworkMode) {
          const u = graph.source(edge);
          const v = graph.target(edge);
          const hasMovie = directMovies.has(u) || directMovies.has(v);
          const hasActor = connectedActors.has(u) || connectedActors.has(v);

          if (hasMovie && hasActor) {
            res.color = "rgba(180, 83, 9, 0.35)";
            res.size = 0.3;
            res.zIndex = 0;
          } else {
            res.hidden = true;
          }
        } else {
          res.hidden = true;
        }
        return res;
      });
      return;
    }

    // --- CASE 4: DEFAULT (Movie or Actor 1-hop view) ---
    const neighbors = new Set(graph.neighbors(activeNodeId));

    sigma.setSetting("nodeReducer", (node, data) => {
      const res = { ...data };
      if (node === activeNodeId || neighbors.has(node)) {
        if (node === activeNodeId) {
          res.forceLabel = true;
          res.size = (data.size || 5) * 1.5;
          res.highlighted = true;
        }
        res.zIndex = 1;
        res.highlighted = true;
      } else {
        if (selectedNodeId) {
          res.hidden = true;
        } else {
          res.color = "rgba(200, 195, 185, 0.3)";
          res.label = "";
          res.zIndex = 0;
        }
      }
      return res;
    });

    sigma.setSetting("edgeReducer", (edge, data) => {
      const res = { ...data };
      if (graph.hasExtremity(edge, activeNodeId)) {
        const type = graph.getNodeAttribute(activeNodeId, 'nodeType');
        res.color = type === 'director' ? "rgba(2, 132, 199, 0.95)" : "rgba(92, 45, 18, 0.9)";
        res.size = 1.0;
        res.zIndex = 1;
      } else {
        res.hidden = true;
      }
      return res;
    });
  }, [hoveredNodeId, selectedNodeId, sigma, castNetworkMode, yearRange, selectedGenres, showDirectors, density, isLoading]);

  useEffect(() => {
    const graph = sigma.getGraph();
    if (!graph || graph.order === 0) return;

    const camera = sigma.getCamera();
    const isYearFiltered = Boolean(yearRange && (yearRange[0] > MIN_YEAR || yearRange[1] < MAX_YEAR));
    const isGenreFiltered = selectedGenres.length > 0;

    if (!isYearFiltered && !isGenreFiltered && showDirectors) {
      const initialCamera = sigma.getSetting("initialCameraState") || { x: 0.5, y: 0.5, ratio: 1 };
      camera.animate(initialCamera, { duration: 350 });
      return;
    }

    const [minYYear, maxYYear] = yearRange || [MIN_YEAR, MAX_YEAR];
    const visibleNodes = new Set();
    let fullMinX = Infinity, fullMaxX = -Infinity, fullMinY = Infinity, fullMaxY = -Infinity;

    graph.forEachNode((node, attrs) => {
      const gx = attrs.x;
      const gy = attrs.y;
      if (typeof gx === 'number' && typeof gy === 'number') {
        if (gx < fullMinX) fullMinX = gx;
        if (gx > fullMaxX) fullMaxX = gx;
        if (gy < fullMinY) fullMinY = gy;
        if (gy > fullMaxY) fullMaxY = gy;
      }
      if (attrs.nodeType === 'movie') {
        const y = attrs.data?.year;
        const yearOk = !isYearFiltered || (y && y >= minYYear && y <= maxYYear);
        const genreOk = !isGenreFiltered || (Array.isArray(attrs.data?.genres) && attrs.data.genres.some((g) => selectedGenres.includes(g)));
        if (yearOk && genreOk) {
          visibleNodes.add(node);
          graph.forEachNeighbor(node, (nbr) => {
            if (showDirectors || graph.getNodeAttribute(nbr, 'nodeType') !== 'director') {
              visibleNodes.add(nbr);
            }
          });
        }
      }
    });

    if (visibleNodes.size === 0 || !isFinite(fullMinX)) return;

    let visMinX = Infinity, visMaxX = -Infinity, visMinY = Infinity, visMaxY = -Infinity;
    for (const id of visibleNodes) {
      const gx = graph.getNodeAttribute(id, 'x');
      const gy = graph.getNodeAttribute(id, 'y');
      if (typeof gx === 'number' && typeof gy === 'number') {
        if (gx < visMinX) visMinX = gx;
        if (gx > visMaxX) visMaxX = gx;
        if (gy < visMinY) visMinY = gy;
        if (gy > visMaxY) visMaxY = gy;
      }
    }

    if (!isFinite(visMinX)) return;

    const fullW = fullMaxX - fullMinX || 1;
    const fullH = fullMaxY - fullMinY || 1;
    const cx = ((visMinX + visMaxX) / 2 - fullMinX) / fullW;
    const cy = ((visMinY + visMaxY) / 2 - fullMinY) / fullH;
    const spanX = (visMaxX - visMinX) / fullW;
    const spanY = (visMaxY - visMinY) / fullH;
    const ratio = Math.min(Math.max(Math.max(spanX, spanY) * 1.15, 0.08), 1.0);

    camera.animate({ x: cx, y: cy, ratio }, { duration: 350 });
  }, [yearRange, selectedGenres, showDirectors, sigma]);

  return null;
};

const sigmaSettings = {
  nodeProgramClasses: {
    square: NodeSquareProgram,
    circle: NodeCircleProgram,
    diamond: NodeDiamondProgram,
  },
  defaultNodeType: "square",
  labelRenderedSizeThreshold: 2,
  defaultNodeColor: "#e0d9cc",
  defaultEdgeColor: "#5c2d12",
  minEdgeSize: 0.1,
  maxEdgeSize: 1.5,
  labelSize: 14,
  labelFont: "Arial",
  labelWeight: "normal",
  defaultLabelColor: "#333333",
  hoverRenderer: (context, data, settings) => {
    // Draw node shape
    const nodeSize = data.size || 5;
    context.fillStyle = data.color || settings.defaultNodeColor;

    if (data.type === 'diamond' || data.nodeType === 'director') {
      context.beginPath();
      context.moveTo(data.x, data.y - nodeSize * 1.35);
      context.lineTo(data.x + nodeSize * 1.35, data.y);
      context.lineTo(data.x, data.y + nodeSize * 1.35);
      context.lineTo(data.x - nodeSize * 1.35, data.y);
      context.closePath();
      context.fill();
      context.lineWidth = 2.5;
      context.strokeStyle = "#38bdf8";
      context.stroke();
    } else if (data.type === 'circle' || data.nodeType === 'actor') {
      context.beginPath();
      context.arc(data.x, data.y, nodeSize, 0, Math.PI * 2);
      context.closePath();
      context.fill();
    } else {
      context.fillRect(data.x - nodeSize, data.y - nodeSize, nodeSize * 2, nodeSize * 2);
    }

    // Draw label with background
    if (!data.label) return;
    const size = settings.labelSize || 14;
    const font = settings.labelFont || "Arial";
    const weight = settings.labelWeight || "normal";
    context.font = `${weight} ${size}px ${font}`;
    const width = context.measureText(data.label).width;

    const textOffsetX = nodeSize + 4;
    const textOffsetY = size / 3;
    const paddingX = 6;
    const paddingY = 4;

    context.fillStyle = "#ffffff";
    context.fillRect(
      data.x + textOffsetX - paddingX,
      data.y + textOffsetY - size - paddingY + 3,
      width + (paddingX * 2),
      size + (paddingY * 2)
    );

    context.fillStyle = data.nodeType === 'director' ? "#0369a1" : "#7a280f";
    context.fillText(data.label, data.x + textOffsetX, data.y + textOffsetY + 1);
  }
};

const query = new URLSearchParams(location.search);
const requestedRole = ['movie', 'actor', 'director'].find(role => /^\d+$/.test(query.get(role) || ''));
const requestedNode = requestedRole && requestedRole + '_' + query.get(requestedRole);
const wideScreen = () => !window.matchMedia('(max-width: 760px)').matches;

function App() {
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [hoveredNodeId, setHoveredNodeId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sigmaInstance, setSigmaInstance] = useState(null);
  const [castNetworkMode, setCastNetworkMode] = useState(true);
  
  const [leftOpen, setLeftOpen] = useState(wideScreen);
  const [rightOpen, setRightOpen] = useState(() => Boolean(requestedNode) || wideScreen());
  const [yearRange, setYearRange] = useState([MIN_YEAR, MAX_YEAR]);
  const [selectedGenres, setSelectedGenres] = useState([]);
  const [showDirectors, setShowDirectors] = useState(requestedRole === 'director');
  const [density, setDensity] = useState(requestedNode ? 'full' : 'light');

  const cycleDensity = () => {
    setDensity((prev) => (prev === 'light' ? 'medium' : prev === 'medium' ? 'full' : 'light'));
  };

  return (
    <>
      <header>
        <h1>Telugu Chitram Knowledge Graph</h1>
        <a className="atlas-home" href="/home">Telugu Chitram home ↗</a>
        <div className="meta">తెలుగు సినిమా… ఒకే గ్రాఫ్లో</div>
      </header>
      <div className="shell">
        <aside className={`list-panel ${leftOpen ? '' : 'closed'}`} id="listPanel">
          <div className="panel">
            <SearchBar
              sigmaInstance={sigmaInstance}
              setSelectedNodeId={setSelectedNodeId}
              setHoveredNodeId={setHoveredNodeId}
            />
            <p style={{ marginTop: '16px' }}>
              Explore the constellation of Telugu cinema. Search for your favorite actors, directors, or movies.
            </p>
            <YearTimelineFilter
              sigmaInstance={sigmaInstance}
              isLoading={isLoading}
              yearRange={yearRange}
              setYearRange={setYearRange}
            />
            <GenreFilter
              selectedGenres={selectedGenres}
              setSelectedGenres={setSelectedGenres}
            />
          </div>
        </aside>

        <button className="toggle-line" aria-expanded={leftOpen} aria-label="Toggle Left Panel" onClick={() => { setLeftOpen(!leftOpen); if (!wideScreen()) setRightOpen(false); }} title="Toggle Left Panel"><span>{leftOpen ? '✕ Graph' : 'Filters'}</span></button>

        <main className="stage" id="graphStage">
          <div
            style={{
              position: 'absolute',
              top: '8px',
              right: '8px',
              zIndex: 20,
              display: 'flex',
              gap: '6px',
              alignItems: 'center',
            }}
          >
            <button
              type="button"
              onClick={cycleDensity}
              title="Switch graph density (Light / Medium / Full)"
              style={{
                width: 'auto',
                minHeight: 'unset',
                lineHeight: 1.2,
                padding: '3px 7px',
                borderRadius: '4px',
                fontSize: '10px',
                fontWeight: 700,
                letterSpacing: '0.02em',
                cursor: 'pointer',
                background: density === 'full' ? '#6b2d14' : 'rgba(107, 45, 20, 0.72)',
                border: density === 'full' ? '1px solid #ffffff' : '1px solid rgba(255, 255, 255, 0.35)',
                color: '#ffffff',
                boxShadow: '0 1px 4px rgba(0, 0, 0, 0.22)',
                transition: 'all 0.15s ease',
              }}
            >
              {`Density: ${density.charAt(0).toUpperCase() + density.slice(1)}`}
            </button>
            <button
              type="button"
              onClick={() => setShowDirectors((prev) => !prev)}
              title={showDirectors ? 'Hide director nodes' : 'Show director nodes'}
              style={{
                width: 'auto',
                minHeight: 'unset',
                lineHeight: 1.2,
                padding: '3px 7px',
                borderRadius: '4px',
                fontSize: '10px',
                fontWeight: 700,
                letterSpacing: '0.02em',
                cursor: 'pointer',
                background: showDirectors ? '#6b2d14' : 'rgba(107, 45, 20, 0.72)',
                border: showDirectors ? '1px solid #ffffff' : '1px solid rgba(255, 255, 255, 0.35)',
                color: '#ffffff',
                boxShadow: '0 1px 4px rgba(0, 0, 0, 0.22)',
                transition: 'all 0.15s ease',
              }}
            >
              {showDirectors ? 'Directors: ON' : 'Directors: OFF'}
            </button>
          </div>
          {isLoading && (
            <div className="loading-overlay">
              <div className="spinner"></div>
              <p>Laying out Knowledge Graph...</p>
            </div>
          )}
          <SigmaContainer
            style={{ width: "100%", height: "100%", position: "absolute" }}
            settings={sigmaSettings}
          >
            <GraphManager
              setHoveredNode={setHoveredNodeId}
              hoveredNodeId={hoveredNodeId}
              selectedNodeId={selectedNodeId}
              setSelectedNode={setSelectedNodeId}
              isLoading={isLoading}
              setIsLoading={setIsLoading}
              setSigmaInstance={setSigmaInstance}
              castNetworkMode={castNetworkMode}
              yearRange={yearRange}
              selectedGenres={selectedGenres}
              showDirectors={showDirectors}
              density={density}
            />
            <DobScale />
          </SigmaContainer>
        </main>

        <button className="toggle-line" aria-expanded={rightOpen} aria-label="Toggle Right Panel" onClick={() => { setRightOpen(!rightOpen); if (!wideScreen()) setLeftOpen(false); }} title="Toggle Right Panel"><span>{rightOpen ? '✕ Graph' : 'Details'}</span></button>

        <aside className={`detail ${rightOpen ? '' : 'closed'}`} id="detailPanel">
          <Sidebar
            selectedNodeId={selectedNodeId}
            setSelectedNodeId={setSelectedNodeId}
            setHoveredNodeId={setHoveredNodeId}
            sigmaInstance={sigmaInstance}
            castNetworkMode={castNetworkMode}
            setCastNetworkMode={setCastNetworkMode}
            yearRange={yearRange}
            selectedGenres={selectedGenres}
            isLoading={isLoading}
          />
        </aside>
      </div>
    </>
  );
}

export default App;
