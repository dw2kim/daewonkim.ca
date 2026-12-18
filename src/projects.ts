// The projects shown as nodes on the orbit map. Add a project by adding an entry here; its year picks the ring.
export type Project = {
  name: string;
  cat: string;
  status: 'live' | 'draft';
  year: number;       // which orbit ring the project sits on
  url: string;        // live demo; empty when not published
  repo?: string;      // source code
  stack: { name: string; role: string }[];  // role: what the tool does in this project
  desc: string;
  tags: string[];     // ideas; tags shared by 2+ projects become "Shared ideas"
};

export const PROJECTS: Project[] = [
  {
    name: 'ChatGPT lab',
    cat: 'System design',
    status: 'live',
    year: 2026,
    url: 'https://chatgpt-lab-web.vercel.app',
    repo: 'https://github.com/dw2kim/chatgpt-lab',
    stack: [
      { name: 'Java 25', role: 'The language of the server and of the fake model it serves.' },
      { name: 'Spring Boot', role: 'The chat API: streams tokens over SSE and queues runs for the limited GPU slots.' },
      { name: 'PostgreSQL', role: 'Stores chats, messages and runs, with Flyway migrations.' },
      { name: 'Redis', role: 'Carries tokens to the client: Pub/Sub compared with Streams, which can replay after a reconnect.' },
      { name: 'React + Vite', role: 'The web client: stream an answer, drop the connection, stop a run.' },
      { name: 'k6', role: 'Load tests that break the naive app and measure each fix.' },
      { name: 'Docker', role: 'Compose runs Postgres and Redis locally; the app ships as an image.' },
      { name: 'Terraform on AWS', role: 'Builds the cloud setup: ECS, RDS Postgres, ElastiCache Redis and a load balancer.' },
    ],
    desc: 'Learning how ChatGPT is designed by building and measuring it: a chat app around a fake model, broken under load, then fixed several ways and compared. Covers token streaming over SSE, surviving reconnects with Redis Streams, queueing scarce GPUs, fair sharing, long chats and cancellation.',
    tags: ['streaming', 'sse', 'queues', 'redis', 'load testing', 'system design'],
  },
];
