import { Module } from '@nestjs/common';
import { RobleModule } from '../../roble/roble.module';
import { PvpHistoryController } from './pvp-history.controller';
import { PvpHistoryService } from './pvp-history.service';
import { TorneosModule } from '../../torneos/torneos.module';

@Module({
  imports: [RobleModule, TorneosModule],
  controllers: [PvpHistoryController],
  providers: [PvpHistoryService],
  exports: [PvpHistoryService],
})
export class PvpHistoryModule {}
