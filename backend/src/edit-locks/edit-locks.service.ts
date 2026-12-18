import {
  ConflictException,
  HttpException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  EditLockChange,
  EditLockOwner,
  EditLockSnapshot,
  PublicEditLock,
} from './edit-lock.types';

type ChangeListener = (change: EditLockChange) => void;

interface Lease {
  carId: string;
  owner: EditLockOwner;
  leaseToken: string;
  expiresAt: number;
}

const LOCKED_STATUS = 423;
const DEFAULT_TTL_MS = 30_000;
const MIN_TTL_MS = 1_000;

/**
 * A process-local capability lease for editing a car.
 *
 * This intentionally does not use Prisma for the registry.  It is suitable
 * for the single backend replica used by this demo; a multi-replica
 * deployment would need a shared lease store and a distributed mutex.
 */
@Injectable()
export class EditLocksService implements OnModuleInit, OnModuleDestroy {
  readonly leaseTtlMs: number;

  private readonly locks = new Map<string, Lease>();
  private readonly activeConnections = new Set<string>();
  private readonly queues = new Map<string, Promise<unknown>>();
  private readonly listeners = new Set<ChangeListener>();
  private revision = 0;
  private sweepTimer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    const configured = Number(
      this.config.get('EDIT_LOCK_TTL_MS', DEFAULT_TTL_MS),
    );
    this.leaseTtlMs = Number.isFinite(configured)
      ? Math.max(MIN_TTL_MS, configured)
      : DEFAULT_TTL_MS;
  }

  onModuleInit(): void {
    if (this.sweepTimer) {
      return;
    }
    this.sweepTimer = setInterval(() => {
      void this.sweepExpired();
    }, 1_000);
    this.sweepTimer.unref();
  }

  onModuleDestroy(): void {
    if (this.sweepTimer) {
      clearInterval(this.sweepTimer);
      this.sweepTimer = undefined;
    }
    this.activeConnections.clear();
    this.listeners.clear();
  }

  registerConnection(connectionId: string): void {
    this.activeConnections.add(connectionId);
  }

  async unregisterConnection(connectionId: string): Promise<void> {
    // Mark inactive before yielding: an acquire already waiting on Prisma must
    // fail its second active check and cannot leave an orphan lease behind.
    this.activeConnections.delete(connectionId);
    const cars = [...this.locks.values()]
      .filter((lease) => lease.owner.connectionId === connectionId)
      .map((lease) => lease.carId);
    await Promise.all(
      [...new Set(cars)].map((carId) =>
        this.enqueue(carId, async () => {
          const lease = this.locks.get(carId);
          if (lease?.owner.connectionId === connectionId) {
            this.removeLease(carId, 'disconnected');
          }
        }),
      ),
    );
  }

  async acquire(
    carId: string,
    owner: EditLockOwner,
  ): Promise<{ lock: PublicEditLock; leaseToken: string }> {
    this.assertConnectionActive(owner.connectionId);
    return this.enqueue(carId, async () => {
      this.assertConnectionActive(owner.connectionId);
      const current = this.locks.get(carId);
      if (current) {
        if (this.sameOwner(current.owner, owner)) {
          current.expiresAt = Date.now() + this.leaseTtlMs;
          const lock = this.publicLock(current);
          this.emit(carId, lock, 'renewed');
          return { lock, leaseToken: current.leaseToken };
        }
        throw new HttpException(`Car ${carId} is being edited`, LOCKED_STATUS);
      }

      const car = await this.prisma.car.findUnique({
        where: { id: carId },
        select: { id: true },
      });
      if (!car) {
        throw new NotFoundException(`Car ${carId} not found`);
      }
      this.assertConnectionActive(owner.connectionId);

      const lease: Lease = {
        carId,
        owner: { ...owner },
        leaseToken: randomUUID(),
        expiresAt: Date.now() + this.leaseTtlMs,
      };
      this.locks.set(carId, lease);
      const lock = this.publicLock(lease);
      this.emit(carId, lock, 'acquired');
      return { lock, leaseToken: lease.leaseToken };
    });
  }

  async renew(
    carId: string,
    owner: EditLockOwner,
    leaseToken: string,
  ): Promise<{ lock: PublicEditLock; leaseToken: string }> {
    this.assertConnectionActive(owner.connectionId);
    return this.enqueue(carId, async () => {
      this.assertConnectionActive(owner.connectionId);
      const lease = this.locks.get(carId);
      this.assertMatchingLease(lease, owner, leaseToken);
      lease.expiresAt = Date.now() + this.leaseTtlMs;
      const lock = this.publicLock(lease);
      this.emit(carId, lock, 'renewed');
      return { lock, leaseToken: lease.leaseToken };
    });
  }

  async release(
    carId: string,
    owner: EditLockOwner,
    leaseToken: string,
  ): Promise<void> {
    this.assertConnectionActive(owner.connectionId);
    await this.enqueue(carId, async () => {
      const lease = this.locks.get(carId);
      // Releasing an already empty slot is intentionally idempotent.  A
      // replacement lease, however, must never be touched by an old token.
      if (!lease) {
        return;
      }
      this.assertMatchingLease(lease, owner, leaseToken);
      this.removeLease(carId, 'released');
    });
  }

  async releaseConsumer(owner: EditLockOwner): Promise<void> {
    this.assertConnectionActive(owner.connectionId);
    const cars = [...this.locks.values()]
      .filter((lease) => this.sameOwner(lease.owner, owner))
      .map((lease) => lease.carId);
    await Promise.all(
      [...new Set(cars)].map((carId) =>
        this.enqueue(carId, async () => {
          const lease = this.locks.get(carId);
          if (lease && this.sameOwner(lease.owner, owner)) {
            this.removeLease(carId, 'released');
          }
        }),
      ),
    );
  }

  snapshot(carIds: string[]): EditLockSnapshot {
    const wanted = new Set(carIds);
    const now = Date.now();
    const locks = [...this.locks.values()]
      .filter((lease) => wanted.has(lease.carId) && lease.expiresAt > now)
      .map((lease) => this.publicLock(lease));
    return { revision: this.revision, locks };
  }

  onChange(listener: ChangeListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async sweepExpired(): Promise<void> {
    const cars = [...this.locks.keys()];
    await Promise.all(
      cars.map((carId) => this.enqueue(carId, async () => undefined)),
    );
  }

  async withWriteAccess<T>(
    carId: string,
    leaseToken: string | undefined,
    operation: () => Promise<T>,
    releaseAfter = false,
  ): Promise<T> {
    return this.enqueue(carId, async () => {
      const lease = this.locks.get(carId);
      if (leaseToken === undefined) {
        if (lease) {
          throw new HttpException(
            `Car ${carId} is locked for editing`,
            LOCKED_STATUS,
          );
        }
        return operation();
      }

      if (!lease) {
        throw new ConflictException('Edit lock token is stale');
      }
      if (lease.leaseToken !== leaseToken) {
        throw new HttpException(
          `Car ${carId} is locked for editing`,
          LOCKED_STATUS,
        );
      }
      if (!this.activeConnections.has(lease.owner.connectionId)) {
        throw new ConflictException('Edit lock owner is disconnected');
      }

      const result = await operation();
      if (releaseAfter) {
        const stillCurrent = this.locks.get(carId);
        if (stillCurrent?.leaseToken === leaseToken) {
          this.removeLease(carId, 'deleted');
        }
      }
      return result;
    });
  }

  private enqueue<T>(carId: string, operation: () => Promise<T>): Promise<T> {
    const previous = this.queues.get(carId) ?? Promise.resolve();
    const run = previous
      .catch(() => undefined)
      .then(async () => {
        this.expireIfNeeded(carId);
        return operation();
      });
    const settled = run.then(
      () => undefined,
      () => undefined,
    );
    this.queues.set(carId, settled);
    void settled.then(() => {
      if (this.queues.get(carId) === settled) {
        this.queues.delete(carId);
      }
    });
    return run;
  }

  private expireIfNeeded(carId: string): void {
    const lease = this.locks.get(carId);
    if (lease && lease.expiresAt <= Date.now()) {
      this.removeLease(carId, 'expired');
    }
  }

  private removeLease(
    carId: string,
    reason: 'released' | 'expired' | 'disconnected' | 'deleted',
  ): void {
    const lease = this.locks.get(carId);
    if (!lease) {
      return;
    }
    this.locks.delete(carId);
    this.emit(carId, null, reason);
  }

  private publicLock(lease: Lease): PublicEditLock {
    return {
      carId: lease.carId,
      owner: { ...lease.owner },
      expiresAt: new Date(lease.expiresAt).toISOString(),
    };
  }

  private emit(
    carId: string,
    lock: PublicEditLock | null,
    reason: EditLockChange['reason'],
  ): void {
    const change: EditLockChange = {
      revision: ++this.revision,
      carId,
      lock: lock ? { ...lock, owner: { ...lock.owner } } : null,
      reason,
    };
    for (const listener of [...this.listeners]) {
      try {
        listener(change);
      } catch {
        // A subscriber is observational only; it must not corrupt the lock
        // registry or cause the command that changed it to fail.
      }
    }
  }

  private assertConnectionActive(connectionId: string): void {
    if (!this.activeConnections.has(connectionId)) {
      throw new ConflictException('WebSocket connection is not active');
    }
  }

  private assertMatchingLease(
    lease: Lease | undefined,
    owner: EditLockOwner,
    leaseToken: string,
  ): asserts lease is Lease {
    if (!lease) {
      throw new ConflictException('Edit lock is not active');
    }
    if (
      lease.leaseToken !== leaseToken ||
      !this.sameOwner(lease.owner, owner)
    ) {
      throw new ConflictException('Edit lock token or owner is invalid');
    }
  }

  private sameOwner(left: EditLockOwner, right: EditLockOwner): boolean {
    return (
      left.connectionId === right.connectionId &&
      left.consumerId === right.consumerId
    );
  }
}
