import type {
  AdditionalCourse,
  AdditionalCourseGroups,
  Course,
  KeywordSkillRule,
  Learner,
  LearnerSkill,
  Proficiency,
  RecommendationResponse,
  Role,
  RoleRequiredSkill,
  RoleResolveResult,
  Skill,
  SkillGap,
  SkillRecommendationGroup,
} from '../types';

export const PROFICIENCY_RANK: Record<Proficiency, number> = {
  Beginner: 1,
  Intermediate: 2,
  Advanced: 3,
};

export const ROLE_CATEGORIES: string[] = [
  'Data & Analytics',
  'Software Engineering',
  'AI/ML',
  'Cloud & Infrastructure',
  'Cybersecurity',
  'Product & Design',
  'Business',
  'Marketing & Sales',
  'HR & People',
  'Support & IT',
  'Engineering/Physical',
  'Education & Research',
];

export const MOCK_SKILLS: Skill[] = [
  { skill_id: 1, skill_name: 'Python', category: 'Programming' },
  { skill_id: 2, skill_name: 'SQL', category: 'Data' },
  { skill_id: 3, skill_name: 'Statistics', category: 'Analytics' },
  { skill_id: 4, skill_name: 'Power BI', category: 'Visualization' },
  { skill_id: 5, skill_name: 'HTML', category: 'Web' },
  { skill_id: 6, skill_name: 'CSS', category: 'Web' },
  { skill_id: 7, skill_name: 'JavaScript', category: 'Web' },
  { skill_id: 8, skill_name: 'React', category: 'Web' },
  { skill_id: 9, skill_name: 'Machine Learning', category: 'AI/ML' },
  { skill_id: 10, skill_name: 'TypeScript', category: 'Web' },
  { skill_id: 11, skill_name: 'Node.js', category: 'Programming' },
  { skill_id: 12, skill_name: 'Java', category: 'Programming' },
  { skill_id: 13, skill_name: 'C++', category: 'Programming' },
  { skill_id: 14, skill_name: 'Go', category: 'Programming' },
  { skill_id: 15, skill_name: 'REST APIs', category: 'Programming' },
  { skill_id: 16, skill_name: 'Git', category: 'Programming' },
  { skill_id: 17, skill_name: 'PostgreSQL', category: 'Data' },
  { skill_id: 18, skill_name: 'MongoDB', category: 'Data' },
  { skill_id: 19, skill_name: 'ETL Pipelines', category: 'Data' },
  { skill_id: 20, skill_name: 'Apache Spark', category: 'Data' },
  { skill_id: 21, skill_name: 'Data Modeling', category: 'Data' },
  { skill_id: 22, skill_name: 'Excel', category: 'Analytics' },
  { skill_id: 23, skill_name: 'Tableau', category: 'Visualization' },
  { skill_id: 24, skill_name: 'A/B Testing', category: 'Analytics' },
  { skill_id: 25, skill_name: 'R Programming', category: 'Analytics' },
  { skill_id: 26, skill_name: 'Data Visualization', category: 'Visualization' },
  { skill_id: 27, skill_name: 'Deep Learning', category: 'AI/ML' },
  { skill_id: 28, skill_name: 'NLP', category: 'AI/ML' },
  { skill_id: 29, skill_name: 'Computer Vision', category: 'AI/ML' },
  { skill_id: 30, skill_name: 'PyTorch', category: 'AI/ML' },
  { skill_id: 31, skill_name: 'TensorFlow', category: 'AI/ML' },
  { skill_id: 32, skill_name: 'MLOps', category: 'AI/ML' },
  { skill_id: 33, skill_name: 'Prompt Engineering', category: 'AI/ML' },
  { skill_id: 34, skill_name: 'AWS', category: 'Cloud' },
  { skill_id: 35, skill_name: 'Azure', category: 'Cloud' },
  { skill_id: 36, skill_name: 'GCP', category: 'Cloud' },
  { skill_id: 37, skill_name: 'Docker', category: 'Cloud' },
  { skill_id: 38, skill_name: 'Kubernetes', category: 'Cloud' },
  { skill_id: 39, skill_name: 'Terraform', category: 'Cloud' },
  { skill_id: 40, skill_name: 'Linux', category: 'Cloud' },
  { skill_id: 41, skill_name: 'CI/CD', category: 'Cloud' },
  { skill_id: 42, skill_name: 'Networking', category: 'Cloud' },
  { skill_id: 43, skill_name: 'Network Security', category: 'Security' },
  { skill_id: 44, skill_name: 'IAM', category: 'Security' },
  { skill_id: 45, skill_name: 'Penetration Testing', category: 'Security' },
  { skill_id: 46, skill_name: 'SIEM', category: 'Security' },
  { skill_id: 47, skill_name: 'Incident Response', category: 'Security' },
  { skill_id: 48, skill_name: 'Security Auditing', category: 'Security' },
  { skill_id: 49, skill_name: 'Threat Modeling', category: 'Security' },
  { skill_id: 50, skill_name: 'Cryptography', category: 'Security' },
  { skill_id: 51, skill_name: 'Figma', category: 'Design' },
  { skill_id: 52, skill_name: 'UI Design', category: 'Design' },
  { skill_id: 53, skill_name: 'UX Research', category: 'Design' },
  { skill_id: 54, skill_name: 'Wireframing', category: 'Design' },
  { skill_id: 55, skill_name: 'Design Systems', category: 'Design' },
  { skill_id: 56, skill_name: 'Product Strategy', category: 'Product' },
  { skill_id: 57, skill_name: 'Roadmapping', category: 'Product' },
  { skill_id: 58, skill_name: 'Agile & Scrum', category: 'Business' },
  { skill_id: 59, skill_name: 'Project Management', category: 'Business' },
  { skill_id: 60, skill_name: 'Stakeholder Management', category: 'Business' },
  { skill_id: 61, skill_name: 'Business Analysis', category: 'Business' },
  { skill_id: 62, skill_name: 'Financial Modeling', category: 'Finance' },
  { skill_id: 63, skill_name: 'Accounting', category: 'Finance' },
  { skill_id: 64, skill_name: 'Budgeting & Forecasting', category: 'Finance' },
  { skill_id: 65, skill_name: 'Risk Management', category: 'Finance' },
  { skill_id: 66, skill_name: 'Supply Chain Analytics', category: 'Business' },
  { skill_id: 67, skill_name: 'SEO', category: 'Marketing' },
  { skill_id: 68, skill_name: 'Content Strategy', category: 'Marketing' },
  { skill_id: 69, skill_name: 'Google Analytics', category: 'Marketing' },
  { skill_id: 70, skill_name: 'Paid Advertising', category: 'Marketing' },
  { skill_id: 71, skill_name: 'CRM', category: 'Sales' },
  { skill_id: 72, skill_name: 'Negotiation', category: 'Sales' },
  { skill_id: 73, skill_name: 'Lead Generation', category: 'Sales' },
  { skill_id: 74, skill_name: 'Account Management', category: 'Sales' },
  { skill_id: 75, skill_name: 'Talent Acquisition', category: 'HR' },
  { skill_id: 76, skill_name: 'HR Operations', category: 'HR' },
  { skill_id: 77, skill_name: 'Compensation & Benefits', category: 'HR' },
  { skill_id: 78, skill_name: 'Learning & Development', category: 'HR' },
  { skill_id: 79, skill_name: 'Employee Relations', category: 'HR' },
  { skill_id: 80, skill_name: 'ITIL', category: 'Support' },
  { skill_id: 81, skill_name: 'Troubleshooting', category: 'Support' },
  { skill_id: 82, skill_name: 'Customer Support', category: 'Support' },
  { skill_id: 83, skill_name: 'Active Directory', category: 'Support' },
  { skill_id: 84, skill_name: 'Ticketing Systems', category: 'Support' },
  { skill_id: 85, skill_name: 'Automated Testing', category: 'Programming' },
  { skill_id: 86, skill_name: 'Mobile Development', category: 'Web' },
  { skill_id: 87, skill_name: 'Swift', category: 'Programming' },
  { skill_id: 88, skill_name: 'Kotlin', category: 'Programming' },
  { skill_id: 89, skill_name: 'Embedded C', category: 'Engineering' },
  { skill_id: 90, skill_name: 'CAD', category: 'Engineering' },
  { skill_id: 91, skill_name: 'AutoCAD', category: 'Engineering' },
  { skill_id: 92, skill_name: 'Circuit Design', category: 'Engineering' },
  { skill_id: 93, skill_name: 'ROS', category: 'Engineering' },
  { skill_id: 94, skill_name: 'Control Systems', category: 'Engineering' },
  { skill_id: 95, skill_name: 'Thermodynamics', category: 'Engineering' },
  { skill_id: 96, skill_name: 'Structural Analysis', category: 'Engineering' },
  { skill_id: 97, skill_name: 'Curriculum Design', category: 'Education' },
  { skill_id: 98, skill_name: 'Instructional Design', category: 'Education' },
  { skill_id: 99, skill_name: 'Academic Research', category: 'Research' },
  { skill_id: 100, skill_name: 'Technical Writing', category: 'Research' },
  { skill_id: 101, skill_name: 'Clinical Data Management', category: 'Healthcare' },
  { skill_id: 102, skill_name: 'Communication', category: 'Business' },
  { skill_id: 103, skill_name: 'Data Storytelling', category: 'Visualization' },
  { skill_id: 104, skill_name: 'Design Thinking', category: 'Design' },
  { skill_id: 105, skill_name: 'Cloud Security Posture', category: 'Security' },
];

