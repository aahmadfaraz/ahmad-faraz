const shots = (dir, alts) => alts.map((alt, i) => ({ src: new URL(`../img/${dir}/${i + 1}.webp`, import.meta.url).href, alt }));

export const GALLERIES = {
  schoolhack: {
    label: 'School Hack app screens',
    ratio: 2622 / 1206,
    shots: shots('schoolhack', [
      'School Hack chat home: Andy, the in-app AI study companion',
      'Andy explaining photosynthesis in simple terms',
      'Quiz: multiple choice, fill in the blanks, short answer and multiplayer Game Room',
      'Talk to Andy: a live voice session',
      'Smart Tools: Knowledge, AI Recorder, Quiz, Flashcards, Podcasts, Notes and Drawing',
      'Game Room: play a live quiz battle with friends',
      'Flashcards with learning progress',
    ]),
  },
  ondemand: {
    label: 'OnDemand app screens',
    ratio: 2622 / 1206,
    shots: shots('ondemand', [
      'OnDemand home: what would you like to build, with chats, projects, knowledge, artifacts, workflows and marketplace',
      'OnDemand chat: one prompt to clear your inbox',
      'Reasoning effort control: low, medium, high',
      'A streamed answer with a generated budget chart',
      'Model picker: Gemini, Grok, Claude, GPT and DeepSeek models',
      'Marketplace connectors: Vercel, Notion, Hugging Face, X, LinkedIn, Zoho Calendar',
      'OnDemand home in Arabic, right to left',
    ]),
  },
  paraiso: {
    label: 'Paraiso app screens',
    shots: shots('paraiso', ['Paraiso splash screen', 'Paraiso sign-in screen in French', 'Paraiso orders list']),
  },
  eduverse: {
    label: 'Eduverse app screens',
    shots: shots('eduverse', ['Eduverse onboarding', 'Eduverse home with teachers and courses', 'Eduverse course list', 'Eduverse course detail', 'Eduverse notifications', 'Eduverse profile']),
  },
  truedar: {
    label: 'TrueDar app screens',
    shots: shots('truedar', ['TrueDar splash screen', 'TrueDar onboarding: find the best place', 'TrueDar home', 'TrueDar real estate news', 'TrueDar memberships']),
  },
};
