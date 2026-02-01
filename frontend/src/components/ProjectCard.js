import React from 'react';

function ProjectCard({ project, formatDate }) {
  const getLanguageClass = (lang) => {
    const langMap = {
      'JavaScript': 'javascript',
      'TypeScript': 'typescript',
      'Python': 'python',
      'Go': 'go',
      'Rust': 'rust',
      'Java': 'java',
      'Ruby': 'ruby',
      'PHP': 'php',
      'Swift': 'swift',
      'C': 'c',
      'C++': 'cpp',
      'HTML': 'html',
      'CSS': 'css'
    };
    return langMap[lang] ? `lang-${langMap[lang]}` : '';
  };

  const handleClick = () => {
    // Copy path to clipboard
    navigator.clipboard.writeText(project.path);
  };

  return (
    <div className="project-card" onClick={handleClick} title="Click to copy path">
      <div className="name">
        {project.name}
        {project.isGitRepo && <span className="git-badge">git</span>}
      </div>

      {project.description && (
        <p className="description">{project.description}</p>
      )}

      <div className="meta">
        <span className={`language-tag primary ${getLanguageClass(project.primaryLanguage)}`}>
          {project.primaryLanguage}
        </span>
        {project.projectType && project.projectType !== project.primaryLanguage && (
          <span className="language-tag">{project.projectType}</span>
        )}
        {project.languages
          .filter(l => l !== project.primaryLanguage)
          .slice(0, 2)
          .map(lang => (
            <span key={lang} className="language-tag">{lang}</span>
          ))
        }
      </div>

      <div className="footer">
        <span className="path">{project.path.replace(/^\/Users\/[^/]+/, '~')}</span>
        <span>{formatDate(project.lastModified)}</span>
      </div>
    </div>
  );
}

export default ProjectCard;
