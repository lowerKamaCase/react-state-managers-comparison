import { Module } from '@nestjs/common';
import { EditLocksGateway } from './edit-locks.gateway';
import { EditLocksService } from './edit-locks.service';

@Module({
  providers: [EditLocksService, EditLocksGateway],
  exports: [EditLocksService],
})
export class EditLocksModule {}
