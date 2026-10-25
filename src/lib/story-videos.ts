// Animated story videos for the AI class (HyperFrames compositions in videos/<id>/, rendered on GitHub
// Actions by .github/workflows/story-video.yml): what Almo says in each, in order. The lines are fixed
// so they are recorded like the class's (src/lib/class-lines.ts); the voice sets each scene's timing.

export type StoryVideo = { id: string; part: number; title: string; lines: string[] };

export const STORY_VIDEOS: StoryVideo[] = [
  {
    id: 'fractions-part-1',
    part: 0, // the lesson plan's first part: "Parts of the same whole"
    title: "Riya's two chocolates",
    lines: [
      "Riya's brother says half is always bigger than a third. Is that true? Let us check!",
      'Here is a big chocolate bar. We cut it into three equal parts. This is one third.',
      'Here is a small bar. We cut it into two equal parts. This is one half.',
      'Look! One third of the big bar is bigger than half of the small bar!',
      'But that is not fair. Let us take two bars of the same size.',
      'Cut one into halves and one into thirds. Now the half is bigger!',
      'So remember: we compare fractions only when the wholes are the same.',
    ],
  },
];

/** The story video for a lesson part, if it has one. */
export const storyFor = (part: number) => STORY_VIDEOS.find((v) => v.part === part);
