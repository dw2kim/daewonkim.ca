// The projects shown as nodes on the orbit map. Add a project by adding an entry here; its year picks the ring.
import type { BlockId, Kind, LayerId } from './blocks';

export type Project = {
  name: string;
  kind: Kind;         // lab: system-design lab (segmented ring node) · app: shipped mobile app (icon node) · library: open source
  status: 'live' | 'archived' | 'draft';  // archived: still available, no longer maintained
  year: number;       // which orbit ring the project sits on: the year it shipped or started
  desc: string;
  layers: LayerId[];  // stack layers it spans: drives the Mobile / Frontend / Backend filter
  blocks: BlockId[];  // building blocks it uses; colours the node ring and drives the block filter
  stats?: string[];   // proof points, shown in the detail view
  icon?: string;      // app icon, served from /public
  url?: string;       // live web demo
  repo?: string;      // public source code
  ios?: string; android?: string; nuget?: string;
  stack: { name: string; role: string; block?: BlockId }[];  // role: what the tool does here; block groups it under "How it's built"
  tags: string[];     // ideas, shown in the detail view and orbiting the open project
};

export const PROJECTS: Project[] = [
  {
    name: 'ChatGPT lab',
    kind: 'lab',
    status: 'live',
    year: 2026,
    url: 'https://chatgpt-lab-web.vercel.app',
    repo: 'https://github.com/dw2kim/chatgpt-lab',
    layers: ['frontend', 'backend'],
    blocks: ['database', 'cache', 'queue', 'realtime'],
    stack: [
      { name: 'PostgreSQL', block: 'database', role: 'Stores chats, messages and runs, with Flyway migrations.' },
      { name: 'Redis', block: 'cache', role: 'Carries tokens to the client: Pub/Sub compared with Streams.' },
      { name: 'Redis Streams', block: 'queue', role: 'Lets a client replay the tokens it missed after a reconnect.' },
      { name: 'Spring Boot', block: 'queue', role: 'The chat API; queues runs for the limited GPU slots.' },
      { name: 'Server-Sent Events', block: 'realtime', role: 'Streams tokens to the browser as the fake model produces them.' },
      { name: 'Docker', role: 'Compose runs Postgres and Redis locally; the app ships as an image.' },
      { name: 'Terraform on AWS', role: 'Builds the cloud setup: ECS, RDS Postgres, ElastiCache Redis and a load balancer.' },
      { name: 'k6', role: 'Load tests that break the naive app and measure each fix.' },
      { name: 'Java 25', role: 'The language of the server and of the fake model it serves.' },
      { name: 'React + Vite', role: 'The web client: stream an answer, drop the connection, stop a run.' },
    ],
    desc: 'Learning how ChatGPT is designed by building and measuring it: a chat app around a fake model, broken under load, then fixed several ways and compared. Covers token streaming over SSE, surviving reconnects with Redis Streams, queueing scarce GPUs, fair sharing, long chats and cancellation.',
    tags: ['streaming', 'sse', 'queues', 'load testing'],
  },
  {
    name: 'One Punch — Home Workout',
    kind: 'app',
    layers: ['mobile'],
    status: 'live',
    year: 2021,
    icon: '/apps/one_punch.png',
    ios: 'https://apps.apple.com/app/id1565731949',
    android: 'https://play.google.com/store/apps/details?id=com.daewonkim.opmworkout',
    blocks: ['database'],
    stats: ['150K+ downloads', '5K+ monthly active users', 'Featured on the App Store and Google Play'],
    stack: [
      { name: 'SQLite', block: 'database', role: 'Workout history and 30-day challenge progress, stored on the device.' },
      { name: 'Flutter + MobX', role: 'One codebase for iOS and Android, with reactive state.' },
      { name: 'Local notifications', role: 'Daily workout reminders in the user\'s time zone.' },
      { name: 'AdMob + in-app purchase', role: 'A free tier with ads, and a Pro upgrade that removes them.' },
      { name: 'Firebase + Sentry', role: 'Analytics, remote config and crash reporting.' },
    ],
    desc: 'An anime-inspired home workout app: a daily routine with timers and 30-day challenges, no equipment needed. Free with ads, with a Pro upgrade.',
    tags: ['flutter', 'fitness', 'monetization'],
  },
  {
    name: 'YT Subs Count',
    kind: 'app',
    layers: ['mobile'],
    status: 'archived',
    year: 2022,
    icon: '/apps/subs_count.png',
    ios: 'https://apps.apple.com/ca/app/subscribers-count-for-youtube/id1602927954',
    blocks: ['database'],
    stack: [
      { name: 'Cloud Firestore', block: 'database', role: 'Keeps each user\'s channels and history in sync.' },
      { name: 'YouTube Data and Analytics APIs', role: 'Subscribers, watch time and progress toward monetization.' },
      { name: 'Google Sign-In + Firebase Auth', role: 'Signs in with the YouTube account whose analytics it reads.' },
      { name: 'Home Screen widget', role: 'Shows the live count without opening the app, refreshed in the background.' },
      { name: 'Flutter + MobX', role: 'The app and its reactive state.' },
    ],
    desc: 'Tracks subscribers, watch time and monetization progress for your YouTube channel, with a Home Screen widget. Built for my own channel first.',
    tags: ['flutter', 'youtube api', 'widgets'],
  },
  {
    name: 'Gym Timer Pro',
    kind: 'app',
    layers: ['mobile'],
    status: 'archived',
    year: 2020,
    icon: '/apps/timer.png',
    ios: 'https://apps.apple.com/ca/app/gym-timer-pro/id1539358626',
    android: 'https://play.google.com/store/apps/details?id=com.daewonkim.timer',
    blocks: [],
    stack: [
      { name: 'Flutter + MobX', role: 'One codebase for iOS and Android, with reactive state.' },
      { name: 'smart_timer_slider', role: 'My own full-screen slider for setting durations, shared with One Punch.' },
      { name: 'Audio cues + vibration', role: 'Signals each interval without looking at the screen.' },
      { name: 'AdMob + Firebase', role: 'Ads, analytics and remote config.' },
    ],
    desc: 'An interval timer for HIIT, Tabata and circuit training, built to be read from across the room.',
    tags: ['flutter', 'fitness'],
  },
  {
    name: 'DK.SlidingPanel',
    kind: 'library',
    layers: ['mobile'],
    status: 'archived',
    year: 2013,
    repo: 'https://github.com/dw2kim/slidingpanel',
    nuget: 'https://www.nuget.org/packages/DK.SlidingPanel',
    blocks: [],
    stats: ['100K+ downloads on NuGet'],
    stack: [
      { name: 'C# + Xamarin.Forms', role: 'A cross-platform control for iOS and Android.' },
      { name: 'Google Maps', role: 'The map the panel slides over, as in the Google Maps app.' },
    ],
    desc: 'An open-source Xamarin library for the sliding panel that Google Maps made familiar: drag it up over a map to reveal more.',
    tags: ['open source', 'xamarin'],
  },
];
