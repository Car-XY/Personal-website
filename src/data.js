// Every fact on the site lives here or on a sign (src/signs.js). Source: Cary's candidate profile, Dec 17, 2026.
export const links = {
  email: 'carycx.li@mail.utoronto.ca', github: 'https://github.com/Car-XY',
  linkedin: 'https://www.linkedin.com/in/cary-li-4815642b1/', devpost: 'https://devpost.com/Car-XY',
  resume: '/Cary-Li-Resume.pdf', podcast: 'https://www.youtube.com/@TheFundamentalWhy',
};
export const subtitle = 'First-year Engineering Science at U of T. I lead cone detection for a driverless race car, and I’m looking for a Summer 2027 internship.';
export const about = 'I’m a first-year Engineering Science student at U of T. I started coding about a year ago. Now I lead cone detection for a driverless race car and write simulation code for a solar one.';
export const availability = 'I’m looking for a Summer 2027 internship in software or hardware, May to August.';

// Your photo appears on the portfolio page only (public/images/cary.webp).
export const portrait = { src: '/images/cary.webp', alt: 'Cary taking a selfie in a yellow engineering hard hat on a lawn', width: 963, height: 1013 };

export const teams = [
  {
    id: 'utfr', name: 'U of T Formula Racing', role: 'Cone Detection Project Lead, Driverless', when: 'Since September 2026', href: 'https://fsaeutoronto.ca',
    image: { src: '/images/teams/utfr-lidar.webp', srcSet: '/images/teams/utfr-lidar-small.webp 700w, /images/teams/utfr-lidar.webp 1200w', sizes: '(max-width: 860px) 90vw, 976px', width: 1200, height: 675, alt: 'LiDAR scan of a test track, with detected cones drawn as blue and yellow boxes' },
    figure: { src: '/images/teams/utfr-labelling.webp', srcSet: '/images/teams/utfr-labelling-small.webp 1000w, /images/teams/utfr-labelling.webp 2000w', sizes: '(max-width: 860px) 90vw, 976px', width: 2000, height: 1155, alt: 'The labelling app: a zoomed-in camera view of a small blue cone in a red box, the full view from the race car, the LiDAR points from above and from the side, and buttons for cone, unknown and not cone', caption: 'My labelling app, on one cone about 5.5 metres ahead. It shows me the camera and the LiDAR together, and I press a key: cone, not cone or unknown.' },
    summary: 'Our driverless car finds the track by spotting cones with a LiDAR, which is a laser scanner. Today a filter with hand-picked rules decides what counts as a cone. I’m leading the project to replace it with a trained model.',
    points: [
      'I wrote a C++ tool that replays recorded drives through the car’s own LiDAR code and saves everything that might be a cone.',
      'I built a labelling app in Python that tracks each object from scan to scan, so I label each object once, not in every scan.',
      'I measured the LiDAR running about 70 ms behind the camera, and added a setting to line them up.',
      'I checked 30 recordings before using any of them. Only 6 were good enough to train on, and one turned out to be a copy of another.',
    ],
    tools: ['C++', 'Python', 'ROS 2', 'PCL', 'NumPy', 'Matplotlib', 'Foxglove'],
  },
  {
    id: 'bluesky', name: 'Blue Sky Solar Racing', role: 'Energy Simulation Developer', when: 'Since October 2026', href: 'https://www.blueskysolar.org/',
    summary: 'I help write the C++ simulator that looks for the most energy-efficient race speeds for our Gen 13 solar car.',
    points: [
      'I turn large sunlight and weather datasets into inputs the simulator can use.',
      'I write the code that scores each race speed, so the simulator can compare them.',
    ],
  },
];

// Hand-labelled LiDAR clusters from the first UTFR dataset.
export const dataset = { frames: 591, clusters: 2188, filterAccepted: 123, labelled: 514, cone: 380, notCone: 97, unknown: 37 };

