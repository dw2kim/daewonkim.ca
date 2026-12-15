// The projects shown as nodes in the brain. Add a project by adding an entry here.
export type Project = {
  name: string;
  cat: string;
  status: 'live' | 'draft';
  url: string;        // live demo; empty when not published
  repo?: string;      // source code
  stack: string[];
  desc: string;
  tags: string[];     // ideas; tags shared by 2+ projects become "Shared ideas"
};

export const PROJECTS: Project[] = [
  {
    name: 'ChatGPT lab',
    cat: 'System design',
    status: 'live',
    url: 'https://chatgpt-lab-web.vercel.app',
    repo: 'https://github.com/dw2kim/chatgpt-lab',
    stack: ['Java 25', 'Spring Boot', 'PostgreSQL', 'Redis', 'React + Vite', 'k6', 'Docker', 'Terraform on AWS'],
    desc: 'Learning how ChatGPT is designed by building and measuring it: a chat app around a fake model, broken under load, then fixed several ways and compared. Covers token streaming over SSE, surviving reconnects with Redis Streams, queueing scarce GPUs, fair sharing, long chats and cancellation.',
    tags: ['streaming', 'sse', 'queues', 'redis', 'load testing', 'system design'],
  },
];
