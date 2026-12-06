/**
 * Role-Specific Skill Definitions for CareerLaunch
 *
 * Grounded in the approved Architecture Blueprint.
 * Simplified specification: Clean, top-level skill names only (no sub-topics, no descriptions).
 * Each skill has a single checkbox for the student to select or deselect.
 */

export const ALL_ROLES_TAXONOMY = {
  'frontend-developer': {
    roleId: 'frontend-developer',
    roleTitle: 'Frontend Developer',
    subtitle: 'UI Engineering & Web Architecture',
    skills: [
      { id: 'html', name: 'HTML' },
      { id: 'css', name: 'CSS' },
      { id: 'javascript', name: 'JavaScript' },
      { id: 'typescript', name: 'TypeScript' },
      { id: 'react', name: 'React' },
      { id: 'nextjs', name: 'Next.js' },
      { id: 'state-management', name: 'State Management' },
      { id: 'api-integration', name: 'API Integration' },
      { id: 'browser-fundamentals', name: 'Browser Fundamentals' },
      { id: 'web-performance', name: 'Web Performance' },
      { id: 'testing', name: 'Testing' },
      { id: 'git-github', name: 'Git & GitHub' },
    ],
  },
  'backend-developer': {
    roleId: 'backend-developer',
    roleTitle: 'Backend Developer',
    subtitle: 'Distributed Systems & Services',
    skills: [
      { id: 'nodejs', name: 'Node.js' },
      { id: 'express', name: 'Express' },
      { id: 'python', name: 'Python' },
      { id: 'rest-apis', name: 'REST APIs' },
      { id: 'sql-databases', name: 'PostgreSQL / SQL' },
      { id: 'nosql-databases', name: 'MongoDB / NoSQL' },
      { id: 'caching-redis', name: 'Redis & Caching' },
      { id: 'database-indexing', name: 'Database Indexing & Transactions' },
      { id: 'auth-security', name: 'Authentication & JWT' },
      { id: 'system-design', name: 'System Design & Architecture' },
      { id: 'microservices', name: 'Microservices & Message Queues' },
      { id: 'docker', name: 'Docker & Containerization' },
    ],
  },
  'full-stack-developer': {
    roleId: 'full-stack-developer',
    roleTitle: 'Full Stack Developer',
    subtitle: 'End-to-End Application Architecture',
    skills: [
      { id: 'react', name: 'React & Frontend Architecture' },
      { id: 'nodejs-express', name: 'Node.js & Express' },
      { id: 'api-design', name: 'REST & GraphQL APIs' },
      { id: 'sql-nosql', name: 'SQL & NoSQL Databases' },
      { id: 'auth-pipeline', name: 'Authentication & Authorization' },
      { id: 'state-management', name: 'Client State Management' },
      { id: 'typescript', name: 'TypeScript' },
      { id: 'cicd-deployment', name: 'CI/CD & Cloud Deployment' },
      { id: 'system-architecture', name: 'Full-Stack System Architecture' },
      { id: 'git-version-control', name: 'Git & Version Control' },
    ],
  },
  'software-engineer': {
    roleId: 'software-engineer',
    roleTitle: 'Software Engineer',
    subtitle: 'Algorithms & Core Computer Science',
    skills: [
      { id: 'data-structures', name: 'Data Structures & Arrays' },
      { id: 'algorithms-bigo', name: 'Algorithms & Big-O Complexity' },
      { id: 'trees-graphs', name: 'Trees & Graph Algorithms' },
      { id: 'dynamic-programming', name: 'Dynamic Programming' },
      { id: 'ood-patterns', name: 'Object-Oriented Design & Patterns' },
      { id: 'system-design', name: 'System Design Fundamentals' },
      { id: 'recursion-backtracking', name: 'Recursion & Backtracking' },
      { id: 'concurrency', name: 'Concurrency & Multithreading' },
      { id: 'database-fundamentals', name: 'Database Fundamentals' },
      { id: 'clean-code-testing', name: 'Clean Code & Unit Testing' },
    ],
  },
  'data-analyst': {
    roleId: 'data-analyst',
    roleTitle: 'Data Analyst',
    subtitle: 'Business Intelligence & Quantitative Insights',
    skills: [
      { id: 'advanced-sql', name: 'Advanced SQL & Joins' },
      { id: 'window-functions', name: 'Window Functions & Aggregations' },
      { id: 'python-pandas', name: 'Python for Data (Pandas, NumPy)' },
      { id: 'eda', name: 'Exploratory Data Analysis (EDA)' },
      { id: 'data-visualization', name: 'Data Visualization & Dashboards' },
      { id: 'statistics-inference', name: 'Statistical Foundations' },
      { id: 'cohort-funnel', name: 'Cohort & Funnel Analysis' },
      { id: 'metrics-definition', name: 'Metrics Definition & KPI Modeling' },
      { id: 'excel-modeling', name: 'Spreadsheet Modeling & Pivot Tables' },
    ],
  },
  'data-scientist': {
    roleId: 'data-scientist',
    roleTitle: 'Data Scientist',
    subtitle: 'Machine Learning & Statistical Inference',
    skills: [
      { id: 'python-ml', name: 'Python (Scikit-Learn, NumPy)' },
      { id: 'probability-stats', name: 'Probability & Mathematical Statistics' },
      { id: 'supervised-learning', name: 'Supervised Learning (Regression & Classification)' },
      { id: 'unsupervised-learning', name: 'Unsupervised Learning & Clustering' },
      { id: 'deep-learning', name: 'Deep Learning & Neural Networks' },
      { id: 'feature-engineering', name: 'Feature Engineering & Data Cleansing' },
      { id: 'model-evaluation', name: 'Model Evaluation & Hyperparameter Tuning' },
      { id: 'nlp-basics', name: 'NLP & Text Processing' },
      { id: 'sql-pipelines', name: 'SQL & Data Pipeline Extraction' },
    ],
  },
  'devops-engineer': {
    roleId: 'devops-engineer',
    roleTitle: 'DevOps Engineer',
    subtitle: 'Cloud Platforms & CI/CD Pipelines',
    skills: [
      { id: 'linux-shell', name: 'Linux Internals & Bash Scripting' },
      { id: 'docker', name: 'Docker & Containerization' },
      { id: 'kubernetes', name: 'Kubernetes & Cluster Orchestration' },
      { id: 'cicd-pipelines', name: 'CI/CD Automation (GitHub Actions)' },
      { id: 'cloud-platforms', name: 'Cloud Infrastructure (AWS/GCP)' },
      { id: 'iac-terraform', name: 'Infrastructure as Code (Terraform)' },
      { id: 'monitoring-logging', name: 'Observability & Metrics (Prometheus, Grafana)' },
      { id: 'networking-security', name: 'Networking, DNS, SSL & Firewalls' },
      { id: 'gitops', name: 'GitOps & Zero-Downtime Deployments' },
    ],
  },
  'mobile-app-developer': {
    roleId: 'mobile-app-developer',
    roleTitle: 'Mobile App Developer',
    subtitle: 'Native & Cross-Platform UX',
    skills: [
      { id: 'react-native', name: 'React Native' },
      { id: 'flutter', name: 'Flutter & Dart' },
      { id: 'ios-swift', name: 'iOS & Swift Fundamentals' },
      { id: 'android-kotlin', name: 'Android & Kotlin Fundamentals' },
      { id: 'mobile-state', name: 'Mobile State Management' },
      { id: 'offline-storage', name: 'Offline Storage & SQLite' },
      { id: 'mobile-networking', name: 'REST & GraphQL Mobile Integration' },
      { id: 'push-notifications', name: 'Push Notifications & Background Services' },
      { id: 'mobile-performance', name: 'Mobile Performance & Memory Optimization' },
      { id: 'app-deployment', name: 'App Store & Google Play Deployment' },
    ],
  },
}

