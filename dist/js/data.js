// Programme content (from SPEECH_MENTORSHIP_PLAN.md) and demo seed data.
// Content constants are static; the seed mirrors the future Supabase tables.

export const RUBRIC = [
  { key: 'purpose', label: 'Purpose & audience', desc: 'The message is relevant and the intended takeaway is obvious.' },
  { key: 'structure', label: 'Structure', desc: 'Opening, main points, transitions and conclusion are easy to follow.' },
  { key: 'content', label: 'Content', desc: 'Claims are supported by examples, evidence or stories.' },
  { key: 'voice', label: 'Voice', desc: 'Pace, pauses, volume, articulation and vocal variety support meaning.' },
  { key: 'presence', label: 'Presence', desc: 'Eye contact, posture, facial expression and gestures feel natural.' },
  { key: 'confidence', label: 'Confidence', desc: 'Recovers from mistakes and relies minimally on notes.' },
  { key: 'timing', label: 'Timing', desc: 'The speech finishes within the agreed time.' },
];

// `week` is resolved against the programme length (see stageWeek in app.js).
export const STAGES = [
  { key: 'baseline', label: 'Baseline' },
  { key: 'midpoint', label: 'Midpoint' },
  { key: 'final', label: 'Final' },
];

export const CURRICULUM = [
  {
    week: 1, title: 'Baseline and goals', focus: 'Understand the mentee and establish a starting point.',
    activities: [
      'Discuss the speaking situations that matter: school, work, interviews, leadership, advocacy or ceremonies.',
      'Record an unrehearsed two-minute talk: “An idea I care about.”',
      'Score it together using the rubric.',
      'Agree on two personal goals and one real speaking opportunity to work toward.',
      'Teach the preparation frame: audience, purpose, setting, time and desired action.',
    ],
    practice: 'Record the same talk again after making one structural and one delivery change.',
  },
  {
    week: 2, title: 'Message and structure', focus: 'Make the speech easy to follow.',
    activities: [
      'Write the main message in one sentence.',
      'Build a three-part outline: opening, two or three main points, conclusion.',
      'Practise Problem–Solution–Benefit and What?–So What?–Now What?',
      'Add verbal signposts and transitions.',
    ],
    practice: 'Deliver a three-minute speech from a one-page outline.',
  },
  {
    week: 3, title: 'Openings, closings and stories', focus: 'Earn attention and make the message memorable.',
    activities: [
      'Test openings: a question, short story, vivid scene, surprising fact or direct claim.',
      'Connect each example or story to the main message.',
      'End with a concise summary and a clear final thought or call to action.',
    ],
    practice: 'Record three different openings and two endings; choose the strongest combination.',
  },
  {
    week: 4, title: 'Voice and clarity', focus: 'Use the voice to guide the listener.',
    activities: [
      'Warm up breathing, articulation and projection.',
      'Mark the outline for pauses and words that deserve emphasis.',
      'Practise changing pace, pitch and volume without sounding forced.',
      'Identify recurring fillers and replace them with a silent pause.',
    ],
    practice: 'Deliver one minute three times, changing the vocal intention each time.',
  },
  {
    week: 5, title: 'Presence and connection', focus: 'Communicate with the whole body.',
    activities: [
      'Establish balanced posture and purposeful movement.',
      'Practise sustained eye contact across the room.',
      'Remove distracting habits and use natural gestures.',
      'If slides are needed, make sure they support rather than duplicate the speech.',
    ],
    practice: 'Deliver a three-minute talk standing, without a lectern; review the recording once with the sound off.',
  },
  {
    week: 6, title: 'Confidence and difficult moments', focus: 'Perform reliably under mild pressure.',
    activities: [
      'Identify the specific fear: judgment, forgetting, questions, technology or time.',
      'Create an exposure ladder: solo recording → mentor → small group → intended audience.',
      'Rehearse recovery: pause, breathe, restate the last point, consult the outline, continue.',
      'Answer short questions with: answer, reason, example, conclusion.',
    ],
    practice: 'Deliver the speech to two or three people and collect feedback using the rubric.',
  },
  {
    week: 7, title: 'Full rehearsal and feedback', focus: 'Turn separate skills into one complete performance.',
    activities: [
      'Recreate the final venue and technology as closely as possible.',
      'Record a timed full run.',
      'Feedback order: intended effect, observed evidence, one strength, two highest-impact changes.',
      'Repeat only the sections that need work, then complete one uninterrupted run.',
    ],
    practice: 'Two spaced rehearsals; avoid last-minute over-rehearsing.',
  },
  {
    week: 8, title: 'Final speech and next plan', focus: 'Demonstrate growth and make improvement sustainable.',
    activities: [
      'Deliver and record the final 5–7 minute speech.',
      'Score it with the same baseline rubric.',
      'Compare baseline, midpoint and final evidence.',
      'Celebrate specific improvements, not just the outcome.',
      'Create a 30-day continuation plan with one speaking opportunity per week.',
    ],
    practice: 'Start the 30-day continuation plan.',
  },
];

