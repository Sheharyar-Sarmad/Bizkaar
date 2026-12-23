
export interface OutboxEventInput<TPayload = unknown> {
  readonly aggregateType: string;
  readonly aggregateId: string;
  readonly eventType: string;
  readonly eventVersion: number;
  readonly topic: string;
  readonly payload: TPayload;
  readonly correlationId: string;
}

export interface EventEnvelope<TPayload = unknown> {
  readonly eventId: string;
  readonly aggregateType: string;
  readonly aggregateId: string;
  readonly eventType: string;
  readonly eventVersion: number;
  readonly correlationId: string;
  readonly occurredAt: string;
  readonly payload: TPayload;
}

export interface OutboxRecord extends EventEnvelope {
  readonly topic: string;
  readonly attempts: number;
}

export interface OutboxRepositoryContract {
  enqueue<TPayload>(
    client: import("pg").PoolClient,
    event: OutboxEventInput<TPayload>,
  ): Promise<string>;

  claimBatch(limit: number): Promise<OutboxRecord[]>;

  markPublished(id: string): Promise<void>;

  scheduleRetry(id: string, reason: string): Promise<void>;

  markFailed(id: string, reason: string): Promise<void>;
}