const SKILL_BY_NAME = new Map<string, Skill>(
  MOCK_SKILLS.map((s) => [s.skill_name.toLowerCase(), s])
);

function req(name: string, proficiency: Proficiency): RoleRequiredSkill {
  const skill = SKILL_BY_NAME.get(name.toLowerCase());
  if (!skill) {
    throw new Error(`Unknown skill in mock catalog: ${name}`);
  }
  return {
    skill_id: skill.skill_id,
    skill_name: skill.skill_name,
    required_proficiency: proficiency,
  };
}

export const INITIAL_ROLES: Role[] = [
  // 1. Data & Analytics (5)
  {
    role_id: 1,
    role_name: 'Data Analyst',
    category: 'Data & Analytics',
    aliases: ['da', 'junior data analyst', 'reporting analyst'],
    required_skills: [
      req('Python', 'Intermediate'),
      req('SQL', 'Intermediate'),
      req('Statistics', 'Intermediate'),
      req('Power BI', 'Beginner'),
    ],
  },
  {
    role_id: 2,
    role_name: 'Web Developer',
    category: 'Software Engineering',
    aliases: ['web dev', 'ui developer'],
    required_skills: [
      req('HTML', 'Intermediate'),
      req('CSS', 'Intermediate'),
      req('JavaScript', 'Intermediate'),
      req('React', 'Beginner'),
    ],
  },
  {
    role_id: 3,
    role_name: 'ML Engineer',
    category: 'AI/ML',
    aliases: ['mle', 'machine learning engineer'],
    required_skills: [
      req('Python', 'Advanced'),
      req('Statistics', 'Intermediate'),
      req('Machine Learning', 'Intermediate'),
      req('SQL', 'Intermediate'),
    ],
  },
  {
    role_id: 4,
    role_name: 'BI Developer',
    category: 'Data & Analytics',
    aliases: ['bi dev', 'business intelligence developer', 'power bi developer'],
    required_skills: [
      req('SQL', 'Advanced'),
      req('Power BI', 'Advanced'),
      req('Data Modeling', 'Intermediate'),
      req('ETL Pipelines', 'Intermediate'),
    ],
  },
  {
    role_id: 5,
    role_name: 'Data Engineer',
    category: 'Data & Analytics',
    aliases: ['de', 'etl engineer'],
    required_skills: [
      req('Python', 'Intermediate'),
      req('SQL', 'Advanced'),
      req('ETL Pipelines', 'Advanced'),
      req('Apache Spark', 'Intermediate'),
      req('AWS', 'Intermediate'),
    ],
  },
  {
    role_id: 6,
    role_name: 'Analytics Engineer',
    category: 'Data & Analytics',
    aliases: ['ae', 'dbt engineer'],
    required_skills: [
      req('SQL', 'Advanced'),
      req('Data Modeling', 'Intermediate'),
      req('Python', 'Intermediate'),
      req('Tableau', 'Intermediate'),
    ],
  },
  {
    role_id: 7,
    role_name: 'Quantitative Analyst',
    category: 'Data & Analytics',
    aliases: ['quant', 'quant analyst'],
    required_skills: [
      req('Statistics', 'Advanced'),
      req('Python', 'Advanced'),
      req('R Programming', 'Intermediate'),
      req('Financial Modeling', 'Intermediate'),
    ],
  },

  // 2. Software Engineering (5 more -> 6 total)
  {
    role_id: 8,
    role_name: 'Frontend Engineer',
    category: 'Software Engineering',
    aliases: ['fe', 'frontend developer', 'front end engineer'],
    required_skills: [
      req('HTML', 'Intermediate'),
      req('CSS', 'Intermediate'),
      req('JavaScript', 'Advanced'),
      req('TypeScript', 'Intermediate'),
      req('React', 'Advanced'),
    ],
  },
  {
    role_id: 9,
    role_name: 'Backend Engineer',
    category: 'Software Engineering',
    aliases: ['be', 'backend developer', 'api engineer'],
    required_skills: [
      req('Node.js', 'Intermediate'),
      req('PostgreSQL', 'Intermediate'),
      req('REST APIs', 'Advanced'),
      req('Docker', 'Beginner'),
      req('Git', 'Intermediate'),
    ],
  },
  {
    role_id: 10,
    role_name: 'Full Stack Engineer',
    category: 'Software Engineering',
    aliases: ['sde', 'full stack developer', 'fullstack engineer'],
    required_skills: [
      req('TypeScript', 'Intermediate'),
      req('React', 'Intermediate'),
      req('Node.js', 'Intermediate'),
      req('PostgreSQL', 'Intermediate'),
      req('REST APIs', 'Intermediate'),
    ],
  },
  {
    role_id: 11,
    role_name: 'Mobile Developer',
    category: 'Software Engineering',
    aliases: ['ios developer', 'android developer', 'app developer'],
    required_skills: [
      req('Mobile Development', 'Intermediate'),
      req('Swift', 'Intermediate'),
      req('Kotlin', 'Intermediate'),
      req('REST APIs', 'Intermediate'),
    ],
  },
  {
    role_id: 12,
    role_name: 'QA Engineer',
    category: 'Software Engineering',
    aliases: ['qa', 'sdet', 'test engineer', 'quality assurance engineer'],
    required_skills: [
      req('Automated Testing', 'Advanced'),
      req('JavaScript', 'Intermediate'),
      req('REST APIs', 'Intermediate'),
      req('CI/CD', 'Beginner'),
    ],
  },

  // 3. AI/ML (4 more -> 5 total)
  {
    role_id: 13,
    role_name: 'Data Scientist',
    category: 'AI/ML',
    aliases: ['ds', 'applied scientist'],
    required_skills: [
      req('Python', 'Advanced'),
      req('Statistics', 'Advanced'),
      req('Machine Learning', 'Advanced'),
      req('SQL', 'Intermediate'),
      req('A/B Testing', 'Intermediate'),
    ],
  },
  {
    role_id: 14,
    role_name: 'NLP Engineer',
    category: 'AI/ML',
    aliases: ['language model engineer', 'llm engineer'],
    required_skills: [
      req('Python', 'Advanced'),
      req('NLP', 'Advanced'),
      req('PyTorch', 'Intermediate'),
      req('Prompt Engineering', 'Intermediate'),
    ],
  },
  {
    role_id: 15,
    role_name: 'Computer Vision Engineer',
    category: 'AI/ML',
    aliases: ['cv engineer', 'vision engineer'],
    required_skills: [
      req('Python', 'Advanced'),
      req('Computer Vision', 'Advanced'),
      req('Deep Learning', 'Intermediate'),
      req('PyTorch', 'Intermediate'),
    ],
  },
  {
    role_id: 16,
    role_name: 'MLOps Engineer',
    category: 'AI/ML',
    aliases: ['mlops', 'ai platform engineer'],
    required_skills: [
      req('MLOps', 'Advanced'),
      req('Docker', 'Intermediate'),
      req('Kubernetes', 'Intermediate'),
      req('Python', 'Intermediate'),
      req('CI/CD', 'Intermediate'),
    ],
  },

  // 4. Cloud & Infrastructure (5)
  {
    role_id: 17,
    role_name: 'Cloud Engineer',
    category: 'Cloud & Infrastructure',
    aliases: ['aws engineer', 'cloud infra engineer'],
    required_skills: [
      req('AWS', 'Intermediate'),
      req('Docker', 'Intermediate'),
      req('Terraform', 'Intermediate'),
      req('Linux', 'Intermediate'),
    ],
  },
  {
    role_id: 18,
    role_name: 'DevOps Engineer',
    category: 'Cloud & Infrastructure',
    aliases: ['devops', 'build engineer'],
    required_skills: [
      req('CI/CD', 'Advanced'),
      req('Docker', 'Intermediate'),
      req('Kubernetes', 'Intermediate'),
      req('Terraform', 'Intermediate'),
      req('Linux', 'Intermediate'),
    ],
  },
  {
    role_id: 19,
    role_name: 'Site Reliability Engineer',
    category: 'Cloud & Infrastructure',
    aliases: ['sre', 'reliability engineer'],
    required_skills: [
      req('Linux', 'Advanced'),
      req('Kubernetes', 'Intermediate'),
      req('Go', 'Intermediate'),
      req('AWS', 'Intermediate'),
      req('Incident Response', 'Intermediate'),
    ],
  },
  {
    role_id: 20,
    role_name: 'Cloud Architect',
    category: 'Cloud & Infrastructure',
    aliases: ['solutions architect', 'enterprise cloud architect'],
    required_skills: [
      req('AWS', 'Advanced'),
      req('Azure', 'Intermediate'),
      req('GCP', 'Intermediate'),
      req('Networking', 'Intermediate'),
      req('IAM', 'Intermediate'),
    ],
  },
  {
    role_id: 21,
    role_name: 'Database Administrator',
    category: 'Cloud & Infrastructure',
    aliases: ['dba', 'postgres dba'],
    required_skills: [
      req('SQL', 'Advanced'),
      req('PostgreSQL', 'Advanced'),
      req('MongoDB', 'Intermediate'),
      req('Linux', 'Intermediate'),
    ],
  },

  // 5. Cybersecurity (5)
  {
    role_id: 22,
    role_name: 'SOC Analyst',
    category: 'Cybersecurity',
    aliases: ['soc', 'security operations analyst'],
    required_skills: [
      req('SIEM', 'Intermediate'),
      req('Incident Response', 'Intermediate'),
      req('Network Security', 'Intermediate'),
      req('Linux', 'Beginner'),
    ],
  },
  {
    role_id: 23,
    role_name: 'Penetration Tester',
    category: 'Cybersecurity',
    aliases: ['pentester', 'ethical hacker', 'red teamer'],
    required_skills: [
      req('Penetration Testing', 'Advanced'),
      req('Network Security', 'Intermediate'),
      req('Linux', 'Intermediate'),
      req('Python', 'Beginner'),
    ],
  },
  {
    role_id: 24,
    role_name: 'Security Engineer',
    category: 'Cybersecurity',
    aliases: ['infosec engineer', 'cyber engineer'],
    required_skills: [
      req('Network Security', 'Intermediate'),
      req('IAM', 'Intermediate'),
      req('Threat Modeling', 'Intermediate'),
      req('Cryptography', 'Beginner'),
    ],
  },
  {
    role_id: 25,
    role_name: 'GRC Analyst',
    category: 'Cybersecurity',
    aliases: ['grc', 'compliance analyst'],
    required_skills: [
      req('Security Auditing', 'Intermediate'),
      req('Risk Management', 'Intermediate'),
      req('IAM', 'Beginner'),
      req('Technical Writing', 'Intermediate'),
    ],
  },
  {
    role_id: 26,
    role_name: 'Application Security Specialist',
    category: 'Cybersecurity',
    aliases: ['appsec', 'appsec specialist'],
    required_skills: [
      req('Threat Modeling', 'Advanced'),
      req('Penetration Testing', 'Intermediate'),
      req('REST APIs', 'Intermediate'),
      req('CI/CD', 'Beginner'),
    ],
  },

  // 6. Product & Design (5)
  {
    role_id: 27,
    role_name: 'Product Manager',
    category: 'Product & Design',
    aliases: ['pm', 'technical product manager'],
    required_skills: [
      req('Product Strategy', 'Intermediate'),
      req('Roadmapping', 'Intermediate'),
      req('Agile & Scrum', 'Intermediate'),
      req('Stakeholder Management', 'Intermediate'),
    ],
  },
  {
    role_id: 28,
    role_name: 'UX Designer',
    category: 'Product & Design',
    aliases: ['ux', 'user experience designer'],
    required_skills: [
      req('UX Research', 'Intermediate'),
      req('Wireframing', 'Intermediate'),
      req('Figma', 'Intermediate'),
      req('Design Thinking', 'Intermediate'),
    ],
  },
  {
    role_id: 29,
    role_name: 'UI Designer',
    category: 'Product & Design',
    aliases: ['visual designer', 'interface designer'],
    required_skills: [
      req('UI Design', 'Advanced'),
      req('Figma', 'Advanced'),
      req('Design Systems', 'Intermediate'),
      req('CSS', 'Beginner'),
    ],
  },
  {
    role_id: 30,
    role_name: 'Product Designer',
    category: 'Product & Design',
    aliases: ['ux/ui designer', 'ui ux designer'],
    required_skills: [
      req('Figma', 'Advanced'),
      req('UX Research', 'Intermediate'),
      req('UI Design', 'Intermediate'),
      req('Design Systems', 'Intermediate'),
    ],
  },
  {
    role_id: 31,
    role_name: 'UX Researcher',
    category: 'Product & Design',
    aliases: ['uxr', 'user researcher'],
    required_skills: [
      req('UX Research', 'Advanced'),
      req('Statistics', 'Intermediate'),
      req('A/B Testing', 'Intermediate'),
      req('Data Storytelling', 'Intermediate'),
    ],
  },

  // 7. Business (5)
  {
    role_id: 32,
    role_name: 'Business Analyst',
    category: 'Business',
    aliases: ['ba', 'functional analyst'],
    required_skills: [
      req('Business Analysis', 'Intermediate'),
      req('SQL', 'Intermediate'),
      req('Excel', 'Intermediate'),
      req('Stakeholder Management', 'Intermediate'),
    ],
  },
  {
    role_id: 33,
    role_name: 'Project Manager',
    category: 'Business',
    aliases: ['pmo', 'scrum master', 'delivery manager'],
    required_skills: [
      req('Project Management', 'Advanced'),
      req('Agile & Scrum', 'Intermediate'),
      req('Stakeholder Management', 'Intermediate'),
      req('Risk Management', 'Intermediate'),
    ],
  },
  {
    role_id: 34,
    role_name: 'Financial Analyst',
    category: 'Business',
    aliases: ['fpa analyst', 'finance analyst'],
    required_skills: [
      req('Financial Modeling', 'Intermediate'),
      req('Excel', 'Advanced'),
      req('Budgeting & Forecasting', 'Intermediate'),
      req('Accounting', 'Intermediate'),
    ],
  },
  {
    role_id: 35,
    role_name: 'Accountant',
    category: 'Business',
    aliases: ['staff accountant', 'cpa'],
    required_skills: [
      req('Accounting', 'Advanced'),
      req('Excel', 'Intermediate'),
      req('Budgeting & Forecasting', 'Intermediate'),
      req('Risk Management', 'Beginner'),
    ],
  },
  {
    role_id: 36,
    role_name: 'Operations Manager',
    category: 'Business',
    aliases: ['ops manager', 'supply chain manager'],
    required_skills: [
      req('Supply Chain Analytics', 'Intermediate'),
      req('Project Management', 'Intermediate'),
      req('Excel', 'Intermediate'),
      req('Budgeting & Forecasting', 'Intermediate'),
    ],
  },

  // 8. Marketing & Sales (5)
  {
    role_id: 37,
    role_name: 'Digital Marketer',
    category: 'Marketing & Sales',
    aliases: ['growth marketer', 'performance marketer'],
    required_skills: [
      req('SEO', 'Intermediate'),
      req('Google Analytics', 'Intermediate'),
      req('Paid Advertising', 'Intermediate'),
      req('Content Strategy', 'Beginner'),
    ],
  },
  {
    role_id: 38,
    role_name: 'Content Strategist',
    category: 'Marketing & Sales',
    aliases: ['content marketer', 'copy strategist'],
    required_skills: [
      req('Content Strategy', 'Advanced'),
      req('SEO', 'Intermediate'),
      req('Google Analytics', 'Beginner'),
      req('Communication', 'Intermediate'),
    ],
  },
  {
    role_id: 39,
    role_name: 'Account Executive',
    category: 'Marketing & Sales',
    aliases: ['sales ae', 'enterprise sales rep'],
    required_skills: [
      req('Negotiation', 'Advanced'),
      req('CRM', 'Intermediate'),
      req('Account Management', 'Intermediate'),
      req('Communication', 'Intermediate'),
    ],
  },
  {
    role_id: 40,
    role_name: 'Sales Development Representative',
    category: 'Marketing & Sales',
    aliases: ['sdr', 'bdr'],
    required_skills: [
      req('Lead Generation', 'Intermediate'),
      req('CRM', 'Intermediate'),
      req('Communication', 'Intermediate'),
      req('Negotiation', 'Beginner'),
    ],
  },
  {
    role_id: 41,
    role_name: 'Marketing Analyst',
    category: 'Marketing & Sales',
    aliases: ['growth analyst', 'campaign analyst'],
    required_skills: [
      req('Google Analytics', 'Advanced'),
      req('SQL', 'Intermediate'),
      req('A/B Testing', 'Intermediate'),
      req('Data Visualization', 'Intermediate'),
    ],
  },

  // 9. HR & People (5)
  {
    role_id: 42,
    role_name: 'HR Generalist',
    category: 'HR & People',
    aliases: ['hr', 'human resources generalist'],
    required_skills: [
      req('HR Operations', 'Intermediate'),
      req('Employee Relations', 'Intermediate'),
      req('Talent Acquisition', 'Beginner'),
      req('Communication', 'Intermediate'),
    ],
  },
  {
    role_id: 43,
    role_name: 'Technical Recruiter',
    category: 'HR & People',
    aliases: ['talent partner', 'recruiter'],
    required_skills: [
      req('Talent Acquisition', 'Advanced'),
      req('Negotiation', 'Intermediate'),
      req('CRM', 'Beginner'),
      req('Stakeholder Management', 'Intermediate'),
    ],
  },
  {
    role_id: 44,
    role_name: 'HR Business Partner',
    category: 'HR & People',
    aliases: ['hrbp', 'people partner'],
    required_skills: [
      req('Employee Relations', 'Advanced'),
      req('HR Operations', 'Intermediate'),
      req('Stakeholder Management', 'Advanced'),
      req('Compensation & Benefits', 'Intermediate'),
    ],
  },
  {
    role_id: 45,
    role_name: 'L&D Specialist',
    category: 'HR & People',
    aliases: ['training specialist', 'learning specialist'],
    required_skills: [
      req('Learning & Development', 'Advanced'),
      req('Instructional Design', 'Intermediate'),
      req('Curriculum Design', 'Intermediate'),
      req('Communication', 'Intermediate'),
    ],
  },
  {
    role_id: 46,
    role_name: 'Compensation Analyst',
    category: 'HR & People',
    aliases: ['total rewards analyst', 'rewards analyst'],
    required_skills: [
      req('Compensation & Benefits', 'Advanced'),
      req('Excel', 'Advanced'),
      req('Statistics', 'Intermediate'),
      req('HR Operations', 'Intermediate'),
    ],
  },

  // 10. Support & IT (5)
  {
    role_id: 47,
    role_name: 'IT Support Specialist',
    category: 'Support & IT',
    aliases: ['helpdesk', 'desktop support', 'service desk analyst'],
    required_skills: [
      req('Troubleshooting', 'Intermediate'),
      req('Active Directory', 'Intermediate'),
      req('Ticketing Systems', 'Intermediate'),
      req('ITIL', 'Beginner'),
    ],
  },
  {
    role_id: 48,
    role_name: 'System Administrator',
    category: 'Support & IT',
    aliases: ['sysadmin', 'systems admin'],
    required_skills: [
      req('Linux', 'Advanced'),
      req('Active Directory', 'Intermediate'),
      req('Networking', 'Intermediate'),
      req('Troubleshooting', 'Intermediate'),
    ],
  },
  {
    role_id: 49,
    role_name: 'Network Engineer',
    category: 'Support & IT',
    aliases: ['neteng', 'network admin'],
    required_skills: [
      req('Networking', 'Advanced'),
      req('Network Security', 'Intermediate'),
      req('Linux', 'Intermediate'),
      req('Troubleshooting', 'Intermediate'),
    ],
  },
  {
    role_id: 50,
    role_name: 'Technical Support Engineer',
    category: 'Support & IT',
    aliases: ['tse', 'support engineer'],
    required_skills: [
      req('Troubleshooting', 'Advanced'),
      req('Customer Support', 'Intermediate'),
      req('REST APIs', 'Intermediate'),
      req('Ticketing Systems', 'Intermediate'),
    ],
  },
  {
    role_id: 51,
    role_name: 'IT Service Manager',
    category: 'Support & IT',
    aliases: ['itsm manager', 'service delivery manager'],
    required_skills: [
      req('ITIL', 'Advanced'),
      req('Incident Response', 'Intermediate'),
      req('Stakeholder Management', 'Intermediate'),
      req('Project Management', 'Intermediate'),
    ],
  },

  // 11. Engineering/Physical (5)
  {
    role_id: 52,
    role_name: 'Embedded Systems Engineer',
    category: 'Engineering/Physical',
    aliases: ['firmware engineer', 'embedded engineer'],
    required_skills: [
      req('Embedded C', 'Advanced'),
      req('C++', 'Intermediate'),
      req('Circuit Design', 'Intermediate'),
      req('Linux', 'Beginner'),
    ],
  },
  {
    role_id: 53,
    role_name: 'Mechanical Engineer',
    category: 'Engineering/Physical',
    aliases: ['mech eng', 'design engineer'],
    required_skills: [
      req('CAD', 'Advanced'),
      req('Thermodynamics', 'Intermediate'),
      req('Structural Analysis', 'Intermediate'),
      req('Project Management', 'Beginner'),
    ],
  },
  {
    role_id: 54,
    role_name: 'Civil Engineer',
    category: 'Engineering/Physical',
    aliases: ['structural engineer', 'site engineer'],
    required_skills: [
      req('AutoCAD', 'Advanced'),
      req('Structural Analysis', 'Advanced'),
      req('Project Management', 'Intermediate'),
      req('Budgeting & Forecasting', 'Beginner'),
    ],
  },
  {
    role_id: 55,
    role_name: 'Electrical Engineer',
    category: 'Engineering/Physical',
    aliases: ['ee', 'electronics engineer'],
    required_skills: [
      req('Circuit Design', 'Advanced'),
      req('Control Systems', 'Intermediate'),
      req('Embedded C', 'Intermediate'),
      req('CAD', 'Beginner'),
    ],
  },
  {
    role_id: 56,
    role_name: 'Robotics Engineer',
    category: 'Engineering/Physical',
    aliases: ['robotics dev', 'mechatronics engineer'],
    required_skills: [
      req('ROS', 'Advanced'),
      req('C++', 'Intermediate'),
      req('Python', 'Intermediate'),
      req('Control Systems', 'Intermediate'),
    ],
  },

  // 12. Education & Research (5)
  {
    role_id: 57,
    role_name: 'Instructional Designer',
    category: 'Education & Research',
    aliases: ['elearning designer', 'course designer'],
    required_skills: [
      req('Instructional Design', 'Advanced'),
      req('Curriculum Design', 'Intermediate'),
      req('Learning & Development', 'Intermediate'),
      req('Technical Writing', 'Intermediate'),
    ],
  },
  {
    role_id: 58,
    role_name: 'Academic Researcher',
    category: 'Education & Research',
    aliases: ['research scientist', 'postdoc'],
    required_skills: [
      req('Academic Research', 'Advanced'),
      req('Statistics', 'Intermediate'),
      req('R Programming', 'Intermediate'),
      req('Technical Writing', 'Intermediate'),
    ],
  },
  {
    role_id: 59,
    role_name: 'Curriculum Developer',
    category: 'Education & Research',
    aliases: ['educator', 'stem teacher'],
    required_skills: [
      req('Curriculum Design', 'Advanced'),
      req('Instructional Design', 'Intermediate'),
      req('Communication', 'Intermediate'),
    ],
  },
  {
    role_id: 60,
    role_name: 'Technical Writer',
    category: 'Education & Research',
    aliases: ['documentation specialist', 'doc writer'],
    required_skills: [
      req('Technical Writing', 'Advanced'),
      req('Git', 'Beginner'),
      req('REST APIs', 'Beginner'),
      req('Communication', 'Intermediate'),
    ],
  },
  {
    role_id: 61,
    role_name: 'Clinical Research Coordinator',
    category: 'Education & Research',
    aliases: ['crc', 'clinical data specialist'],
    required_skills: [
      req('Clinical Data Management', 'Advanced'),
      req('Statistics', 'Intermediate'),
      req('Excel', 'Intermediate'),
      req('Academic Research', 'Intermediate'),
    ],
  },
];