export const AGENDA = [
  { minutes: 5, title: 'Check-in', detail: 'What happened since the last session?' },
  { minutes: 10, title: 'Review', detail: 'Watch or discuss practice evidence.' },
  { minutes: 10, title: 'Skill lesson', detail: 'Teach one narrow concept.' },
  { minutes: 20, title: 'Deliberate practice', detail: 'Short attempt, feedback, repeat.' },
  { minutes: 10, title: 'Full application', detail: 'Deliver a longer section without interruption.' },
  { minutes: 5, title: 'Commitment', detail: 'Agree on a specific practice task and deadline.' },
];

export const FEEDBACK_RULES = [
  'The mentee states what kind of feedback they want before speaking.',
  'Don’t interrupt a full run unless safety or timing requires it.',
  'Describe observable behaviour, not personality.',
  'Start with what is already working.',
  'Limit corrections to the one or two changes with the greatest impact.',
  'The mentee chooses the wording of their improvement commitment.',
];

export const FEEDBACK_FORMULA = 'When you ___, I noticed ___. It affected the audience by ___. On the next attempt, try ___.';

export const FIRST_QUESTIONS = [
  'Where do you most need to speak well?',
  'Who is usually in your audience?',
  'What do you want listeners to think, feel or do?',
  'What part of speaking feels easiest?',
  'What part creates the most difficulty or anxiety?',
  'What would visible progress look like after eight weeks?',
  'Is there an upcoming speech we should use as the final project?',
];

export const MENTOR_CHECKLIST = [
  'Get consent before recording or sharing any performance.',
  'Prepare the rubric and a timer.',
  'Model the skill briefly instead of explaining it at length.',
  'Keep baseline, midpoint and final recordings or score sheets.',
  'Adapt examples to the mentee’s language, culture, setting and accessibility needs.',
  'If anxiety is severe or persistent, refer to a health professional — this is coaching, not clinical treatment.',
];

export const PRACTICE_KINDS = ['Solo recording', 'Live practice', 'Small-group practice', 'Real speaking opportunity'];
export const RESOURCE_KINDS = ['Guide', 'Template', 'Worksheet', 'Article', 'Video'];

// ---------- Demo seed (dates are relative to today so the demo always looks current) ----------
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const day = (offset) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + offset); return iso(d); };
const ts = (offset) => `${day(offset)}T09:00:00.000Z`;

