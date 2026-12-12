import { randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import path from 'node:path';
import { findAdapter } from './registry';
import {
  ConversionJob,
  ConverterAdapter,
  normalizeExt,
  resolveOutputPath,
} from './types';

interface QueuedTask {
  job: ConversionJob;
  adapter: ConverterAdapter;
}

const MAX_PARALLEL_WORKERS = 4;

export class ConversionQueue extends EventEmitter {
  private readonly jobs: ConversionJob[] = [];
  private readonly parallelPending: QueuedTask[] = [];
  private readonly serialPending: QueuedTask[] = [];
  private activeParallel = 0;
  private activeSerial = 0;
  private outputDir: string | null = null;

  setOutputDir(dir: string | null): void {
    const trimmed = dir?.trim();
    this.outputDir = trimmed ? trimmed : null;
  }

  getOutputDir(): string | null {
    return this.outputDir;
  }

  enqueue(inputPaths: string[], targetExt: string): ConversionJob[] {
    const normalizedTarget = normalizeExt(targetExt);
    const created: ConversionJob[] = [];

    for (const inputPath of inputPaths) {
      const sourceExt = normalizeExt(path.extname(inputPath));
      const job: ConversionJob = {
        id: randomUUID(),
        inputPath,
        fileName: path.basename(inputPath),
        sourceExt,
        targetExt: normalizedTarget,
        status: 'queued',
      };

      const adapter = findAdapter(sourceExt, normalizedTarget);
      if (!adapter) {
        job.status = 'error';
        job.error = `No converter available for .${sourceExt || '?'} -> .${normalizedTarget}`;
        job.finishedAt = Date.now();
        this.jobs.push(job);
        created.push(job);
        this.emitUpdate(job);
        continue;
      }

      this.jobs.push(job);
      created.push(job);
      this.emitUpdate(job);

      const task: QueuedTask = { job, adapter };
      if (adapter.concurrency === 'serial') {
        this.serialPending.push(task);
      } else {
        this.parallelPending.push(task);
      }
    }

    this.pump();
    return created;
  }

  getJobs(): ConversionJob[] {
    return this.jobs.map((job) => ({ ...job }));
  }

  clearCompleted(): void {
    for (let i = this.jobs.length - 1; i >= 0; i -= 1) {
      const status = this.jobs[i].status;
      if (status === 'done' || status === 'error') {
        this.jobs.splice(i, 1);
      }
    }
  }

  private emitUpdate(job: ConversionJob): void {
    this.emit('update', { ...job });
  }

  private pump(): void {
    while (this.activeParallel < MAX_PARALLEL_WORKERS && this.parallelPending.length > 0) {
      const task = this.parallelPending.shift()!;
      this.activeParallel += 1;
      void this.runTask(task).finally(() => {
        this.activeParallel -= 1;
        this.pump();
      });
    }

    while (this.activeSerial < 1 && this.serialPending.length > 0) {
      const task = this.serialPending.shift()!;
      this.activeSerial += 1;
      void this.runTask(task).finally(() => {
        this.activeSerial -= 1;
        this.pump();
      });
    }
  }

  private async runTask(task: QueuedTask): Promise<void> {
    const { job, adapter } = task;
    job.status = 'running';
    job.startedAt = Date.now();
    this.emitUpdate(job);

    try {
      const outputPath = resolveOutputPath(job.inputPath, job.targetExt, this.outputDir);
      job.outputPath = outputPath;

      await adapter.convert(job.inputPath, outputPath, {
        fromExt: job.sourceExt,
        toExt: job.targetExt,
      });

      job.status = 'done';
      job.finishedAt = Date.now();
      this.emitUpdate(job);
    } catch (err) {
      job.status = 'error';
      job.error = err instanceof Error ? err.message : String(err);
      job.finishedAt = Date.now();
      this.emitUpdate(job);
    }
  }
}
