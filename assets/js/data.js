const shots = (dir, alts) => alts.map((alt, i) => ({ src: `assets/img/${dir}/${i + 1}.webp`, alt }));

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
    shots: shots('ondemand-store', [
      'OnDemand sign-in screen',
      'OnDemand chat: what would you like to build?',
      'OnDemand home with analytics and new chat',
      'OnDemand agent marketplace',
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
