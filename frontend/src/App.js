import React, { useState, useEffect, useMemo } from 'react';
import ProjectCard from './components/ProjectCard';

const API_URL = 'http://localhost:3001';

function App() {
  const [projects, setProjects] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [projectsRes, statsRes] = await Promise.all([
        fetch(`${API_URL}/api/projects`),
        fetch(`${API_URL}/api/stats`)
      ]);

      if (!projectsRes.ok || !statsRes.ok) {
        throw new Error('Failed to fetch data');
      }

      const projectsData = await projectsRes.json();
      const statsData = await statsRes.json();

      setProjects(projectsData.projects);
      setStats(statsData);
      setError(null);
    } catch (err) {
      setError('Unable to connect to the backend. Make sure the server is running on port 3001.');
    } finally {
      setLoading(false);
    }
  };

  const filteredProjects = useMemo(() => {
    return projects.filter(project => {
      const matchesSearch = project.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        project.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        project.primaryLanguage.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesFilter = activeFilter === 'all' ||
        (activeFilter === 'git' && project.isGitRepo) ||
        project.primaryLanguage.toLowerCase() === activeFilter.toLowerCase();

      return matchesSearch && matchesFilter;
    });
  }, [projects, searchTerm, activeFilter]);

  const uniqueLanguages = useMemo(() => {
    const langs = new Set(projects.map(p => p.primaryLanguage));
    return Array.from(langs).filter(l => l !== 'Unknown').sort();
  }, [projects]);

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`;
    return `${Math.floor(diffDays / 365)} years ago`;
  };

  if (loading) {
    return (
      <div className="app">
        <div className="loading">
          <div className="spinner"></div>
          <p>Scanning your projects...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="app">
        <div className="header">
          <h1>Project Visualizer</h1>
        </div>
        <div className="error">
          <p>{error}</p>
          <button onClick={fetchData} style={{ marginTop: '1rem', padding: '0.5rem 1rem', cursor: 'pointer' }}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="header">
        <h1>Project Visualizer</h1>
        <p>Your development projects at a glance</p>
      </header>

      {stats && (
        <div className="stats-bar">
          <div className="stat-card">
            <div className="value">{stats.totalProjects}</div>
            <div className="label">Total Projects</div>
          </div>
          <div className="stat-card">
            <div className="value">{stats.gitRepos}</div>
            <div className="label">Git Repos</div>
          </div>
          <div className="stat-card">
            <div className="value">{Object.keys(stats.languageStats).length}</div>
            <div className="label">Languages</div>
          </div>
          <div className="stat-card">
            <div className="value">{Object.keys(stats.typeStats).length}</div>
            <div className="label">Project Types</div>
          </div>
        </div>
      )}

      <div className="controls">
        <input
          type="text"
          className="search-box"
          placeholder="Search projects by name, description, or language..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <button
          className={`filter-btn ${activeFilter === 'all' ? 'active' : ''}`}
          onClick={() => setActiveFilter('all')}
        >
          All
        </button>
        <button
          className={`filter-btn ${activeFilter === 'git' ? 'active' : ''}`}
          onClick={() => setActiveFilter('git')}
        >
          Git Repos
        </button>
        {uniqueLanguages.slice(0, 4).map(lang => (
          <button
            key={lang}
            className={`filter-btn ${activeFilter === lang ? 'active' : ''}`}
            onClick={() => setActiveFilter(activeFilter === lang ? 'all' : lang)}
          >
            {lang}
          </button>
        ))}
      </div>

      {filteredProjects.length === 0 ? (
        <div className="empty">
          <p>No projects found matching your criteria.</p>
        </div>
      ) : (
        <div className="projects-grid">
          {filteredProjects.map(project => (
            <ProjectCard
              key={project.id}
              project={project}
              formatDate={formatDate}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default App;