export const KEYWORD_SKILL_RULES: KeywordSkillRule[] = [
  { keyword: 'data', skills: [{ skill_name: 'SQL' }, { skill_name: 'Python' }, { skill_name: 'Statistics' }] },
  { keyword: 'analytics', skills: [{ skill_name: 'Statistics' }, { skill_name: 'Power BI' }, { skill_name: 'Excel' }] },
  { keyword: 'frontend', skills: [{ skill_name: 'HTML' }, { skill_name: 'CSS' }, { skill_name: 'JavaScript' }, { skill_name: 'React' }] },
  { keyword: 'backend', skills: [{ skill_name: 'Node.js' }, { skill_name: 'REST APIs' }, { skill_name: 'PostgreSQL' }] },
  { keyword: 'full stack', skills: [{ skill_name: 'TypeScript' }, { skill_name: 'React' }, { skill_name: 'Node.js' }, { skill_name: 'SQL' }] },
  { keyword: 'mobile', skills: [{ skill_name: 'Mobile Development' }, { skill_name: 'Swift' }, { skill_name: 'Kotlin' }] },
  { keyword: 'cloud', skills: [{ skill_name: 'AWS' }, { skill_name: 'Docker' }, { skill_name: 'Kubernetes' }, { skill_name: 'Terraform' }] },
  { keyword: 'aws', skills: [{ skill_name: 'AWS' }, { skill_name: 'IAM' }, { skill_name: 'Linux' }] },
  { keyword: 'azure', skills: [{ skill_name: 'Azure' }, { skill_name: 'IAM' }, { skill_name: 'CI/CD' }] },
  { keyword: 'security', skills: [{ skill_name: 'Network Security' }, { skill_name: 'IAM' }, { skill_name: 'Security Auditing' }, { skill_name: 'Threat Modeling' }] },
  { keyword: 'devops', skills: [{ skill_name: 'CI/CD' }, { skill_name: 'Docker' }, { skill_name: 'Kubernetes' }, { skill_name: 'Linux' }] },
  { keyword: 'ml', skills: [{ skill_name: 'Python', required_proficiency: 'Advanced' }, { skill_name: 'Machine Learning' }, { skill_name: 'Statistics' }] },
  { keyword: 'ai', skills: [{ skill_name: 'Python' }, { skill_name: 'Deep Learning' }, { skill_name: 'Prompt Engineering' }] },
  { keyword: 'design', skills: [{ skill_name: 'Figma' }, { skill_name: 'UI Design' }, { skill_name: 'Design Systems' }] },
  { keyword: 'ux', skills: [{ skill_name: 'UX Research' }, { skill_name: 'Wireframing' }, { skill_name: 'Figma' }] },
  { keyword: 'marketing', skills: [{ skill_name: 'SEO' }, { skill_name: 'Content Strategy' }, { skill_name: 'Google Analytics' }] },
  { keyword: 'sales', skills: [{ skill_name: 'CRM' }, { skill_name: 'Negotiation' }, { skill_name: 'Lead Generation' }] },
  { keyword: 'hr', skills: [{ skill_name: 'HR Operations' }, { skill_name: 'Talent Acquisition' }, { skill_name: 'Employee Relations' }] },
  { keyword: 'finance', skills: [{ skill_name: 'Financial Modeling' }, { skill_name: 'Budgeting & Forecasting' }, { skill_name: 'Excel' }] },
  { keyword: 'accounting', skills: [{ skill_name: 'Accounting' }, { skill_name: 'Excel' }, { skill_name: 'Budgeting & Forecasting' }] },
  { keyword: 'product', skills: [{ skill_name: 'Product Strategy' }, { skill_name: 'Roadmapping' }, { skill_name: 'Agile & Scrum' }] },
  { keyword: 'project', skills: [{ skill_name: 'Project Management' }, { skill_name: 'Agile & Scrum' }, { skill_name: 'Stakeholder Management' }] },
  { keyword: 'support', skills: [{ skill_name: 'Troubleshooting' }, { skill_name: 'Customer Support' }, { skill_name: 'Ticketing Systems' }] },
  { keyword: 'network', skills: [{ skill_name: 'Networking' }, { skill_name: 'Network Security' }, { skill_name: 'Linux' }] },
  { keyword: 'database', skills: [{ skill_name: 'SQL' }, { skill_name: 'PostgreSQL' }, { skill_name: 'Data Modeling' }] },
  { keyword: 'testing', skills: [{ skill_name: 'Automated Testing' }, { skill_name: 'CI/CD' }, { skill_name: 'REST APIs' }] },
  { keyword: 'embedded', skills: [{ skill_name: 'Embedded C' }, { skill_name: 'C++' }, { skill_name: 'Circuit Design' }] },
  { keyword: 'mechanical', skills: [{ skill_name: 'CAD' }, { skill_name: 'Thermodynamics' }, { skill_name: 'Structural Analysis' }] },
  { keyword: 'civil', skills: [{ skill_name: 'AutoCAD' }, { skill_name: 'Structural Analysis' }, { skill_name: 'Project Management' }] },
  { keyword: 'electrical', skills: [{ skill_name: 'Circuit Design' }, { skill_name: 'Control Systems' }, { skill_name: 'Embedded C' }] },
  { keyword: 'robotics', skills: [{ skill_name: 'ROS' }, { skill_name: 'C++' }, { skill_name: 'Control Systems' }] },
  { keyword: 'healthcare', skills: [{ skill_name: 'Clinical Data Management' }, { skill_name: 'Statistics' }, { skill_name: 'Academic Research' }] },
  { keyword: 'teaching', skills: [{ skill_name: 'Curriculum Design' }, { skill_name: 'Instructional Design' }, { skill_name: 'Communication' }] },
  { keyword: 'research', skills: [{ skill_name: 'Academic Research' }, { skill_name: 'Statistics' }, { skill_name: 'Technical Writing' }] },
];

