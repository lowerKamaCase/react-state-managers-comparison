import { BadRequestException } from '@nestjs/common';
import { isUUID } from 'class-validator';

type BaseCommand = { requestId: string; consumerId: string };
export type EditLockCommand = BaseCommand &
  (
    | { action: 'subscribe'; carIds: string[] }
    | { action: 'unsubscribe' }
    | { action: 'acquire'; carId: string }
    | { action: 'renew' | 'release'; carId: string; leaseToken: string }
  );

export function parseEditLockCommand(value: unknown): EditLockCommand {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('Command must be an object');
  }
  const command = value as Record<string, unknown>;
  const uuid = (field: unknown) => typeof field === 'string' && isUUID(field);
  if (
    typeof command.requestId !== 'string' ||
    !command.requestId.trim() ||
    command.requestId.length > 100
  ) {
    throw new BadRequestException(
      'requestId must be a non-empty string of at most 100 characters',
    );
  }
  if (!uuid(command.consumerId))
    throw new BadRequestException('consumerId must be a UUID');
  const fields = ['requestId', 'action', 'consumerId'];
  switch (command.action) {
    case 'subscribe':
      fields.push('carIds');
      if (
        !Array.isArray(command.carIds) ||
        command.carIds.length > 100 ||
        !command.carIds.every(uuid)
      ) {
        throw new BadRequestException('carIds must contain at most 100 UUIDs');
      }
      break;
    case 'unsubscribe':
      break;
    case 'acquire':
    case 'renew':
    case 'release':
      fields.push('carId');
      if (!uuid(command.carId))
        throw new BadRequestException('carId must be a UUID');
      if (command.action !== 'acquire') {
        fields.push('leaseToken');
        if (!uuid(command.leaseToken))
          throw new BadRequestException('leaseToken must be a UUID');
      }
      break;
    default:
      throw new BadRequestException('Unknown edit-lock action');
  }
  if (Object.keys(command).some((key) => !fields.includes(key))) {
    throw new BadRequestException('Unknown command fields');
  }
  return command as EditLockCommand;
}
