import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiParam,
  ApiHeader,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CarsService } from './cars.service';
import { CarResponseDto } from './dto/car-response.dto';
import { CarsListResponseDto } from './dto/cars-list-response.dto';
import { CreateCarDto } from './dto/create-car.dto';
import { QueryCarsDto } from './dto/query-cars.dto';
import { UpdateCarDto } from './dto/update-car.dto';

@ApiTags('cars')
@Controller('cars')
export class CarsController {
  constructor(private readonly carsService: CarsService) {}

  @Get()
  @ApiOkResponse({ type: CarsListResponseDto })
  findAll(@Query() query: QueryCarsDto) {
    return this.carsService.findAll(query);
  }

  @Get(':id')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: CarResponseDto })
  findOne(@Param('id') id: string) {
    return this.carsService.findOne(id);
  }

  @Post()
  @ApiCreatedResponse({ type: CarResponseDto })
  create(@Body() dto: CreateCarDto) {
    return this.carsService.create(dto);
  }

  @Patch(':id')
  @ApiHeader({
    name: 'X-Edit-Lock-Token',
    required: false,
    description:
      'Private lease token returned by WebSocket acquire. Required while a car is locked.',
  })
  @ApiResponse({
    status: 423,
    description:
      'Car is locked by another consumer or the token is missing/incorrect.',
  })
  @ApiResponse({
    status: 409,
    description: 'The supplied edit lease has expired or been released.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: CarResponseDto })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateCarDto,
    @Headers('x-edit-lock-token') leaseToken?: string,
  ) {
    return this.carsService.update(id, dto, leaseToken);
  }

  @Delete(':id')
  @ApiHeader({
    name: 'X-Edit-Lock-Token',
    required: false,
    description:
      'Private lease token returned by WebSocket acquire. Required while a car is locked.',
  })
  @ApiResponse({
    status: 423,
    description:
      'Car is locked by another consumer or the token is missing/incorrect.',
  })
  @ApiResponse({
    status: 409,
    description: 'The supplied edit lease has expired or been released.',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiNoContentResponse()
  remove(
    @Param('id') id: string,
    @Headers('x-edit-lock-token') leaseToken?: string,
  ) {
    return this.carsService.remove(id, leaseToken);
  }
}