const HANDCRAFTED_COURSES: Course[] = [
  {
    course_id: 1,
    title: 'Statistics for Data Analysis',
    skill_id: 3,
    skill_name: 'Statistics',
    level: 'Intermediate',
    duration_hours: 8,
    pass_threshold: 60,
    course_type: 'core',
  },
  {
    course_id: 2,
    title: 'Applied Statistics with Python',
    skill_id: 3,
    skill_name: 'Statistics',
    level: 'Advanced',
    duration_hours: 10,
    pass_threshold: 60,
    course_type: 'core',
  },
  {
    course_id: 3,
    title: 'Power BI Fundamentals',
    skill_id: 4,
    skill_name: 'Power BI',
    level: 'Beginner',
    duration_hours: 6,
    pass_threshold: 60,
    course_type: 'core',
  },
  {
    course_id: 4,
    title: 'Python for Data Analysis',
    skill_id: 1,
    skill_name: 'Python',
    level: 'Intermediate',
    duration_hours: 8,
    pass_threshold: 60,
    course_type: 'core',
  },
  {
    course_id: 5,
    title: 'SQL for Analytics',
    skill_id: 2,
    skill_name: 'SQL',
    level: 'Intermediate',
    duration_hours: 6,
    pass_threshold: 60,
    course_type: 'core',
  },
  {
    course_id: 6,
    title: 'HTML5 Foundations',
    skill_id: 5,
    skill_name: 'HTML',
    level: 'Intermediate',
    duration_hours: 5,
    pass_threshold: 60,
    course_type: 'core',
  },
  {
    course_id: 7,
    title: 'Modern CSS Layouts',
    skill_id: 6,
    skill_name: 'CSS',
    level: 'Intermediate',
    duration_hours: 6,
    pass_threshold: 60,
    course_type: 'core',
  },
  {
    course_id: 8,
    title: 'JavaScript Essentials',
    skill_id: 7,
    skill_name: 'JavaScript',
    level: 'Intermediate',
    duration_hours: 10,
    pass_threshold: 60,
    course_type: 'core',
  },
  {
    course_id: 9,
    title: 'React Fundamentals',
    skill_id: 8,
    skill_name: 'React',
    level: 'Beginner',
    duration_hours: 8,
    pass_threshold: 60,
    course_type: 'core',
  },
  {
    course_id: 10,
    title: 'Machine Learning Foundations',
    skill_id: 9,
    skill_name: 'Machine Learning',
    level: 'Intermediate',
    duration_hours: 12,
    pass_threshold: 60,
    course_type: 'core',
  },
  {
    course_id: 11,
    title: 'Advanced Python Performance Tuning',
    skill_id: 1,
    skill_name: 'Python',
    level: 'Advanced',
    duration_hours: 10,
    pass_threshold: 60,
    course_type: 'core',
  },
  {
    course_id: 12,
    title: 'SQL Query Optimization & Window Functions',
    skill_id: 2,
    skill_name: 'SQL',
    level: 'Advanced',
    duration_hours: 8,
    pass_threshold: 60,
    course_type: 'core',
  },
];

