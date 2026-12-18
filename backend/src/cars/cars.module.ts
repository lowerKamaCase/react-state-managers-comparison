import { Module } from '@nestjs/common';
import { EditLocksModule } from '../edit-locks/edit-locks.module';
import { CarsController } from './cars.controller';
import { CarsService } from './cars.service';

@Module({
  imports: [EditLocksModule],
  controllers: [CarsController],
  providers: [CarsService],
})
export class CarsModule {}
