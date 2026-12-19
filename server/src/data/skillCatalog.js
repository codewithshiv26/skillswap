const skillCatalog = [
  // Web Development
  {
    name: 'React',
    slug: 'react',
    aliases: ['reactjs', 'react-js'],
    category: 'Web Development',
  },
  {
    name: 'Next.js',
    slug: 'next-js',
    aliases: ['nextjs'],
    category: 'Web Development',
  },
  {
    name: 'Node.js',
    slug: 'nodejs',
    aliases: ['node', 'node-js'],
    category: 'Web Development',
  },
  {
    name: 'Express.js',
    slug: 'express',
    aliases: ['expressjs', 'express-js'],
    category: 'Web Development',
  },
  {
    name: 'JavaScript',
    slug: 'javascript',
    aliases: ['js'],
    category: 'Web Development',
  },
  {
    name: 'TypeScript',
    slug: 'typescript',
    aliases: ['ts'],
    category: 'Web Development',
  },
  {
    name: 'HTML & CSS',
    slug: 'html-and-css',
    aliases: ['html', 'css', 'html-css', 'html5', 'css3'],
    category: 'Web Development',
  },
  {
    name: 'Tailwind CSS',
    slug: 'tailwind-css',
    aliases: ['tailwind', 'tailwindcss'],
    category: 'Web Development',
  },
  {
    name: 'REST APIs',
    slug: 'rest-apis',
    aliases: ['rest-api', 'rest'],
    category: 'Web Development',
  },
  {
    name: 'MERN Stack',
    slug: 'mern-stack',
    aliases: ['mern'],
    category: 'Web Development',
  },
  {
    name: 'MongoDB',
    slug: 'mongodb',
    aliases: ['mongo', 'mongo-db'],
    category: 'Web Development',
  },
  {
    name: 'SQL',
    slug: 'sql',
    aliases: ['mysql', 'postgresql', 'postgres'],
    category: 'Web Development',
  },

  // Programming and Computer Science
  {
    name: 'C++',
    slug: 'cpp',
    aliases: ['c++', 'cplusplus'],
    category: 'Programming',
  },
  {
    name: 'C',
    slug: 'c',
    aliases: ['c-language'],
    category: 'Programming',
  },
  {
    name: 'C#',
    slug: 'csharp',
    aliases: ['c#'],
    category: 'Programming',
  },
  {
    name: 'Python',
    slug: 'python',
    aliases: ['py'],
    category: 'Programming',
  },
  {
    name: 'Java',
    slug: 'java',
    aliases: [],
    category: 'Programming',
  },
  {
    name: 'Data Structures',
    slug: 'data-structures',
    aliases: ['ds'],
    category: 'Computer Science',
  },
  {
    name: 'Algorithms',
    slug: 'algorithms',
    aliases: ['algo'],
    category: 'Computer Science',
  },
  {
    name: 'Data Structures & Algorithms',
    slug: 'data-structures-and-algorithms',
    aliases: ['dsa'],
    category: 'Computer Science',
  },
  {
    name: 'Object-Oriented Programming',
    slug: 'object-oriented-programming',
    aliases: ['oop'],
    category: 'Computer Science',
  },
  {
    name: 'Operating Systems',
    slug: 'operating-systems',
    aliases: ['os'],
    category: 'Computer Science',
  },
  {
    name: 'DBMS',
    slug: 'dbms',
    aliases: ['database-management-systems', 'database-management-system'],
    category: 'Computer Science',
  },
  {
    name: 'Computer Networks',
    slug: 'computer-networks',
    aliases: ['networking', 'computer-network', 'cn'],
    category: 'Computer Science',
  },
  {
    name: 'System Design',
    slug: 'system-design',
    aliases: ['hld', 'lld', 'high-level-design', 'low-level-design'],
    category: 'Computer Science',
  },

  // Data and AI
  {
    name: 'Machine Learning',
    slug: 'machine-learning',
    aliases: ['ml'],
    category: 'Data & AI',
  },
  {
    name: 'Deep Learning',
    slug: 'deep-learning',
    aliases: ['dl'],
    category: 'Data & AI',
  },
  {
    name: 'Data Science',
    slug: 'data-science',
    aliases: [],
    category: 'Data & AI',
  },
  {
    name: 'Pandas',
    slug: 'pandas',
    aliases: [],
    category: 'Data & AI',
  },
  {
    name: 'NumPy',
    slug: 'numpy',
    aliases: [],
    category: 'Data & AI',
  },
  {
    name: 'Data Visualization',
    slug: 'data-visualization',
    aliases: ['dataviz', 'data-viz'],
    category: 'Data & AI',
  },
  {
    name: 'Power BI',
    slug: 'power-bi',
    aliases: ['powerbi'],
    category: 'Data & AI',
  },
  {
    name: 'Excel',
    slug: 'excel',
    aliases: ['ms-excel', 'microsoft-excel', 'spreadsheets'],
    category: 'Data & AI',
  },

  // Design
  {
    name: 'Figma',
    slug: 'figma',
    aliases: [],
    category: 'Design',
  },
  {
    name: 'UI/UX Design',
    slug: 'ui-ux-design',
    aliases: ['ui-ux', 'ux-design', 'ui-design'],
    category: 'Design',
  },
  {
    name: 'Canva',
    slug: 'canva',
    aliases: [],
    category: 'Design',
  },
  {
    name: 'Graphic Design',
    slug: 'graphic-design',
    aliases: [],
    category: 'Design',
  },
  {
    name: 'Wireframing',
    slug: 'wireframing',
    aliases: ['wireframe'],
    category: 'Design',
  },

  // DevOps and Cloud
  {
    name: 'Git & GitHub',
    slug: 'git-and-github',
    aliases: ['git', 'github', 'git-github'],
    category: 'DevOps & Cloud',
  },
  {
    name: 'Docker',
    slug: 'docker',
    aliases: [],
    category: 'DevOps & Cloud',
  },
  {
    name: 'Linux',
    slug: 'linux',
    aliases: ['shell', 'bash', 'unix'],
    category: 'DevOps & Cloud',
  },
  {
    name: 'AWS',
    slug: 'aws',
    aliases: ['amazon-web-services'],
    category: 'DevOps & Cloud',
  },
  {
    name: 'CI/CD',
    slug: 'ci-cd',
    aliases: ['cicd', 'continuous-integration'],
    category: 'DevOps & Cloud',
  },
  {
    name: 'Cloud Computing',
    slug: 'cloud-computing',
    aliases: ['cloud'],
    category: 'DevOps & Cloud',
  },

  // Communication, career, and other campus skills
  {
    name: 'Public Speaking',
    slug: 'public-speaking',
    aliases: ['speaking', 'presentation-skills'],
    category: 'Communication',
  },
  {
    name: 'Technical Writing',
    slug: 'technical-writing',
    aliases: ['tech-writing', 'documentation'],
    category: 'Communication',
  },
  {
    name: 'Communication Skills',
    slug: 'communication-skills',
    aliases: ['communication'],
    category: 'Communication',
  },
  {
    name: 'Leadership & Teamwork',
    slug: 'leadership-and-teamwork',
    aliases: ['leadership', 'teamwork'],
    category: 'Communication',
  },
  {
    name: 'Resume Building',
    slug: 'resume-building',
    aliases: ['resume', 'cv', 'resume-writing'],
    category: 'Career',
  },
  {
    name: 'Aptitude & Reasoning',
    slug: 'aptitude-and-reasoning',
    aliases: ['aptitude', 'reasoning'],
    category: 'Career',
  },
  {
    name: 'Competitive Programming',
    slug: 'competitive-programming',
    aliases: ['cp', 'competitive-coding'],
    category: 'Career',
  },
  {
    name: 'Problem Solving',
    slug: 'problem-solving',
    aliases: [],
    category: 'Career',
  },
  {
    name: 'Time Management',
    slug: 'time-management',
    aliases: [],
    category: 'Career',
  },

  // Mobile, security, and emerging tech
  {
    name: 'Android Development',
    slug: 'android-development',
    aliases: ['android'],
    category: 'Mobile & Emerging Tech',
  },
  {
    name: 'Flutter',
    slug: 'flutter',
    aliases: [],
    category: 'Mobile & Emerging Tech',
  },
  {
    name: 'Cybersecurity',
    slug: 'cybersecurity',
    aliases: ['cyber-security', 'security'],
    category: 'Mobile & Emerging Tech',
  },
  {
    name: 'Blockchain',
    slug: 'blockchain',
    aliases: ['web3'],
    category: 'Mobile & Emerging Tech',
  },
  {
    name: 'Internet of Things',
    slug: 'internet-of-things',
    aliases: ['iot'],
    category: 'Mobile & Emerging Tech',
  },
  {
    name: 'Testing & Debugging',
    slug: 'testing-and-debugging',
    aliases: ['testing', 'debugging', 'unit-testing'],
    category: 'Mobile & Emerging Tech',
  },
];

module.exports = skillCatalog;
