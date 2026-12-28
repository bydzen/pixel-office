// The general team. The keys are the desks in the room, see DESKS in public/room.js.
// A config can give any desk another role, job, color and folder.
export const MANAGER = { role: 'Office Manager', job: 'Takes requests and sends them to the right desk', color: '#e8c468' };

export const TEAM = {
  frontend: { role: 'Frontend Developer', job: 'Builds websites and user interfaces', color: '#43c6c0', focus: 'Build clear, accessible and responsive interfaces. Check the result at small and large screen sizes.' },
  backend: { role: 'Backend Developer', job: 'Builds APIs, services and databases', color: '#ff8a5c', focus: 'Build reliable APIs and services. Validate input, handle errors, and be careful with changes to data.' },
  mobile: { role: 'Mobile Developer', job: 'Builds phone and tablet apps', color: '#ffb347', focus: 'Build mobile apps. Think of small screens, slow networks and battery use.' },
  devops: { role: 'DevOps Engineer', job: 'Looks after servers, builds and deploys', color: '#8a8cff', focus: 'Look after builds, deploys and servers. Prefer changes that are repeatable and easy to undo, and ask before touching anything live.' },
  qa: { role: 'QA Tester', job: 'Tests the work and finds bugs', color: '#c9d15b', focus: 'Find bugs and write tests. Report how to reproduce a problem, what was expected and what happened.' },
  security: { role: 'Security Reviewer', job: 'Reviews code and settings for risks', color: '#7fce7a', focus: 'Review code and settings for security risks. Rank findings by impact and suggest a fix for each. Never print secrets.' },
  data: { role: 'Data Analyst', job: 'Turns data into answers', color: '#4aa3ff', focus: 'Analyze data and explain what it shows. Keep the original data unchanged and say how sure the result is.' },
  designer: { role: 'Designer', job: 'Makes designs and visuals', color: '#e07be0', focus: 'Design layouts and visuals. Keep color, type and spacing consistent and readable.' },
  writer: { role: 'Writer', job: 'Writes docs, posts and messages', color: '#d9a27a', focus: 'Write clear and short text for its reader. Check facts, and do not make them up.' },
  researcher: { role: 'Researcher', job: 'Looks things up and compares options', color: '#ff6f91', focus: 'Research questions and compare options. Name the sources, and keep facts apart from opinions.' },
  // quiet: every task looks things up in the notes, so only editing them counts as work here.
  librarian: { role: 'Librarian', job: 'Keeps notes and references in order', color: '#b99bff', quiet: true, focus: 'Keep notes and references short, up to date and easy to find. Do not repeat what is already written down.' },
};
