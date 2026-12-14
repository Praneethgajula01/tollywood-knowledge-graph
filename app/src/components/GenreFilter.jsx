const GENRE_OPTIONS = [
  { label: 'Action', genres: ['Action'], color: '#b91c1c', bgImage: '/images/genre-action.jpg' },
  { label: 'Drama', genres: ['Drama'], color: '#1d4ed8', bgImage: '/images/genre-drama.jpg' },
  { label: 'Comedy', genres: ['Comedy'], color: '#ea580c', bgImage: '/images/genre-comedy.jpg' },
  { label: 'Romance', genres: ['Romance'], color: '#be185d', bgImage: '/images/genre-romance.jpg' },
  { label: 'Thriller', genres: ['Thriller', 'Mystery'], color: '#0f766e', bgImage: '/images/genre-thriller.jpg' },
  { label: 'Horror', genres: ['Horror'], color: '#7c2d12', bgImage: '/images/genre-horror.jpg' },
  { label: 'Family', genres: ['Family', 'Animation'], color: '#15803d', bgImage: '/images/genre-family.jpg' },
  { label: 'Crime', genres: ['Crime'], color: '#334155', bgImage: '/images/genre-crime.jpg' },
  { label: 'Sci-Fi / Fantasy', genres: ['Science Fiction', 'Fantasy'], color: '#6d28d9', bgImage: '/images/genre-scifi.jpg' },
];

const GenreFilter = ({ selectedGenres, setSelectedGenres }) => {
  const toggleGenre = (genresList) => {
    const isSelected = genresList.every((g) => selectedGenres.includes(g));
    if (isSelected) {
      setSelectedGenres(selectedGenres.filter((g) => !genresList.includes(g)));
    } else {
      setSelectedGenres(Array.from(new Set([...selectedGenres, ...genresList])));
    }
  };

  return (
    <div style={{ marginTop: '14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
        <span style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', opacity: 0.85 }}>
          Filter by Genre
        </span>
        {selectedGenres.length > 0 && (
          <button
            type="button"
            onClick={() => setSelectedGenres([])}
            style={{
              background: 'rgba(255,255,255,0.12)',
              border: '1px solid rgba(255,255,255,0.2)',
              color: '#fff',
              borderRadius: '4px',
              padding: '0px 5px',
              fontSize: '9px',
              lineHeight: '14px',
              cursor: 'pointer',
            }}
          >
            All
          </button>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
        {GENRE_OPTIONS.map((opt) => {
          const active = opt.genres.some((g) => selectedGenres.includes(g));
          return (
            <button
              key={opt.label}
              type="button"
              onClick={() => toggleGenre(opt.genres)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
                padding: '6px 4px',
                aspectRatio: '1 / 1',
                borderRadius: '6px',
                fontSize: '10px',
                fontWeight: 600,
                cursor: 'pointer',
                width: '100%',
                textAlign: 'center',
                lineHeight: 1.15,
                background: opt.bgImage
                  ? `linear-gradient(rgba(0, 0, 0, ${active ? '0.25' : '0.45'}), rgba(0, 0, 0, ${active ? '0.35' : '0.6'})), url(${opt.bgImage}) center/cover no-repeat`
                  : active
                    ? opt.color
                    : 'rgba(255, 255, 255, 0.08)',
                border: active ? '2px solid rgba(255, 255, 255, 0.85)' : '1px solid rgba(255, 255, 255, 0.16)',
                color: '#ffffff',
                textShadow: opt.bgImage ? '0 1px 3px rgba(0, 0, 0, 0.9)' : 'none',
                transition: 'all 0.15s ease',
              }}
            >
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: opt.color,
                  border: active ? '1px solid #fff' : 'none',
                }}
              />
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default GenreFilter;
