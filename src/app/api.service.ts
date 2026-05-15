import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../environments/environment';
import {
  BulkCreateJobRequest,
  CreateJobRequest,
  Job,
  JobStatsResponse,
  JobStatus,
  KafkaEventsResponse,
  KafkaTopicsResponse,
  PageResponse,
  QueueLengthResponse,
  QueuePeekResponse,
  UpdateStatusRequest,
} from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private base = environment.apiBaseUrl;

  // ---------- Jobs ----------
  createJob(req: CreateJobRequest): Observable<Job> {
    return this.http.post<Job>(`${this.base}/jobs`, req);
  }

  bulkCreateJobs(req: BulkCreateJobRequest): Observable<Job[]> {
    return this.http.post<Job[]>(`${this.base}/jobs/bulk`, req);
  }

  getJob(id: number): Observable<Job> {
    return this.http.get<Job>(`${this.base}/jobs/${id}`);
  }

  listJobs(params: {
    status?: JobStatus | null;
    type?: string | null;
    page?: number;
    size?: number;
    sort?: string;
  }): Observable<PageResponse<Job>> {
    let p = new HttpParams();
    if (params.status) p = p.set('status', params.status);
    if (params.type) p = p.set('type', params.type);
    if (params.page != null) p = p.set('page', params.page);
    if (params.size != null) p = p.set('size', params.size);
    if (params.sort) p = p.set('sort', params.sort);
    return this.http.get<PageResponse<Job>>(`${this.base}/jobs`, { params: p });
  }

  stats(): Observable<JobStatsResponse> {
    return this.http.get<JobStatsResponse>(`${this.base}/jobs/stats`);
  }

  updateStatus(id: number, status: JobStatus): Observable<Job> {
    const body: UpdateStatusRequest = { status };
    return this.http.patch<Job>(`${this.base}/jobs/${id}/status`, body);
  }

  cancel(id: number): Observable<Job> {
    return this.http.post<Job>(`${this.base}/jobs/${id}/cancel`, {});
  }

  retry(id: number): Observable<Job> {
    return this.http.post<Job>(`${this.base}/jobs/${id}/retry`, {});
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/jobs/${id}`);
  }

  // ---------- Admin ----------
  redisInfo(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/admin/redis/info`);
  }

  redisKeys(pattern = 'queueforge:*', limit = 100): Observable<string[]> {
    const params = new HttpParams().set('pattern', pattern).set('limit', limit);
    return this.http.get<string[]>(`${this.base}/admin/redis/keys`, { params });
  }

  queueLength(): Observable<QueueLengthResponse> {
    return this.http.get<QueueLengthResponse>(`${this.base}/admin/queue/length`);
  }

  queuePeek(start = 0, end = 49): Observable<QueuePeekResponse> {
    const params = new HttpParams().set('start', start).set('end', end);
    return this.http.get<QueuePeekResponse>(`${this.base}/admin/queue`, { params });
  }

  kafkaTopics(): Observable<KafkaTopicsResponse> {
    return this.http.get<KafkaTopicsResponse>(`${this.base}/admin/kafka/topics`);
  }

  kafkaRecentEvents(): Observable<KafkaEventsResponse> {
    return this.http.get<KafkaEventsResponse>(`${this.base}/admin/kafka/events/recent`);
  }
}