export function makeSeed() {
  const S = -16; // programme started 16 days ago → week 3
  const scores = (a) => Object.fromEntries(RUBRIC.map((r, i) => [r.key, a[i]]));
  return {
    programme: {
      name: 'Speak with Confidence',
      cohort: 'Cohort 1',
      start_date: day(S),
      weeks: 8,
      frequency: 'Weekly',
      session_minutes: 60,
      practice_target: 2,
      at_risk_days: 14,
      automations: { at_risk: true, reminders: true, pulse: false },
      lead: { id: 'lead', name: 'Ama Mensah', email: 'lead@example.com' },
    },
    participants: [
      { id: 'p-adwoa', name: 'Adwoa Serwaa', email: 'adwoa@example.com', role: 'mentor', focus: 'Executive communication', goal: '', recording_consent: true, status: 'active', joined: day(S - 10), created_at: ts(S - 10) },
      { id: 'p-ben', name: 'Benjamin Tetteh', email: 'ben@example.com', role: 'mentor', focus: 'Storytelling and stage presence', goal: '', recording_consent: true, status: 'active', joined: day(S - 8), created_at: ts(S - 8) },
      { id: 'p-kwame', name: 'Kwame Asante', email: 'kwame@example.com', role: 'mentee', focus: 'Job interviews', goal: 'Present my capstone project at the January review', recording_consent: true, status: 'active', joined: day(S - 6), created_at: ts(S - 6) },
      { id: 'p-daniel', name: 'Daniel Ofori', email: 'daniel@example.com', role: 'mentee', focus: 'Leading team meetings', goal: 'Run the quarterly kickoff without notes', recording_consent: true, status: 'active', joined: day(S - 6), created_at: ts(S - 6) },
      { id: 'p-akosua', name: 'Akosua Nyarko', email: 'akosua@example.com', role: 'mentee', focus: 'Conference talks', goal: '7-minute talk at a regional tech meetup', recording_consent: false, status: 'active', joined: day(S - 4), created_at: ts(S - 4) },
      { id: 'p-esi', name: 'Esi Owusu', email: 'esi@example.com', role: 'mentee', focus: 'Ceremonies', goal: 'Maid-of-honour speech in March', recording_consent: true, status: 'active', joined: day(-2), created_at: ts(-2) },
    ],
    matches: [
      { id: 'm-1', mentor_id: 'p-adwoa', mentee_id: 'p-kwame', start_date: day(S), created_at: ts(S) },
      { id: 'm-2', mentor_id: 'p-adwoa', mentee_id: 'p-daniel', start_date: day(S), created_at: ts(S) },
      { id: 'm-3', mentor_id: 'p-ben', mentee_id: 'p-akosua', start_date: day(S), created_at: ts(S) },
    ],
    sessions: [
      { id: 's-1', match_id: 'm-1', week: 1, date: day(S + 1), time: '10:00', title: 'Baseline and goals', location: '', status: 'completed', agenda_done: [0, 1, 2, 3, 4, 5], notes: 'Baseline recorded. Strong ideas; rushes the opening and closes abruptly.', commitment: 'Re-record the 2-minute talk with a slower first 20 seconds.', created_at: ts(S) },
      { id: 's-2', match_id: 'm-1', week: 2, date: day(S + 8), time: '10:00', title: 'Message and structure', location: '', status: 'completed', agenda_done: [0, 1, 2, 3, 4, 5], notes: 'One-sentence message landed well. Transitions still implicit.', commitment: 'Add a spoken signpost between each main point.', created_at: ts(S + 1) },
      { id: 's-3', match_id: 'm-1', week: 3, date: day(1), time: '10:00', title: 'Openings, closings and stories', location: 'https://meet.example.com/adwoa-kwame', status: 'scheduled', agenda_done: [], notes: '', commitment: '', created_at: ts(S + 8) },
      { id: 's-4', match_id: 'm-2', week: 1, date: day(S + 2), time: '14:30', title: 'Baseline and goals', location: '', status: 'completed', agenda_done: [0, 1, 2, 3, 4, 5], notes: 'Very calm delivery; reads from a full script.', commitment: 'Practise from bullet points only.', created_at: ts(S) },
      { id: 's-5', match_id: 'm-2', week: 2, date: day(S + 9), time: '14:30', title: 'Message and structure', location: '', status: 'completed', agenda_done: [0, 1, 2, 3, 4, 5], notes: 'Used What?–So What?–Now What? well.', commitment: 'Deliver the 3-minute version to a colleague.', created_at: ts(S + 2) },
      { id: 's-6', match_id: 'm-2', week: 3, date: day(-1), time: '14:30', title: 'Openings, closings and stories', location: '', status: 'completed', agenda_done: [0, 1, 2, 3, 4, 5], notes: 'The story opening was by far the strongest. Ending still trails off.', commitment: 'Write and rehearse two closing lines; pick one by Friday.', created_at: ts(S + 9) },
      { id: 's-7', match_id: 'm-2', week: 4, date: day(6), time: '14:30', title: 'Voice and clarity', location: '', status: 'scheduled', agenda_done: [], notes: '', commitment: '', created_at: ts(-1) },
      { id: 's-8', match_id: 'm-3', week: 1, date: day(S + 2), time: '11:00', title: 'Baseline and goals', location: '', status: 'completed', agenda_done: [0, 1, 2, 3, 5], notes: 'Nervous at the start; settled after a minute. Prefers not to be recorded.', commitment: 'Practise live with a friend twice this week.', created_at: ts(S) },
      { id: 's-9', match_id: 'm-3', week: 2, date: day(-3), time: '11:00', title: 'Message and structure', location: '', status: 'scheduled', agenda_done: [], notes: '', commitment: '', created_at: ts(S + 2) },
    ],
    assessments: [
      { id: 'a-1', participant_id: 'p-kwame', stage: 'baseline', date: day(S + 1), scores: scores([2, 2, 3, 2, 2, 1, 3]), notes: 'Good content; nerves show in pace.', assessor_id: 'p-adwoa', created_at: ts(S + 1) },
      { id: 'a-2', participant_id: 'p-daniel', stage: 'baseline', date: day(S + 2), scores: scores([3, 2, 3, 3, 2, 2, 2]), notes: 'Reads from script; runs long.', assessor_id: 'p-adwoa', created_at: ts(S + 2) },
      { id: 'a-3', participant_id: 'p-akosua', stage: 'baseline', date: day(S + 2), scores: scores([2, 3, 2, 2, 3, 2, 2]), notes: 'Clear structure; quiet voice.', assessor_id: 'p-ben', created_at: ts(S + 2) },
    ],
    practice_logs: [
      { id: 'l-1', participant_id: 'p-kwame', date: day(S + 3), kind: 'Solo recording', minutes: 20, recording_url: '', anxiety: 7, fillers: 14, reflection: 'Slower opening helped. Still lots of “um”.', created_at: ts(S + 3) },
      { id: 'l-2', participant_id: 'p-kwame', date: day(S + 5), kind: 'Solo recording', minutes: 15, recording_url: '', anxiety: 6, fillers: 11, reflection: 'Better eye contact with the camera.', created_at: ts(S + 5) },
      { id: 'l-3', participant_id: 'p-kwame', date: day(S + 10), kind: 'Live practice', minutes: 20, recording_url: '', anxiety: 6, fillers: 9, reflection: 'Signposts made it easier to remember the order.', created_at: ts(S + 10) },
      { id: 'l-4', participant_id: 'p-kwame', date: day(-1), kind: 'Solo recording', minutes: 18, recording_url: '', anxiety: 5, fillers: 7, reflection: 'Tried a question as an opener — felt natural.', created_at: ts(-1) },
      { id: 'l-5', participant_id: 'p-daniel', date: day(S + 3), kind: 'Solo recording', minutes: 20, recording_url: '', anxiety: 5, fillers: 9, reflection: 'Hard to let go of the script.', created_at: ts(S + 3) },
      { id: 'l-6', participant_id: 'p-daniel', date: day(S + 5), kind: 'Live practice', minutes: 15, recording_url: '', anxiety: 5, fillers: 8, reflection: 'Bullets only — lost my place once but recovered.', created_at: ts(S + 5) },
      { id: 'l-7', participant_id: 'p-daniel', date: day(S + 11), kind: 'Small-group practice', minutes: 20, recording_url: '', anxiety: 4, fillers: 6, reflection: 'Colleagues said the structure was clear.', created_at: ts(S + 11) },
      { id: 'l-8', participant_id: 'p-daniel', date: day(S + 12), kind: 'Solo recording', minutes: 15, recording_url: '', anxiety: 4, fillers: 5, reflection: 'Timed run: 3:10.', created_at: ts(S + 12) },
      { id: 'l-9', participant_id: 'p-daniel', date: day(-2), kind: 'Solo recording', minutes: 20, recording_url: '', anxiety: 4, fillers: 5, reflection: 'Three openings recorded; the story one wins.', created_at: ts(-2) },
      { id: 'l-10', participant_id: 'p-daniel', date: day(0), kind: 'Solo recording', minutes: 15, recording_url: '', anxiety: 3, fillers: 4, reflection: 'Working on the closing line.', created_at: ts(0) },
      { id: 'l-11', participant_id: 'p-akosua', date: day(S + 4), kind: 'Live practice', minutes: 20, recording_url: '', anxiety: 8, fillers: 12, reflection: 'Practised with my sister. Voice still quiet.', created_at: ts(S + 4) },
    ],
    resources: [
      { id: 'r-1', title: 'Speech rubric (1–5)', kind: 'Worksheet', week: 1, url: '', description: 'Seven areas scored at baseline, midpoint and final: purpose, structure, content, voice, presence, confidence, timing.', created_at: ts(S - 10) },
      { id: 'r-2', title: 'Preparation frame', kind: 'Template', week: 1, url: '', description: 'Audience · purpose · setting · time · desired action. Fill it in before writing anything.', created_at: ts(S - 10) },
      { id: 'r-3', title: 'Two reliable structures', kind: 'Guide', week: 2, url: '', description: 'Problem–Solution–Benefit and What?–So What?–Now What? with worked examples.', created_at: ts(S - 10) },
      { id: 'r-4', title: 'How to write and deliver a speech', kind: 'Article', week: 2, url: 'https://www.toastmasters.org/resources/public-speaking-tips/How-to-Write-and-Deliver-a-Speech', description: 'Toastmasters’ step-by-step guide from idea to delivery.', created_at: ts(S - 10) },
      { id: 'r-5', title: 'Introduction to oral communication', kind: 'Article', week: 4, url: 'https://catalyst.harvard.edu/writing-communication-center/deliver-authentically/introduction-to-oral-communication/', description: 'Harvard Catalyst on voice, clarity and audience awareness.', created_at: ts(S - 10) },
      { id: 'r-6', title: 'Managing public-speaking fear', kind: 'Article', week: 6, url: 'https://www.apa.org/monitor/2017/02/tips-sidebar', description: 'American Psychological Association tips for speaking anxiety.', created_at: ts(S - 10) },
    ],
  };
}
