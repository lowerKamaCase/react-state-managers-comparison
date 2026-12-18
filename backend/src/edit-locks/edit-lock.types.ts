export interface EditLockOwner {
  connectionId: string;
  consumerId: string;
}

export interface PublicEditLock {
  carId: string;
  owner: EditLockOwner;
  expiresAt: string;
}

export type EditLockChangeReason =
  | 'acquired'
  | 'renewed'
  | 'released'
  | 'expired'
  | 'disconnected'
  | 'deleted';

export interface EditLockChange {
  revision: number;
  carId: string;
  lock: PublicEditLock | null;
  reason: EditLockChangeReason;
}

export interface EditLockSnapshot {
  revision: number;
  locks: PublicEditLock[];
}