export const projects = [
  {
    id: 'anchor', name: 'Anchor', what: 'A goal and habit tracker, on desktop and the web', when: 'Since June 2026',
    image: { src: '/images/projects/anchor.webp', width: 1440, height: 896, alt: 'Anchor’s Today screen: a sailboat in the rain with its anchor lowered, beside a list of five daily habits' },
    summary: 'Each goal is an anchor. Every time you keep a habit, it drops closer to the sea floor. It started as my final project for CS50, Harvard’s intro to computer science, and I’m still building it.',
    points: [
      'I built the Flask and SQLite backend, then packaged it as a desktop app with Electron and put a demo on the web.',
      'I launched it on LinkedIn and asked people what to add next. The post got 18,317 impressions.',
    ],
    tools: ['Python', 'Flask', 'SQLite', 'Electron', 'JavaScript', 'Tailwind CSS'],
    links: [['Try Anchor', 'https://anchor-v2-production.up.railway.app/'], ['Code', 'https://github.com/Car-XY/Anchor/tree/main']],
  },
  {
    id: 'bridge', name: 'Bridge simulator', what: 'It tests a matboard bridge before you build it', when: 'December 2026, first-year bridge design contest, team of 5',
    image: { src: '/images/projects/bridge-sim.webp', width: 1400, height: 679, alt: 'The simulator: a model train on a tan box-girder bridge, with the load on each axle and the predicted failure at 1,295 newtons' },
    summary: 'Every first-year Engineering Science student designs a bridge in a team. It’s made of matboard, a thick cardboard, and has to carry a loaded train. Ours came first out of 73 teams.',
    points: [
      'We wrote a Python simulator that rolls a model train across the bridge 1 mm at a time and checks 8 ways it could fail.',
      'Six redesigns took the predicted failure load from 248 N to 1,295 N.',
      'The real bridge weighed 695 g and held 92 kg in the load test, 132 times its own weight.',
      'I also put the simulator in the browser, with a 3D view, so you can try your own bridge.',
    ],
    figure: { src: '/images/projects/bridge-test.webp', width: 1068, height: 443, alt: 'The purple and white matboard bridge on wooden supports, with a loaded train standing on it', caption: 'Our bridge during the load test.' },
    tools: ['Python', 'NumPy', 'JavaScript', 'Pyodide'],
    links: [['Try the simulator', 'https://civ102-goats-bridge-sim.vercel.app/'], ['Code', 'https://github.com/Car-XY/civ102-goats-bridge-sim']],
  },
  {
    id: 'kera', name: 'Kera', what: 'A hemoglobin estimate from a photo', when: 'October 2026, Hack the Valley 11',
    image: { src: '/images/projects/kera.webp', width: 1400, height: 933, alt: 'Kera: a thumb with its nail framed by the scanner, and a hemoglobin reading' },
    summary: 'Checking hemoglobin usually means a blood test. At a 36‑hour hackathon, our team tried to estimate it from a photo of your fingernails.',
    points: [
      'I trained three neural networks on 42 colour features and averaged their answers.',
      'On 50 patients the model had never seen, it was off by 15.96 g/L on average.',
      'I also built the code that takes a photo from the live app and turns it into a prediction.',
    ],
    note: 'It’s a hackathon prototype, not a medical device.',
    tools: ['Python', 'PyTorch', 'scikit-learn'],
    links: [['Try Kera', 'https://www.keracare.health/'], ['Code', 'https://github.com/OlivierA-Y/kera'], ['Devpost', 'https://devpost.com/software/kera'], ['The study data', 'https://www.nature.com/articles/s41597-024-03895-9']],
  },
];

// Still early, so this says what it is and nothing more.
export const nextProject = {
  id: 'hands', name: 'Robotic hands that learn from people', role: 'A new hardware project',
  summary: 'The goal is a machine learning model that helps a robotic hand learn from human input. A physical demo is coming soon.',
  image: { className: 'drawing', src: '/images/hand-landmarks.svg', width: 693, height: 905, alt: 'A hand as a computer vision model sees it: white lines around the palm and along each finger, with a dot on every joint' },
  points: [],
};

export const podcast = {
  id: 'podcast', name: 'The Fundamental Why', role: 'Co-founder and co-host', when: 'Since March 2025',
  summary: 'A podcast about physics and philosophy. We cold-email researchers and ask them to come on.',
  points: ['7 episodes, 2,100+ subscribers and 14,100+ views so far.', 'Guests include STEM researchers, a nonprofit founder, and physics students from McGill, Waterloo and Alberta.'],
  links: [['Watch on YouTube', links.podcast]],
};

export const road = [
  { when: 'September 2026 to now', title: 'University of Toronto', text: 'B.A.Sc. in Engineering Science, St. George campus. I expect to graduate in 2030.' },
  { when: 'March 2025 to now', title: podcast.name, role: podcast.role, text: podcast.summary, more: podcast.points, links: podcast.links },
  { when: 'September 2024 to June 2026', title: 'Champion Swim School', role: 'Competitive swim instructor', text: 'I taught all four strokes to swimmers aged 6 to 16, six at a time, 9.5 hours a week. I was Instructor of the Month twice, out of 35 instructors.' },
  { when: 'September 2022 to May 2026', title: 'Dr. G.W. Williams Secondary School', text: 'IB Diploma. Aurora, Ontario.' },
];

export const awards = [
  { name: 'University of Toronto Scholar', value: '$10,000', detail: 'Scholarship from U of T, 2026' },
  { name: 'U of T National Book Award', value: '1 of 387', detail: 'The only recipient in my graduating class, for academics and creative thinking, 2026' },
  { name: 'IB Diploma', value: '41 / 45', detail: 'Dr. G.W. Williams Secondary School, 2026' },
  { name: 'Pay It Forward Scholarship', value: 'Top 5', detail: '$1,000 for community leaders in Aurora and Newmarket, 2026' },
  { name: 'DECA business competition', value: '10th of 300+', detail: 'Led a team of three to the international round with a biomass energy concept, 2024' },
];

export const skills = [
  { name: 'Languages', items: ['Python', 'C++', 'JavaScript', 'TypeScript', 'SQL', 'HTML and CSS', 'Java', 'C', 'C#'] },
  { name: 'Machine learning and robotics', items: ['PyTorch', 'scikit-learn', 'NumPy', 'Matplotlib', 'ROS 2', 'PCL', 'Foxglove'] },
  { name: 'Web and apps', items: ['React', 'Next.js', 'Three.js', 'Flask', 'Electron', 'SQLite', 'Tailwind CSS', 'Git'] },
];

// What opens when a visitor clicks a sign on the drive.
export const signDetails = {
  utfr: { colour: 'green', entries: [teams[0]] },
  bluesky: { colour: 'green', entries: [teams[1]] },
  projects: { colour: 'blue', heading: 'Projects', entries: projects },
  podcast: { colour: 'navy', entries: [podcast] },
  construction: { colour: 'orange', heading: 'Cone classifier', entries: [{ id: 'dataset', dataset: true, figure: teams[0].figure }] },
  hands: { colour: 'navy', entries: [nextProject] },
};
