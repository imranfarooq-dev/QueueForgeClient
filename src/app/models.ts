export type JobStatus = 'QUEUED' | 'PROCESSING' | 'DONE' | 'FAILED' | 'CANCELLED';

export interface Job {
  id: number;
  type: string;
  status: JobStatus;
  payload: string | null;
  retryCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateJobRequest {
  type: string;
  payload?: string;
}

export interface BulkCreateJobRequest {
  jobs: CreateJobRequest[];
}

export interface UpdateStatusRequest {
  status: JobStatus;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export interface JobStatsResponse {
  total: number;
  byStatus: Record<JobStatus, number>;
  byType: Record<string, number>;
  queueLength: number | null;
}

export interface ApiError {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  path: string;
  details?: string[];
}

// Admin
export interface QueueLengthResponse {
  key: string;
  length: number;
}

export interface QueuePeekResponse {
  key: string;
  range: { start: number; end: number };
  items: string[];
}

export interface KafkaTopicsResponse {
  topics?: string[];
  trackedTopic?: string;
  error?: string;
}

export interface KafkaEventsResponse {
  topic: string;
  count: number;
  events: string[];
}

export const ALL_STATUSES: JobStatus[] = ['QUEUED', 'PROCESSING', 'DONE', 'FAILED', 'CANCELLED'];