const ELECTIVE_COURSE_DEFS: {
  title: string;
  skill_name: string;
  level: Proficiency;
  duration_hours: number;
}[] = [
  { title: 'Executive Data Storytelling', skill_name: 'Data Storytelling', level: 'Intermediate', duration_hours: 4 },
  { title: 'Prompt Engineering for Knowledge Workers', skill_name: 'Prompt Engineering', level: 'Beginner', duration_hours: 3 },
  { title: 'Design Thinking Workshop', skill_name: 'Design Thinking', level: 'Beginner', duration_hours: 5 },
  { title: 'Cloud Security Posture Essentials', skill_name: 'Cloud Security Posture', level: 'Intermediate', duration_hours: 6 },
  { title: 'Effective Business Communication', skill_name: 'Communication', level: 'Beginner', duration_hours: 4 },
  { title: 'Agile Collaboration Fundamentals', skill_name: 'Agile & Scrum', level: 'Beginner', duration_hours: 4 },
  { title: 'Financial Literacy for Tech Leads', skill_name: 'Budgeting & Forecasting', level: 'Beginner', duration_hours: 5 },
  { title: 'Introduction to Cryptography & Privacy', skill_name: 'Cryptography', level: 'Beginner', duration_hours: 6 },
  { title: 'Data Visualization Best Practices', skill_name: 'Data Visualization', level: 'Intermediate', duration_hours: 5 },
  { title: 'Git Workflows & Code Review', skill_name: 'Git', level: 'Beginner', duration_hours: 3 },
  { title: 'Strategic Negotiation Lab', skill_name: 'Negotiation', level: 'Intermediate', duration_hours: 4 },
  { title: 'Stakeholder Alignment Playbook', skill_name: 'Stakeholder Management', level: 'Intermediate', duration_hours: 5 },
  { title: 'Technical Documentation Craft', skill_name: 'Technical Writing', level: 'Beginner', duration_hours: 4 },
  { title: 'AI-Assisted Analytics with Python', skill_name: 'Machine Learning', level: 'Beginner', duration_hours: 6 },
  { title: 'Intro to Kubernetes Operations', skill_name: 'Kubernetes', level: 'Beginner', duration_hours: 7 },
  { title: 'Foundations of UX Research', skill_name: 'UX Research', level: 'Beginner', duration_hours: 5 },
  { title: 'Risk-Based Decision Making', skill_name: 'Risk Management', level: 'Intermediate', duration_hours: 5 },
  { title: 'Applied A/B Testing Studio', skill_name: 'A/B Testing', level: 'Beginner', duration_hours: 4 },
];

