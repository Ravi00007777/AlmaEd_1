// Animated story videos for the AI class (HyperFrames compositions in videos/<id>/, rendered on GitHub
// Actions by .github/workflows/story-video.yml): what Almo says in each, in order. The lines are fixed
// so they are recorded like the class's (src/lib/class-lines.ts); the voice sets each scene's timing.

// `part`: the lesson part it plays in; none for a video that is not in the class (the product demo).
export type StoryVideo = { id: string; part?: number; title: string; lines: string[] };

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
  {
    // Almo's Big Day at Home, room 1 (src/lib/big-day.ts): the hook before Fair Share Cutter. It ends on
    // Almo's question; the child answers in the app. Chhotu speaks in bubbles.
    id: 'big-day-1',
    title: 'Tiffin Trouble',
    lines: [
      'Hello! Is this really your house? It smells so good!',
      'Mummy left us a note. Dadi is coming tonight, and we are the helpers!',
      'One big paratha, hot and ready, for Chhotu and me. Watch me share it!',
      'There! Two halves. One for Chhotu, one for me.',
      'Hmm, they look the same to me. What do you think?',
    ],
  },
  {
    // Room 2: the spare bedroom at 10 am; the hook ends on Almo's question about the quilt's patches.
    id: 'big-day-2',
    title: "Dadi's Quilt",
    lines: [
      'Good morning, spare bedroom! This is where Dadi will sleep tonight.',
      "Oh no! Dadi's old quilt has lost all its colours.",
      'Mummy says Dadi loves yellow. We can colour some patches for her!',
      'Let me count the patches. One, two, three, four, five, six, seven, eight!',
      "Dadi's quilt has eight patches. Are all the patches the same size?",
    ],
  },
  {
    // Room 3: the terrace at 11 am; the hook ends on Almo's question about three fourths of the way.
    id: 'big-day-3',
    title: 'The Clothesline',
    lines: [
      'Up on the terrace! The sun is shining, and the clothesline is ready.',
      "Dadi's shawl is washed. We must hang it in the sun.",
      'But look! The water tank makes a big shadow at this end.',
      'Three fourths of the way? Hmm. The line has four equal gaps.',
      'Chhotu says three fourths of the way along. Is that near the start, or near the end?',
    ],
  },
  {
    // Room 4: the kitchen at 1 pm; the hook ends on Almo's question about the two pizzas.
    id: 'big-day-4',
    title: 'Pizza Twins',
    lines: [
      'Lunch time! Papa brought two big pizzas.',
      'Chhotu cut his pizza into four slices, and ate two.',
      'I cut mine into eight slices, and ate four. Yum!',
      'Now Chhotu says I ate more. Did I?',
      'Papa brought two pizzas. Are the two pizzas the same size?',
    ],
  },
  {
    // Room 5: the dining table at 3 pm; the hook ends on Almo's question about the two glasses of lassi.
    id: 'big-day-5',
    title: 'Sip Showdown',
    lines: [
      'Lassi time! Mummy made sweet, cold lassi.',
      'She poured it into two glasses, exactly the same size.',
      'Chhotu says he has more. But I think I have more!',
      "Chhotu's glass is three fourths full. Mine is five eighths full. Which glass looks fuller?",
    ],
  },
  {
    // Room 6: the living room at 4:30 pm; the hook ends on Almo's question about one mattress.
    id: 'big-day-6',
    title: 'Guest Beds',
    lines: [
      'Big news! Dadi is bringing seven cousins with her.',
      'Papa pushed the sofa aside. Now we need beds on the floor!',
      'Each mattress sleeps four children. Snug and cosy!',
      'Seven cousins are coming, and each mattress sleeps four children. Is one mattress enough?',
    ],
  },
  {
    // Room 7: the kitchen at 5:30 pm; the hook ends on Almo's question about the one fourth scoop.
    id: 'big-day-7',
    title: "Dadi's Halwa",
    lines: [
      "Halwa time! Mummy found Dadi's old recipe card.",
      'Suji, sugar, ghee, and a big pan. This is going to smell so good!',
      'But oh no. The half cup is missing! I only have these small scoops.',
      'The recipe says half a cup of suji, but I only have a one fourth scoop. Can I still measure half a cup?',
    ],
  },
  {
    // Room 8: the balcony at 6:30 pm; the hook ends on Almo's question about four equal rows.
    id: 'big-day-8',
    title: 'The Balcony Garden',
    lines: [
      "Dadi's balcony garden! The tulsi, the roses, the marigolds.",
      'The sun is going down, and the plants are thirsty.',
      'Mummy says water three fourths of the pots before dark. Let me count them. Twenty pots!',
      'Dadi has twenty pots. Can we put them in four equal rows?',
    ],
  },
  {
    // Room 9: the whole house at 7:30 pm; the bell rings early, and Almo's own notes have mistakes.
    id: 'big-day-9',
    title: 'Dadi Arrives',
    lines: [
      'Ding dong! The doorbell! Dadi is here, early!',
      'Every room is ready. The kitchen, the quilt, the terrace, the beds, the garden!',
      'But wait. I left sticky notes in every room. Let me read them again. Uh oh!',
      'Dadi is at the door! But my sticky notes around the house have mistakes. Will you help me fix them first?',
    ],
  },
  {
    id: 'almaed-demo',
    title: 'AlmaEd in one minute',
    lines: [
      'Hi! I am Almo, the AI maths teacher at AlmaEd.',
      'Most children in India learn on a phone, in their own language, with no tutor at home.',
      'So my class feels like a video call. I explain step by step, and I answer doubts out loud.',
      'Every few minutes, we stop and play. Cut the pizza into eight equal slices, and serve three.',
      'Stuck on homework? Snap your notebook. I circle the first mistake, and show the fix.',
      'I teach in English, Hindi and Hinglish.',
      'A quick check before and after each class shows what the child really learned.',
      'And when a child needs more, a real IIT mentor joins live.',
      'AlmaEd. Try it free for seven days.',
    ],
  },
  {
    // The YC demo (videos/almaed-yc): one evening with Riya, Class 5. Between these lines the video plays
    // the app's own recorded lines (the stored "equivalent fractions" doubt answer, Pizza Party's round).
    id: 'almaed-yc',
    title: 'AlmaEd: one evening with Riya',
    lines: [
      'Six forty in the evening. Riya is in class five, and her fractions homework makes no sense.',
      'There is no tutor at home. So she joins my class. It feels like a video call.',
      'She raises her hand, and asks her doubt out loud.',
      'In English, Hindi or Hinglish. Then we play, so it sticks.',
      'And my Big Day at Home. Nine rooms, one fraction job in each, before Dadi arrives at seven.',
      'Every tap is a quiet check. Her parents get a weekly note on what she really learned.',
      'AlmaEd. A patient AI teacher for every child in India.',
    ],
  },
];

/** The story video for a lesson part, if it has one. */
export const storyFor = (part: number) => STORY_VIDEOS.find((v) => v.part === part);