// Fullstack alias support
ALL_ROLES_TAXONOMY['fullstack-developer'] = ALL_ROLES_TAXONOMY['full-stack-developer']

export const FRONTEND_DEVELOPER_ROLE = ALL_ROLES_TAXONOMY['frontend-developer']

/**
 * Returns role skills definition by roleId.
 */
export function getSkillsByRoleId(roleId) {
  return ALL_ROLES_TAXONOMY[roleId] || null
}

/**
 * Finds a skill by its ID for a specific role.
 */
export function findSkillById(roleId, skillId) {
  const role = getSkillsByRoleId(roleId)
  if (!role) return null
  return role.skills.find((s) => s.id === skillId || s.name.toLowerCase() === String(skillId).toLowerCase()) || null
}

/**
 * Validates an array of skill IDs or names.
 */
export function validateSkillIds(roleId, skillIds) {
  const role = getSkillsByRoleId(roleId)
  if (!role || !Array.isArray(skillIds)) {
    return { valid: false, validSkills: [], invalidIds: [] }
  }

  const validSkills = []
  const invalidIds = []

  for (const id of skillIds) {
    const found = findSkillById(roleId, id)
    if (found) {
      validSkills.push(found)
    } else {
      invalidIds.push(id)
    }
  }

  return {
    valid: invalidIds.length === 0,
    validSkills,
    invalidIds,
  }
}
