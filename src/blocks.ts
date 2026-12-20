// Building blocks of a system. A lab's node ring has one segment per block it uses, always in this order.
// Colours are fixed per block (never reassigned) and were checked for colour-blind separation on the page ground #0c0f11.
// No yellow: it would read as the amber core.
export const BLOCKS = [
  { id: 'database', name: 'Database', col: '#338ced', eg: 'Postgres, MySQL, DynamoDB' },
  { id: 'cache', name: 'Cache', col: '#e76624', eg: 'Redis, Memcached' },
  { id: 'queue', name: 'Queue / stream', col: '#00a888', eg: 'Kafka, RabbitMQ, SQS, Redis Streams' },
  { id: 'realtime', name: 'Realtime', col: '#9887ef', eg: 'SSE, WebSockets' },
  { id: 'search', name: 'Search / storage', col: '#e24d8b', eg: 'Elasticsearch, S3' },
  { id: 'infra', name: 'Infra & load', col: '#0aac23', eg: 'Docker, Terraform on AWS, k6' },
] as const;
export type BlockId = typeof BLOCKS[number]['id'];
export type Kind = 'lab' | 'app' | 'library';
