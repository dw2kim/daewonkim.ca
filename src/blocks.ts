// Building blocks of a system. A lab's node ring has one segment per block it uses, always in this order.
// Colours are fixed per block (never reassigned) and were checked for colour-blind separation on the page ground #0c0f11.
// No yellow: it would read as the amber core.
export const BLOCKS = [
  { id: 'database', name: 'Database', col: '#338ced', eg: 'Postgres, MySQL, DynamoDB' },
  { id: 'cache', name: 'Cache', col: '#e76624', eg: 'Redis, Memcached' },
  { id: 'queue', name: 'Queue / stream', col: '#00a888', eg: 'Kafka, RabbitMQ, SQS, Redis Streams' },
  { id: 'realtime', name: 'Realtime', col: '#9887ef', eg: 'SSE, WebSockets' },
  { id: 'search', name: 'Search / storage', col: '#e24d8b', eg: 'Elasticsearch, S3' },
] as const;
export type BlockId = typeof BLOCKS[number]['id'];
export type Kind = 'lab' | 'app' | 'library';

// Which layers of the stack a project spans; one project can span several.
export const LAYERS = [
  { id: 'mobile', name: 'Mobile' },
  { id: 'frontend', name: 'Frontend' },
  { id: 'backend', name: 'Backend' },
] as const;
export type LayerId = typeof LAYERS[number]['id'];
