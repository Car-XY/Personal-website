// Every fact on the site lives here or on a sign (src/signs.js). Source: Cary's candidate profile, Dec 17, 2026.
export const links = {
  email: 'carycx.li@mail.utoronto.ca', github: 'https://github.com/Car-XY',
  linkedin: 'https://www.linkedin.com/in/cary-li-4815642b1/', devpost: 'https://devpost.com/Car-XY',
  resume: '/Cary-Li-Resume.pdf', podcast: 'https://www.youtube.com/@TheFundamentalWhy',
};
export const subtitle = 'First-year Engineering Science, University of Toronto';
export const about = 'I’m a first-year Engineering Science student at U of T. I started coding about a year ago. Now I lead cone detection for a driverless race car and write simulation code for a solar one.';
export const availability = 'I’m looking for a Summer 2027 internship, May to August.';

// Your photo appears on the portfolio page only (public/images/cary.jpg, 3:2 landscape).
export const portrait = { src: '/images/cary.jpg', alt: 'Cary taking a selfie in a yellow engineering hard hat on a U of T lawn', width: 1520, height: 1013 };

export const teams = [
  {
    id: 'utfr', name: 'U of T Formula Racing', role: 'Cone Detection Project Lead, Driverless', when: 'Since September 2026', href: 'https://fsaeutoronto.ca',
    image: { src: '/images/teams/utfr-lidar.webp', width: 1200, height: 675, alt: 'LiDAR scan of a test track, with detected cones drawn as blue and yellow boxes' },
    summary: 'Our driverless car finds the track by spotting cones with a LiDAR. Today a filter with hand-picked rules decides what counts as a cone. I’m leading the project to replace it with a model that learns the difference.',
    points: [
      'I wrote a C++ tool that replays recorded drives through the car’s own LiDAR code and saves everything that might be a cone.',
      'I built a labelling app in Python that follows each cone from frame to frame, so you label it once instead of about ten times a second.',
      'I checked 8 recordings before trusting any of them. Only 1 was good enough to train on, and another was a slowed-down copy of it.',
    ],
    tools: ['C++', 'Python', 'ROS 2', 'PCL', 'NumPy', 'Foxglove'],
  },
  {
    id: 'bluesky', name: 'Blue Sky Solar Racing', role: 'Energy Simulation Developer', when: 'Since October 2026', href: 'https://www.blueskysolar.org/',
    summary: 'Drive a solar car too fast and it wastes energy. Too slow and you lose the race. I help write the C++ simulator that looks for the most energy-efficient race speeds for our Gen 13 car.',
    points: [
      'I turn large sunlight and weather datasets into inputs the simulator can use.',
      'I write the cost functions it uses to compare one speed against another.',
    ],
  },
];

// Hand-labelled LiDAR clusters from the first UTFR dataset.
export const dataset = { frames: 591, clusters: 2188, filterAccepted: 123, labelled: 514, cone: 380, notCone: 97, unknown: 37 };

