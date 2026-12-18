import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import {
  BadRequestException,
  HttpException,
  Logger,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
} from '@nestjs/websockets';
import { WebSocket, WebSocketServer } from 'ws';
import { parseEditLockCommand } from './edit-lock-command';
import { EditLocksService } from './edit-locks.service';

type Connection = {
  id: string;
  alive: boolean;
  closed: boolean;
  pending: number;
  queue: Promise<void>;
  subscriptions: Map<string, Set<string>>;
  heldCarIds: Set<string>;
};

@WebSocketGateway({ path: '/api/edit-locks', maxPayload: 16 * 1024 })
export class EditLocksGateway
  implements
    OnGatewayInit,
    OnGatewayConnection,
    OnGatewayDisconnect,
    OnModuleDestroy
{
  private readonly logger = new Logger(EditLocksGateway.name);
  private readonly connections = new Map<WebSocket, Connection>();
  private timer?: ReturnType<typeof setInterval>;
  private unsubscribeChanges?: () => void;

  constructor(
    private readonly locks: EditLocksService,
    private readonly config: ConfigService,
  ) {}

  afterInit(_server: WebSocketServer) {
    this.unsubscribeChanges = this.locks.onChange((change) => {
      for (const [client, state] of this.connections) {
        const watching = [...state.subscriptions.values()].some((ids) =>
          ids.has(change.carId),
        );
        if (
          watching ||
          state.heldCarIds.has(change.carId) ||
          change.lock?.owner.connectionId === state.id
        ) {
          this.send(client, 'edit-locks.changed', change);
        }
        if (change.lock?.owner.connectionId === state.id)
          state.heldCarIds.add(change.carId);
        else state.heldCarIds.delete(change.carId);
      }
    });
    this.timer = setInterval(() => {
      for (const [client, state] of this.connections) {
        if (!state.alive) {
          client.terminate();
          continue;
        }
        state.alive = false;
        if (client.readyState === WebSocket.OPEN) client.ping();
      }
    }, 15_000);
    this.timer.unref();
  }

  handleConnection(client: WebSocket, request: IncomingMessage) {
    const origins = (this.config.get<string>('CORS_ORIGINS') ?? '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);
    if (
      request.headers.origin &&
      origins.length &&
      !origins.includes(request.headers.origin)
    ) {
      client.close(1008, 'Origin is not allowed');
      return;
    }
    const state: Connection = {
      id: randomUUID(),
      alive: true,
      closed: false,
      pending: 0,
      queue: Promise.resolve(),
      subscriptions: new Map(),
      heldCarIds: new Set(),
    };
    this.connections.set(client, state);
    this.locks.registerConnection(state.id);
    client.on('pong', () => {
      state.alive = true;
    });
    this.send(client, 'edit-locks.ready', {
      connectionId: state.id,
      leaseTtlMs: this.locks.leaseTtlMs,
      renewIntervalMs: Math.floor(this.locks.leaseTtlMs / 3),
    });
  }

  handleDisconnect(client: WebSocket) {
    const state = this.connections.get(client);
    if (!state) return;
    state.closed = true;
    this.connections.delete(client);
    void this.locks
      .unregisterConnection(state.id)
      .catch((error) => this.logger.error(error));
  }

  @SubscribeMessage('edit-locks.command')
  handleCommand(
    @ConnectedSocket() client: WebSocket,
    @MessageBody() input: unknown,
  ): void {
    const state = this.connections.get(client);
    if (!state || state.closed) return;
    if (state.pending >= 64) {
      client.close(1008, 'Too many pending commands');
      return;
    }
    state.pending += 1;
    state.queue = state.queue
      .then(async () => {
        if (state.closed) return;
        let requestId: string | null = null;
        if (
          input &&
          typeof input === 'object' &&
          'requestId' in input &&
          typeof input.requestId === 'string'
        ) {
          requestId = input.requestId.slice(0, 100);
        }
        try {
          const command = parseEditLockCommand(input);
          const owner = {
            connectionId: state.id,
            consumerId: command.consumerId,
          };
          let result: object = {};
          if (command.action === 'subscribe') {
            if (
              !state.subscriptions.has(command.consumerId) &&
              state.subscriptions.size >= 32
            ) {
              throw new BadRequestException(
                'At most 32 consumers may share a connection',
              );
            }
            state.subscriptions.set(
              command.consumerId,
              new Set(command.carIds),
            );
            result = {
              consumerId: command.consumerId,
              ...this.locks.snapshot(command.carIds),
            };
          } else if (command.action === 'unsubscribe') {
            await this.locks.releaseConsumer(owner);
            state.subscriptions.delete(command.consumerId);
          } else {
            if (!state.subscriptions.has(command.consumerId))
              throw new BadRequestException('Subscribe this consumer first');
            switch (command.action) {
              case 'acquire':
                result = await this.locks.acquire(command.carId, owner);
                break;
              case 'renew':
                result = await this.locks.renew(
                  command.carId,
                  owner,
                  command.leaseToken,
                );
                break;
              case 'release':
                await this.locks.release(
                  command.carId,
                  owner,
                  command.leaseToken,
                );
                break;
            }
          }
          this.send(client, 'edit-locks.result', {
            requestId,
            ok: true,
            ...result,
          });
        } catch (error) {
          const status =
            error instanceof HttpException ? error.getStatus() : 500;
          if (status === 500) this.logger.error(error);
          this.send(client, 'edit-locks.result', {
            requestId,
            ok: false,
            error: {
              status,
              message:
                error instanceof HttpException
                  ? error.message
                  : 'Internal server error',
            },
          });
        }
      })
      .catch((error) => this.logger.error(error))
      .finally(() => {
        state.pending -= 1;
      });
  }

  private send(client: WebSocket, event: string, data: unknown) {
    if (client.readyState !== WebSocket.OPEN) return;
    if (client.bufferedAmount > 1024 * 1024) {
      client.terminate();
      return;
    }
    client.send(JSON.stringify({ event, data }), (error) => {
      if (error) client.terminate();
    });
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    this.unsubscribeChanges?.();
    for (const client of this.connections.keys()) client.terminate();
    this.connections.clear();
  }
}
