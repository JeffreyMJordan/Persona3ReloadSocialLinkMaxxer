// Best choices, stored as [option number, text, points, why it matters if not for points].
// Options are numbered from the top. Questions where every option is equal are left out.
import type { LinkId } from './rules.ts';

export type Choice = [option: number, text: string, points: number, why?: string];

/** LINK_ANSWERS[link][rank you hold when the scene starts] = questions, each with its best choices. */
export const LINK_ANSWERS: Partial<Record<LinkId, Record<number, Choice[][]>>> = {
  magician: {
    1: [
      [
        [2, 'No way', 5],
        [3, "That's a secret", 5],
      ],
      [
        [1, "I'm into older women, too", 5],
        [3, 'I like them all!', 5],
      ],
    ],
    2: [[[3, 'What, of life?', 15]], [[2, 'Good luck!', 5]]],
    3: [[[1, 'Good luck!', 15]]],
    4: [[[2, 'Okay...', 15]]],
    5: [[[1, "I've got plans already", 15]]],
    6: [[[1, 'What happened?', 5]], [[3, 'Bride-To-Be?', 5]], [[1, 'Congrats!', 5]]],
    7: [
      [[2, 'Are you in trouble?', 15]],
      [
        [1, 'You should go with her', 5],
        [2, 'You two should talk it out', 5],
      ],
    ],
    8: [[[2, 'Let me handle this!', 15]]],
    9: [
      [[1, '......', 5]],
      [
        [2, "You've got this!", 15],
        [3, 'Want me to find you a girl?', 15],
      ],
    ],
  },
  chariot: {
    0: [
      [[1, 'I think I will', 0, 'invites Yuko, which starts her link']],
      [[1, 'Wanna walk home together?', 0, 'invites Yuko, which starts her link']],
    ],
    1: [
      [[2, 'Toughen up!', 5]],
      [[1, 'I think I will', 0, 'invites Yuko, which starts her link']],
      [[1, 'Wanna walk home together?', 0, 'invites Yuko, which starts her link']],
    ],
    2: [[[2, 'Are you going to be okay?', 5]], [[1, 'Will it heal?', 5]]],
    3: [[[2, 'That really sucks', 15]]],
    4: [[[1, 'Back from the hospital?', 5]], [[1, 'Take my shoulder!', 15]]],
    5: [[[2, 'Show some guts, man!', 5]], [[2, 'Why go so far?', 5]], [[2, 'What about your knee?', 5]]],
    6: [[[1, "How's your knee?", 5]], [[1, 'You need to get tougher!', 15]]],
    7: [[[2, '......', 5]]],
    8: [[[1, "I don't mind at all", 15]]],
    9: [
      [[1, 'What about the big meet?', 15]],
      [
        [1, "You've got this!", 5],
        [2, "You've really grown up", 5],
      ],
    ],
  },
  strength: {
    1: [[[1, 'What happened?', 15]], [[2, "It wasn't your fault", 5]], [[1, "That's true", 15]]],
    2: [[[2, "Don't worry about it", 5]], [[2, "I don't mind", 5, 'keeps this a friendship']]],
    3: [[[1, 'Sure thing', 5]]],
    4: [
      [[3, "It's because you teach so well", 10]],
      [[1, "You shouldn't change it", 5, 'keeps this a friendship']],
    ],
    5: [
      [
        [1, 'You guys got this', 5],
        [2, 'Show some guts!', 5],
      ],
      [[2, 'As long as we believe in them', 5]],
    ],
    6: [
      [
        [2, "It's embarassing", 0, 'keeps this a friendship'],
        [3, "They're just joking", 0, 'keeps this a friendship'],
      ],
      [[2, 'Are you relieved?', 5]],
      [[1, "Let's do it", 15]],
    ],
    7: [
      [
        [1, 'The cute one', 5],
        [2, 'The reasonable one', 5],
      ],
    ],
    8: [[[2, 'An instructor?', 15]], [[1, 'Thanks', 5]]],
    9: [
      [[2, 'Want me to carry it?', 5]],
      [[1, "That's just how fulfilling it was", 5]],
      [
        [2, "Where's yours?", 5],
        [3, "I'm honored", 5],
      ],
      [[1, 'If the opportunity arises', 5]],
    ],
  },
  hierophant: {
    1: [[[1, '(your own name)', 5]], [[1, 'Thank you', 15]]],
    2: [[[1, 'Looking for something?', 5]], [[2, 'Can I help?', 15]]],
    3: [
      [
        [1, 'I should go too', 15],
        [2, "I'll wait here", 15],
      ],
      [[2, "I'm worried", 5]],
    ],
    4: [
      [[1, "I wouldn't worry about it", 5]],
      [
        [1, 'Cheer up', 5],
        [2, "It'll be okay", 5],
      ],
    ],
    5: [[[2, "Please don't fight", 15]]],
    6: [
      [[1, 'What happened?', 5]],
      [[2, "That's great", 5]],
      [
        [1, 'No', 5],
        [2, "That's right", 5],
        [3, 'What are you talking about?', 5],
      ],
    ],
    7: [
      [
        [1, 'A petitioner?', 5],
        [2, 'A fan of yours?', 5],
      ],
      [
        [1, "Sure, let's go", 15],
        [2, 'Right now?', 15],
      ],
    ],
    8: [
      [
        [1, 'What does the letter say?', 5],
        [2, 'Why a letter?', 5],
      ],
    ],
    9: [[[1, 'But... why?', 15]]],
  },
  emperor: {
    1: [[[2, 'Sounds like nonsense', 15]]],
    2: [
      [
        [1, 'What happened?', 5],
        [2, 'No need to fight', 5],
      ],
    ],
    3: [[[2, "Looks like you're hard at work", 15]]],
    4: [[[1, "They're the worst", 15]]],
    5: [[[1, 'But I just got here…', 15]]],
    6: [[[2, 'It seems too harsh', 15]]],
    7: [[[1, "It wasn't me", 15]]],
    8: [
      [
        [1, "Don't blame yourself", 15],
        [2, 'What matters is you realized it', 15],
      ],
    ],
    9: [
      [[1, 'Not too shabby', 15]],
      [
        [1, "I'll cherish it", 15],
        [2, "I guess I'll take it", 15],
      ],
    ],
  },
  hermit: {
    1: [[[1, 'Of course', 15]], [[2, 'Sunshine is overrated', 5]]],
    2: [[[1, 'Oh really? o_O', 5]], [[1, "You don't like your job?", 15]]],
    3: [[[3, "Let's plan our wedding, then", 15]]],
    4: [
      [
        [1, "Who's Mr. E?", 5],
        [3, 'Do you mean S.O.B.?', 5],
      ],
      [
        [1, 'A drunken master?', 5],
        [3, 'Are you a teacher?', 5],
      ],
    ],
    5: [[[2, 'What bastard?', 15]]],
    6: [
      [[3, 'Well, yeah', 15]],
      [
        [1, 'She, um… what?', 5],
        [2, 'Calm down', 5],
      ],
    ],
    7: [[[2, 'Hurry up and tell me', 15]], [[1, 'What is he like?', 5]]],
    8: [[[2, 'No way!', 5]], [[1, 'What are you planning?', 5]]],
    9: [[[2, 'Oh, no worries', 5]], [[2, "Is that why you're sorry?", 5]], [[2, "I'll miss you", 15]]],
  },
  justice: {
    1: [
      [[1, "Don't worry about it", 15]],
      [
        [1, 'I read the classics', 5],
        [2, 'I read manga', 5],
      ],
      [[1, "I'm having fun", 5]],
    ],
    2: [[[1, 'They have no shame', 5]], [[1, 'I agree', 5]]],
    3: [[[2, "I'm here for you", 15]]],
    4: [
      [[1, "I'm all ears", 10]],
      [[2, "You're jumping to conclusions", 5, 'keeps this a friendship']],
      [[1, 'Happy to help', 10]],
    ],
    5: [[[1, 'Is it good?', 15]], [[2, 'What do you mean?', 5]]],
    6: [[[2, "It's gotta be a misunderstanding", 5]], [[2, 'We have to do something...', 5]]],
    7: [[[2, "I know you're innocent", 5]]],
    8: [
      [[1, "Don't worry, she'll help us", 5]],
      [
        [1, 'Chihiro is innocent', 5],
        [2, 'You need to tell her yourself', 5],
      ],
      [[1, 'I saw the whole thing', 5]],
    ],
    9: [
      [
        [1, 'You can do it', 10],
        [2, 'I believe in you, Chihiro', 10],
      ],
    ],
  },
  hangedMan: {
    1: [[[1, "Sure, let's go", 15]]],
    2: [[[3, "Don't worry, he'll be there", 15]]],
    3: [
      [
        [1, "That's great news!", 15],
        [2, 'Of course they care', 15],
      ],
    ],
    4: [[[1, "That's awful", 15]], [[2, 'They would never', 5]]],
    5: [
      [
        [2, 'Calm down', 5],
        [3, "It's up to you", 5],
      ],
      [[1, 'That should be enough', 15]],
    ],
    7: [[[1, 'Hamburgers', 5]], [[1, "You're a good girl", 15]], [[1, 'Your dad', 15]]],
    8: [[[1, 'Friends forever', 15]]],
    9: [[[1, "I'm sure you will", 15]], [[1, 'Sure', 15]]],
  },
  temperance: {
    1: [
      [
        [1, "Sure, let's go", 5],
        [2, 'You like sweets?', 5],
        [3, "There's nothing to show", 5],
      ],
      [[1, 'I totally agree', 15]],
    ],
    2: [
      [
        [1, 'I can do better', 5],
        [2, 'Thanks', 5],
      ],
      [[3, 'How about a kimono?', 15]],
    ],
    3: [[[3, 'Are you alright?', 15]]],
    4: [[[1, 'Sure', 5]], [[2, 'Just stay in Japan!', 5]]],
    5: [
      [[2, 'Why not take a break?', 5]],
      [
        [1, "Let's do it", 5],
        [2, 'Just one minute...', 5],
      ],
      [[1, 'I have your back!', 15]],
    ],
    6: [[[2, "That's a great idea", 15]]],
    7: [[[2, "He'll definitely agree!", 15]]],
    8: [[[2, "Aren't you homesick?", 15]]],
    9: [
      [
        [1, 'How does it look?', 15],
        [2, 'Great work!', 15],
      ],
      [
        [1, "I'll be waiting for you", 15],
        [2, 'Good luck out there', 15],
      ],
    ],
  },
  moon: {
    1: [[[1, 'Sure, why not', 15]]],
    2: [[[2, 'The Gourmet King', 15]]],
    3: [[[2, 'Are you feeling sick?', 15]]],
    4: [[[1, "That's right", 15]]],
    5: [[[3, 'Are you sick?', 15]]],
    6: [[[3, 'The world is ending?', 15]]],
    7: [[[2, "No, you're not", 15]]],
    9: [
      [
        [1, 'Just be yourself', 15],
        [2, "You're irreplaceable", 15],
      ],
    ],
  },
  fortune: {
    2: [[[1, "You've got talent", 15]]],
    3: [
      [
        [1, "You're quitting art club?", 5],
        [2, "You're pulling out of the contest?", 5],
      ],
      [[1, "Complaining to me won't help you", 15]],
    ],
    4: [
      [
        [1, 'You should tell your dad!', 15],
        [2, "Now you don't have to quit", 15],
      ],
    ],
    5: [[[2, "It's your choice now", 15]]],
    6: [[[1, 'Do you want to be a doctor?', 15]]],
    7: [[[1, "It's okay, I'm fine", 15]]],
    8: [[[1, "You can't go!", 15]]],
    9: [[[1, 'I understand', 15]], [[1, 'Not at all', 15]]],
  },
  priestess: {
    1: [[[1, 'Sure', 15]], [[1, 'Sure thing', 15]]],
    2: [[[1, 'Just a dash or two', 15]], [[1, 'Just take it slow', 15]]],
    3: [[[3, "You're a hard worker", 5]], [[1, "That's not true", 15]]],
    4: [
      [[2, 'You did a great job', 15]],
      [[1, "I'm glad I could help", 5]],
      [[3, 'Can you make more sometime?', 15]],
    ],
    5: [[[1, 'Of course', 15]], [[1, "That's the spirit", 15]]],
    6: [[[3, "That's messed up", 5]], [[2, "That's probably it", 0, 'keeps this a friendship']]],
    7: [
      [[3, "I'll eat your ramen for you", 5]],
      [
        [1, "I think it'd be fine", 5],
        [2, "You're worrying too much", 5],
      ],
    ],
    8: [[[1, 'Of course', 5]], [[1, 'Sure thing', 10]]],
    9: [[[1, 'I love them!', 15]]],
  },
  tower: {
    1: [[[2, 'None of your business', 15]], [[1, 'How should I address you?', 5]]],
    2: [[[2, "I don't have any friends", 15]]],
    3: [[[1, 'Yeah, that might look cool', 15]]],
    4: [[[1, 'I have enough', 5]], [[2, 'No', 15]]],
    5: [[[2, 'You should go home', 15]], [[2, 'Do you have any coworkers?', 5]]],
    6: [[[2, "You probably shouldn't...", 15]]],
    7: [
      [[1, 'Dad?', 15]],
      [
        [1, 'I was with a friend', 5],
        [3, 'None of your business', 5],
      ],
      [[2, 'Are you running away?', 5]],
    ],
    8: [
      [
        [1, 'Why not take a break?', 5],
        [2, 'Poor men know no leisure', 5],
      ],
      [
        [1, 'Hang in there', 5],
        [2, 'Time to retire?', 5],
      ],
      [
        [1, "What's this about?", 5],
        [2, "I don't really care", 5],
      ],
    ],
    9: [
      [
        [1, "That's awesome", 15],
        [2, "It's missing something", 15],
      ],
    ],
  },
  star: {
    1: [[[2, 'Sounds like a lot of pressure', 5]], [[2, 'Myself', 15]]],
    2: [
      [
        [1, 'For your teammates?', 5],
        [2, 'Who\'s "them"?', 5],
      ],
      [
        [1, 'Sounds like fun', 5],
        [2, 'That sounds rough', 5],
      ],
    ],
    3: [
      [
        [1, 'What are you doing?', 5],
        [2, 'Slow down and savor it', 5],
      ],
      [[1, 'That would be amazing!', 5]],
      [[2, 'Yeah, I bet it would', 5]],
    ],
    4: [[[2, 'Are you okay?', 5]], [[2, "I'll come back here with you", 5]]],
    5: [[[2, "Don't worry, it's okay", 15]]],
    6: [
      [[2, "It's no problem at all", 5]],
      [
        [1, 'Sounds pretty rough', 5],
        [2, 'Stop whining and do it! ', 5],
      ],
      [[2, "Don't give up yet", 15]],
    ],
    7: [
      [[1, 'Do it!', 15]],
      [
        [1, 'It sure was', 5],
        [2, "Don't sweat it", 5],
      ],
    ],
    8: [
      [[1, 'Did you win?', 5]],
      [[2, 'Congrats, man!', 5]],
      [
        [1, 'What will you do now?', 5],
        [2, 'Will you quit running?', 5],
      ],
      [[1, 'Thanks!', 5]],
    ],
    9: [[[2, "You're leaving today?", 15]]],
  },
  lovers: {
    1: [[[1, 'Cute pink', 15]], [[1, "That's mean", 5]]],
    3: [[[3, 'Are you okay?', 15]]],
    4: [[[2, 'Her friend', 0, 'keeps this a friendship']], [[1, "I'm sorry", 15]]],
    5: [[[2, 'Anytime', 15]], [[1, "I wouldn't mind", 5]]],
    6: [
      [
        [1, 'Sounds good', 15],
        [3, "Let's go just the two of us", 15],
      ],
    ],
    7: [[[1, 'Alright', 15]]],
    8: [[[2, '....', 15]], [[2, "You're a precious friend", 0, 'keeps this a friendship']]],
    9: [[[1, "That's a relief", 5]], [[1, "I'll go", 10]]],
  },
  empress: {
    1: [
      [
        [1, 'Is this your first time?', 5],
        [2, 'Do you know how to eat it?', 5],
      ],
    ],
    2: [
      [[2, 'Why not give it a try?', 5]],
      [[2, 'Are you happy?', 15]],
      [
        [1, "Maybe you're in love", 5],
        [2, "Maybe you're anxious", 5],
      ],
      [[2, 'I heard nothing', 5]],
    ],
    3: [[[2, 'Did something happen?', 5]], [[1, "It's all for love", 15]]],
    4: [[[2, 'Glad you enjoyed it', 15]], [[1, 'A motorcycle?', 15]], [[2, "Let's go for a ride", 15]]],
    5: [
      [
        [1, 'Looking for something specific?', 5],
        [2, 'Need some help?', 5],
      ],
      [[2, "I didn't know...", 5]],
      [[3, "I'll do something about it", 15]],
    ],
    6: [[[1, "I don't mind at all", 15]]],
    7: [
      [
        [1, 'Vent all you want', 5],
        [2, "This isn't like you", 5],
      ],
      [[2, "It's not meant to be", 0, 'keeps this a friendship']],
      [[2, "Don't insult her father!", 15]],
      [[1, "Don't give in", 15]],
      [[2, 'You were awesome', 15]],
    ],
    8: [[[1, "That's a relief", 15]]],
    9: [
      [
        [1, 'Impressive', 5],
        [2, 'Looks like fun', 5],
      ],
      [[1, 'Great idea', 10]],
    ],
  },
  aeon: {
    1: [[[1, 'I like it here', 15]]],
    2: [[[2, "That's not true", 5]]],
    3: [[[1, 'All right', 15]]],
    4: [[[1, 'You might be right', 15]]],
    5: [
      [
        [2, "No, you didn't", 15],
        [3, 'He thought I was your boyfriend', 15],
      ],
    ],
    7: [[[2, "I'm doing it now", 15]], [[2, "Because we're friends", 0, 'keeps this a friendship']]],
    8: [[[1, "You're right", 15]]],
  },
};