function buildCourses(): Course[] {
  const result: Course[] = [...HANDCRAFTED_COURSES];
  const coveredSkillIds = new Set<number>(HANDCRAFTED_COURSES.map((c) => c.skill_id));
  let nextId = result.length + 1;

  for (const skill of MOCK_SKILLS) {
    if (!coveredSkillIds.has(skill.skill_id)) {
      result.push({
        course_id: nextId,
        title: `${skill.skill_name} Practitioner Track`,
        skill_id: skill.skill_id,
        skill_name: skill.skill_name,
        level: 'Intermediate',
        duration_hours: 8,
        pass_threshold: 60,
        course_type: 'core',
      });
      nextId += 1;
      coveredSkillIds.add(skill.skill_id);
    }
  }

  for (const elective of ELECTIVE_COURSE_DEFS) {
    const skill = SKILL_BY_NAME.get(elective.skill_name.toLowerCase());
    if (!skill) continue;
    result.push({
      course_id: nextId,
      title: elective.title,
      skill_id: skill.skill_id,
      skill_name: skill.skill_name,
      level: elective.level,
      duration_hours: elective.duration_hours,
      pass_threshold: 60,
      course_type: 'elective',
    });
    nextId += 1;
  }

  return result;
}

export const MOCK_COURSES: Course[] = buildCourses();

