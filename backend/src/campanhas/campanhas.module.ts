import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Campanha } from './campanha.entity.js';
import { CampanhasController } from './campanhas.controller.js';
import { CampanhasService } from './campanhas.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Campanha])],
  controllers: [CampanhasController],
  providers: [CampanhasService],
})
export class CampanhasModule {}
