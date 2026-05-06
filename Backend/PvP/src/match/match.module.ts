import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { PvpController } from './pvp.controller';
import { MatchService } from './match.service';
import { RobleModule } from '../roble/roble.module';
import { AuthModule } from '../auth/auth.module';
import { SudokuModule } from '../sudoku/sudoku.module';
import { RankingModule } from '../ranking/ranking.module';
import { CerebroPvpSyncService } from './cerebro-pvp-sync.service';
import { PvpEventsGateway } from './pvp-events.gateway';

@Module({
  imports: [HttpModule, RobleModule, AuthModule, SudokuModule, RankingModule],
  controllers: [PvpController],
  providers: [MatchService, CerebroPvpSyncService, PvpEventsGateway],
})
export class MatchModule {}