export const SEED_LEARNER: Learner = {
  learner_id: 1,
  name: 'Alex',
  email: 'alex@example.com',
  target_role_id: 1,
  target_role: 'Data Analyst',
  current_skills: [
    { skill_id: 1, skill_name: 'Python', proficiency: 'Intermediate', verified: false },
    { skill_id: 2, skill_name: 'SQL', proficiency: 'Intermediate', verified: false },
  ],
};

export function normalizeRoleText(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ');
}

function toTitleCase(text: string): string {
  return text
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .filter((w) => w.length > 0)
    .map((word) => {
      if (word.length <= 2 && /^[A-Za-z]+$/.test(word)) {
        return word.toUpperCase();
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

function tokenOverlapScore(a: string, b: string): number {
  const tokensA = new Set(a.split(' ').filter(Boolean));
  const tokensB = new Set(b.split(' ').filter(Boolean));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let intersection = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) intersection += 1;
  }
  const union = new Set([...tokensA, ...tokensB]).size;
  return intersection / union;
}

export function resolveRoleInCatalog(
  roleText: string,
  catalogRoles: Role[]
): RoleResolveResult {
  const normalized = normalizeRoleText(roleText);
  if (!normalized) {
    return {
      query: roleText,
      normalized_query: '',
      match_type: 'unknown',
      confidence: 0,
      role_id: null,
      role_name: '',
      category: 'Custom',
      is_custom: true,
      required_skills: [],
    };
  }

  for (const role of catalogRoles) {
    if (normalizeRoleText(role.role_name) === normalized) {
      return {
        query: roleText,
        normalized_query: normalized,
        match_type: 'exact',
        confidence: 1.0,
        role_id: role.role_id,
        role_name: role.role_name,
        category: role.category,
        is_custom: Boolean(role.is_custom),
        required_skills: role.required_skills,
      };
    }
  }

  for (const role of catalogRoles) {
    for (const alias of role.aliases) {
      if (normalizeRoleText(alias) === normalized) {
        return {
          query: roleText,
          normalized_query: normalized,
          match_type: 'alias',
          confidence: 0.95,
          role_id: role.role_id,
          role_name: role.role_name,
          category: role.category,
          is_custom: Boolean(role.is_custom),
          required_skills: role.required_skills,
        };
      }
    }
  }

  let bestRole: Role | null = null;
  let bestScore = 0;
  for (const role of catalogRoles) {
    const candidates = [role.role_name, ...role.aliases];
    for (const candidate of candidates) {
      const score = tokenOverlapScore(normalized, normalizeRoleText(candidate));
      if (score > bestScore) {
        bestScore = score;
        bestRole = role;
      }
    }
  }

  if (bestRole && bestScore >= 0.75) {
    return {
      query: roleText,
      normalized_query: normalized,
      match_type: 'fuzzy',
      confidence: Number(bestScore.toFixed(2)),
      role_id: bestRole.role_id,
      role_name: bestRole.role_name,
      category: bestRole.category,
      is_custom: Boolean(bestRole.is_custom),
      required_skills: bestRole.required_skills,
    };
  }

  const inferredMap = new Map<number, RoleRequiredSkill>();
  const padded = ` ${normalized} `;
  for (const rule of KEYWORD_SKILL_RULES) {
    const normKeyword = normalizeRoleText(rule.keyword);
    const matchesPhrase =
      normKeyword.includes(' ')
        ? padded.includes(` ${normKeyword} `)
        : padded.includes(` ${normKeyword} `) ||
          normalized.split(' ').some((tok) => tok === normKeyword);
    if (!matchesPhrase) continue;

    for (const item of rule.skills) {
      const skill = SKILL_BY_NAME.get(item.skill_name.toLowerCase());
      if (!skill) continue;
      if (!inferredMap.has(skill.skill_id)) {
        inferredMap.set(skill.skill_id, {
          skill_id: skill.skill_id,
          skill_name: skill.skill_name,
          required_proficiency: item.required_proficiency ?? 'Intermediate',
        });
      }
    }
  }

  const inferredSkills = Array.from(inferredMap.values());
  if (inferredSkills.length >= 2) {
    return {
      query: roleText,
      normalized_query: normalized,
      match_type: 'inferred',
      confidence: 0.7,
      role_id: null,
      role_name: toTitleCase(roleText),
      category: 'Custom',
      is_custom: true,
      required_skills: inferredSkills,
    };
  }

  return {
    query: roleText,
    normalized_query: normalized,
    match_type: 'unknown',
    confidence: 0,
    role_id: null,
    role_name: toTitleCase(roleText),
    category: 'Custom',
    is_custom: true,
    required_skills: [],
  };
}

export function computeGaps(learner: Learner | null, roles: Role[]): SkillGap[] {
  if (!learner) return [];
  const role = roles.find((r) => r.role_id === learner.target_role_id);
  if (!role) return [];

  const skillMap = new Map<number, LearnerSkill>(
    learner.current_skills.map((s) => [s.skill_id, s])
  );

  const result: SkillGap[] = [];
  for (const required of role.required_skills) {
    const existing = skillMap.get(required.skill_id);
    if (
      !existing ||
      PROFICIENCY_RANK[existing.proficiency] <
        PROFICIENCY_RANK[required.required_proficiency]
    ) {
      result.push({
        skill_id: required.skill_id,
        skill_name: required.skill_name,
        current_proficiency: existing ? existing.proficiency : null,
        required_proficiency: required.required_proficiency,
      });
    }
  }
  return result;
}

export function computeRecommendationsV2(
  learner: Learner | null,
  roles: Role[],
  gaps: SkillGap[],
  courses: Course[],
  additionalLimit?: number
): RecommendationResponse {
  const gapSkillIds = new Set<number>(gaps.map((g) => g.skill_id));
  const gapRecommendations: SkillRecommendationGroup[] = gaps.map((gap) => {
    const matching = courses
      .filter((c) => c.skill_id === gap.skill_id && c.course_type === 'core')
      .sort((a, b) => {
        const levelDiff = PROFICIENCY_RANK[a.level] - PROFICIENCY_RANK[b.level];
        if (levelDiff !== 0) return levelDiff;
        return a.duration_hours - b.duration_hours;
      })
      .map((c) => ({
        course_id: c.course_id,
        title: c.title,
        skill_id: c.skill_id,
        skill_name: c.skill_name,
        level: c.level,
        duration_hours: c.duration_hours,
        pass_threshold: c.pass_threshold,
        course_type: c.course_type,
      }));

    return {
      skill_id: gap.skill_id,
      skill_name: gap.skill_name,
      courses: matching,
    };
  });

  const targetRole = learner
    ? roles.find((r) => r.role_id === learner.target_role_id) ?? null
    : null;
  const nonGapRoleSkillIds = new Set<number>(
    (targetRole?.required_skills ?? [])
      .filter((rs) => !gapSkillIds.has(rs.skill_id))
      .map((rs) => rs.skill_id)
  );
  const allRoleSkillIds = new Set<number>(
    (targetRole?.required_skills ?? []).map((rs) => rs.skill_id)
  );

  const relatedRaw: AdditionalCourse[] = courses
    .filter((c) => nonGapRoleSkillIds.has(c.skill_id))
    .sort((a, b) => {
      const levelDiff = PROFICIENCY_RANK[b.level] - PROFICIENCY_RANK[a.level];
      if (levelDiff !== 0) return levelDiff;
      return a.duration_hours - b.duration_hours;
    })
    .map((c) => ({ ...c, relation: 'related' }));

  const relatedIds = new Set<number>(relatedRaw.map((c) => c.course_id));
  const gapCourseIds = new Set<number>(
    gapRecommendations.flatMap((g) => g.courses.map((c) => c.course_id))
  );

  const electiveRaw: AdditionalCourse[] = courses
    .filter(
      (c) =>
        !gapCourseIds.has(c.course_id) &&
        !relatedIds.has(c.course_id) &&
        (c.course_type === 'elective' || !allRoleSkillIds.has(c.skill_id))
    )
    .sort((a, b) => {
      if (a.course_type !== b.course_type) {
        return a.course_type === 'elective' ? -1 : 1;
      }
      return a.duration_hours - b.duration_hours;
    })
    .map((c) => ({ ...c, relation: 'elective' }));

  const additionalCourses: AdditionalCourseGroups =
    typeof additionalLimit === 'number'
      ? (() => {
          const relatedSlice = relatedRaw.slice(0, Math.min(relatedRaw.length, Math.ceil(additionalLimit / 2)));
          const remaining = Math.max(0, additionalLimit - relatedSlice.length);
          const electiveSlice = electiveRaw.slice(0, remaining);
          return { related: relatedSlice, elective: electiveSlice };
        })()
      : {
          related: relatedRaw,
          elective: electiveRaw.slice(0, 12),
        };

  return {
    gap_recommendations: gapRecommendations,
    additional_courses: additionalCourses,
  };
}
