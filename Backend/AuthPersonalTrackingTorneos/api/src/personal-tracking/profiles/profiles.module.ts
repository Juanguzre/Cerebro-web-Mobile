import { Module } from '@nestjs/common';
import { ProfilesController } from './profiles.controller';
import { ProfilesService } from './profiles.service';
import { RobleModule } from 'src/roble/roble.module';
import { TitlesModule } from '../tittles/tittles.module';
import { PersonalTrackingBootstrapModule } from '../bootstrap/personal-tracking-bootstrap.module';
import { GameStatsModule } from '../game-stats/game-stats.module';
import { AchievementsModule } from '../achievements/achievements.module';
import { GuestProgressImportService } from './guest-progress-import.service';

@Module({
  imports: [
    RobleModule,
    TitlesModule,
    PersonalTrackingBootstrapModule,
    GameStatsModule,
    AchievementsModule,
  ],
  controllers: [ProfilesController],
  providers: [ProfilesService, GuestProgressImportService],
  exports: [ProfilesService],
})
export class ProfilesModule {}