/** Teacher questions and exams by date: [option number, text]. */
export const CLASS_ANSWERS: Record<string, [option: number, text: string]> = {
  '2009-04-08': [3, 'Vivid carp streamers'],
  '2009-04-18': [2, 'Middens'],
  '2009-04-27': [1, 'A'],
  '2009-05-06': [1, 'A pantograph'],
  '2009-05-13': [2, 'The pendulum'],
  '2009-05-15': [2, 'May blues'],
  '2009-05-19': [1, 'May blues'],
  '2009-05-20': [3, 'A pendulum'],
  '2009-05-21': [2, 'Electricity'],
  '2009-05-22': [1, 'Jomon'],
  '2009-06-15': [1, 'Keen eye'],
  '2009-06-17': [3, 'Shamanism'],
  '2009-06-22': [3, 'Witch of Agnesi'],
  '2009-06-25': [2, 'The flutter effect'],
  '2009-06-29': [1, 'Dowsing'],
  '2009-07-03': [3, 'About romance'],
  '2009-07-08': [2, 'Between "time" and "it\'s."'],
  '2009-07-09': [3, 'Social Disparity'],
  '2009-07-10': [3, 'Kabbalah'],
  '2009-07-11': [1, 'The katana'],
  '2009-07-14': [2, 'Dowsing'],
  '2009-07-15': [3, 'An error in translation'],
  '2009-07-16': [1, 'Taira no Masakado'],
  '2009-07-17': [2, 'Comma splice'],
  '2009-09-01': [2, 'Resistance'],
  '2009-09-10': [3, 'To reveal a secret'],
  '2009-09-11': [3, 'The Hermetica'],
  '2009-09-14': [1, 'Their soulmate'],
  '2009-09-26': [3, 'Tetractys'],
  '2009-10-07': [2, 'Dopamine'],
  '2009-10-10': [2, 'Helena Blavatsky'],
  '2009-10-13': [3, 'Addiction'],
  '2009-10-14': [1, 'Pythagoras'],
  '2009-10-15': [3, 'Superconductivity'],
  '2009-10-16': [3, 'To reveal a secret'],
  '2009-10-19': [2, 'India'],
  '2009-10-22': [3, 'Venus'],
  '2009-10-26': [2, 'Izumo'],
  '2009-10-30': [1, 'Beta-amylase'],
  '2009-11-07': [1, 'The Upanishads'],
  '2009-11-12': [1, 'Her favorite time in winter'],
  '2009-11-30': [1, 'The cherry blossom'],
  '2009-12-07': [1, 'The ozone layer'],
  '2009-12-09': [2, 'Kido'],
  '2009-12-11': [2, 'Lives'],
  '2009-12-14': [1, 'The number zero'],
  '2009-12-15': [2, 'Maltose'],
  '2009-12-16': [3, 'Venus'],
  '2009-12-17': [4, 'Murasaki-no-Ue'],
  '2009-12-18': [4, 'Geeses'],
  '2009-12-22': [1, 'Euphoria'],
  '2010-01-08': [3, 'The underworld'],
  '2010-01-18': [2, 'Circe'],
};