export const projects = [
  {
    id: 'kera', name: 'Kera', what: 'Estimates hemoglobin from a photo of your fingernails', when: 'October 2026, Hack the Valley 11',
    image: { src: '/images/projects/kera.webp', width: 1400, height: 933, alt: 'Kera: a thumb with its nail framed by the scanner, and a hemoglobin reading' },
    summary: 'Checking hemoglobin usually means a blood test. At a 36-hour hackathon, our team tried it with a phone photo instead.',
    points: [
      'I trained three small neural networks on 42 colour features and averaged their answers.',
      'On 50 patients the model had never seen, it was off by 15.96 g/L on average.',
      'I also built the code that takes a photo from the live app and turns it into a prediction.',
    ],
    note: 'It’s a hackathon prototype, not a medical device.',
    tools: ['Python', 'PyTorch', 'scikit-learn'],
    links: [['Try Kera', 'https://www.keracare.health/'], ['Code', 'https://github.com/OlivierA-Y/kera'], ['Devpost', 'https://devpost.com/software/kera'], ['The study data', 'https://www.nature.com/articles/s41597-024-03895-9']],
  },
  {
    id: 'clearpath', name: 'ClearPath', what: 'A 3D room planner that runs in your browser', when: 'Solo project',
    image: { src: '/images/projects/clearpath.webp', width: 1400, height: 718, alt: 'A furnished room in ClearPath, seen from above with the walls cut away' },
    summary: 'Move the furniture on screen before you move it for real. You can drag pieces around in 3D or from above, then walk through the room in first person.',
    points: [
      'A sunlight simulator draws a heat map across the room. I made it to find the best napping spots.',
      'It generates 3D models of IKEA and Walmart furniture, so you can test the couch before you buy it.',
    ],
    tools: ['TypeScript', 'React', 'Next.js', 'Three.js'],
    links: [['Code', 'https://github.com/Car-XY/ClearPath']],
  },
  {
    id: 'anchor', name: 'Anchor', what: 'A goal and habit tracker that lives at sea', when: 'Since June 2026',
    image: { src: '/images/projects/anchor.webp', width: 1440, height: 896, alt: 'Anchor’s Today screen: a sailboat in the rain with its anchor lowered, beside a list of five daily habits' },
    summary: 'You set a goal, and it becomes an anchor. The habits you keep lower it toward the sea floor. It started as my CS50 final project and I’m still building it.',
    points: [
      'I built the Flask and SQLite backend, then packaged it as a desktop app with Electron and put a demo on the web.',
      'I launched it on LinkedIn and asked people what to add next. The post got 18,317 impressions.',
    ],
    tools: ['Python', 'Flask', 'SQLite', 'Electron', 'JavaScript', 'Tailwind CSS'],
    links: [['Try Anchor', 'https://anchor-v2-production.up.railway.app/'], ['Code', 'https://github.com/Car-XY/Anchor/tree/main']],
  },
];

export const podcast = {
  id: 'podcast', name: 'The Fundamental Why', role: 'Co-founder and co-host', when: 'Since March 2025',
  summary: 'A podcast about physics and philosophy. We cold-email researchers, ask them to come on, and try to make hard ideas easy to follow.',
  points: ['7 episodes, 2,100+ subscribers and 14,100+ views so far.', 'Guests include STEM researchers, a nonprofit founder, and physics students from McGill, Waterloo and Alberta.'],
  links: [['Watch on YouTube', links.podcast]],
};

export const road = [
  { when: 'September 2026 to now', title: 'University of Toronto', text: 'B.A.Sc. in Engineering Science, St. George campus. I expect to graduate in 2030.' },
  { when: 'March 2025 to now', title: podcast.name, role: podcast.role, text: podcast.summary, more: podcast.points, links: podcast.links },
  { when: 'September 2024 to June 2026', title: 'Champion Swim School', role: 'Competitive swim instructor', text: 'I taught all four strokes to swimmers aged 6 to 16, six at a time, 9.5 hours a week. I was Instructor of the Month twice, out of 35 instructors.' },
  { when: 'September 2022 to May 2026', title: 'Dr. G.W. Williams Secondary School', text: 'IB Diploma in Aurora, Ontario.' },
];

export const awards = [
  { name: 'UofT National Book Award', value: '1 of 387', detail: 'The only recipient in my graduating class, 2026' },
  { name: 'IB Diploma', value: '41 / 45', detail: 'Dr. G.W. Williams Secondary School, 2026' },
  { name: 'Pay It Forward Scholarship', value: 'Top 5', detail: 'Community leaders in Aurora and Newmarket, 2026' },
  { name: 'DECA', value: '10th of 300+', detail: 'Led a team of three to the international round with a biomass energy concept, 2024' },
];

export const skills = [
  { name: 'Languages', items: ['Python', 'C++', 'JavaScript', 'TypeScript', 'Java', 'SQL', 'C', 'C#', 'HTML and CSS'] },
  { name: 'Machine learning and robotics', items: ['PyTorch', 'scikit-learn', 'NumPy', 'ROS 2', 'Foxglove'] },
  { name: 'Web and apps', items: ['React', 'Next.js', 'Three.js', 'Flask', 'Electron', 'SQLite', 'Tailwind CSS', 'Git'] },
];

// What opens when a visitor clicks a sign on the drive.
export const signDetails = {
  utfr: { colour: 'green', entries: [teams[0]] },
  bluesky: { colour: 'green', entries: [teams[1]] },
  projects: { colour: 'blue', heading: 'Projects', entries: projects },
  podcast: { colour: 'navy', entries: [podcast] },
  construction: { colour: 'orange', heading: 'Cone classifier', entries: [{ id: 'dataset', dataset: true }] },
};
