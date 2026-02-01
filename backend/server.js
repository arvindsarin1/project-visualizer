const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3001;

// Default projects directory - can be changed via query param
const DEFAULT_PROJECTS_DIR = '/Users/arvindsarin/Cursor/Claude';

app.use(cors());
app.use(express.json());

// Language detection based on file extensions
const languagePatterns = {
  'JavaScript': ['.js', '.jsx', '.mjs'],
  'TypeScript': ['.ts', '.tsx'],
  'Python': ['.py'],
  'Java': ['.java'],
  'Go': ['.go'],
  'Rust': ['.rs'],
  'C++': ['.cpp', '.cc', '.cxx', '.hpp'],
  'C': ['.c', '.h'],
  'Ruby': ['.rb'],
  'PHP': ['.php'],
  'Swift': ['.swift'],
  'Kotlin': ['.kt'],
  'C#': ['.cs'],
  'HTML': ['.html', '.htm'],
  'CSS': ['.css', '.scss', '.sass'],
  'Shell': ['.sh', '.bash'],
  'Markdown': ['.md']
};

// Project type detection based on config files
const projectTypePatterns = {
  'package.json': 'Node.js',
  'requirements.txt': 'Python',
  'Pipfile': 'Python',
  'pyproject.toml': 'Python',
  'Cargo.toml': 'Rust',
  'go.mod': 'Go',
  'pom.xml': 'Java/Maven',
  'build.gradle': 'Java/Gradle',
  'Gemfile': 'Ruby',
  'composer.json': 'PHP',
  'Package.swift': 'Swift',
  'Makefile': 'Make',
  'CMakeLists.txt': 'CMake'
};

function detectLanguages(dirPath, depth = 2) {
  const languages = {};

  function scan(currentPath, currentDepth) {
    if (currentDepth > depth) return;

    try {
      const items = fs.readdirSync(currentPath);

      for (const item of items) {
        if (item.startsWith('.') || item === 'node_modules' || item === 'venv' || item === '__pycache__') {
          continue;
        }

        const fullPath = path.join(currentPath, item);
        const stat = fs.statSync(fullPath);

        if (stat.isDirectory()) {
          scan(fullPath, currentDepth + 1);
        } else {
          const ext = path.extname(item).toLowerCase();
          for (const [lang, exts] of Object.entries(languagePatterns)) {
            if (exts.includes(ext)) {
              languages[lang] = (languages[lang] || 0) + 1;
            }
          }
        }
      }
    } catch (err) {
      // Skip directories we can't read
    }
  }

  scan(dirPath, 0);
  return languages;
}

function detectProjectType(dirPath) {
  try {
    const items = fs.readdirSync(dirPath);
    for (const [file, type] of Object.entries(projectTypePatterns)) {
      if (items.includes(file)) {
        return type;
      }
    }
  } catch (err) {
    // Skip
  }
  return null;
}

function getProjectDescription(dirPath) {
  // Try to read description from package.json or README
  try {
    const packageJsonPath = path.join(dirPath, 'package.json');
    if (fs.existsSync(packageJsonPath)) {
      const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
      if (pkg.description) return pkg.description;
    }
  } catch (err) {
    // Skip
  }

  try {
    const readmePath = path.join(dirPath, 'README.md');
    if (fs.existsSync(readmePath)) {
      const content = fs.readFileSync(readmePath, 'utf8');
      const lines = content.split('\n').filter(l => l.trim() && !l.startsWith('#'));
      if (lines.length > 0) {
        return lines[0].substring(0, 150) + (lines[0].length > 150 ? '...' : '');
      }
    }
  } catch (err) {
    // Skip
  }

  return null;
}

function scanProjects(baseDir) {
  const projects = [];

  try {
    const items = fs.readdirSync(baseDir);

    for (const item of items) {
      if (item.startsWith('.')) continue;

      const fullPath = path.join(baseDir, item);

      try {
        const stat = fs.statSync(fullPath);

        if (stat.isDirectory()) {
          const languages = detectLanguages(fullPath);
          const projectType = detectProjectType(fullPath);
          const description = getProjectDescription(fullPath);

          // Get primary language (most files)
          const primaryLanguage = Object.entries(languages)
            .sort((a, b) => b[1] - a[1])[0]?.[0] || 'Unknown';

          // Check if it's a git repo
          const isGitRepo = fs.existsSync(path.join(fullPath, '.git'));

          projects.push({
            id: Buffer.from(fullPath).toString('base64'),
            name: item,
            path: fullPath,
            primaryLanguage,
            languages: Object.keys(languages),
            projectType: projectType || primaryLanguage,
            description,
            isGitRepo,
            lastModified: stat.mtime.toISOString(),
            created: stat.birthtime.toISOString()
          });
        }
      } catch (err) {
        // Skip items we can't stat
      }
    }
  } catch (err) {
    console.error('Error scanning directory:', err);
  }

  // Sort by last modified (most recent first)
  return projects.sort((a, b) => new Date(b.lastModified) - new Date(a.lastModified));
}

// API Routes
app.get('/api/projects', (req, res) => {
  const baseDir = req.query.path || DEFAULT_PROJECTS_DIR;

  if (!fs.existsSync(baseDir)) {
    return res.status(400).json({ error: 'Directory not found' });
  }

  const projects = scanProjects(baseDir);
  res.json({
    baseDir,
    count: projects.length,
    projects
  });
});

app.get('/api/projects/:id', (req, res) => {
  const projectPath = Buffer.from(req.params.id, 'base64').toString('utf8');

  if (!fs.existsSync(projectPath)) {
    return res.status(404).json({ error: 'Project not found' });
  }

  const stat = fs.statSync(projectPath);
  const languages = detectLanguages(projectPath, 3);
  const projectType = detectProjectType(projectPath);
  const description = getProjectDescription(projectPath);

  res.json({
    name: path.basename(projectPath),
    path: projectPath,
    languages,
    projectType,
    description,
    isGitRepo: fs.existsSync(path.join(projectPath, '.git')),
    lastModified: stat.mtime.toISOString(),
    created: stat.birthtime.toISOString()
  });
});

app.get('/api/stats', (req, res) => {
  const baseDir = req.query.path || DEFAULT_PROJECTS_DIR;
  const projects = scanProjects(baseDir);

  const languageStats = {};
  const typeStats = {};

  for (const project of projects) {
    for (const lang of project.languages) {
      languageStats[lang] = (languageStats[lang] || 0) + 1;
    }
    if (project.projectType) {
      typeStats[project.projectType] = (typeStats[project.projectType] || 0) + 1;
    }
  }

  res.json({
    totalProjects: projects.length,
    gitRepos: projects.filter(p => p.isGitRepo).length,
    languageStats,
    typeStats
  });
});

app.listen(PORT, () => {
  console.log(`Project Visualizer API running on http://localhost:${PORT}`);
  console.log(`Scanning projects in: ${DEFAULT_PROJECTS_DIR}`);
});
