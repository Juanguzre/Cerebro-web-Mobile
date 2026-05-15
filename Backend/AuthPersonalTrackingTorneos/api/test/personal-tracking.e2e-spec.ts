import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AchievementsController } from '../src/personal-tracking/achievements/achievements.controller';
import { AchievementsService } from '../src/personal-tracking/achievements/achievements.service';
import { PersonalTrackingBootstrapService } from '../src/personal-tracking/bootstrap/personal-tracking-bootstrap.service';
import { GameProgressController } from '../src/personal-tracking/game-progress/game-progress.controller';
import { GameProgressService } from '../src/personal-tracking/game-progress/game-progress.service';
import { GameSessionsController } from '../src/personal-tracking/game-sessions/game-sessions.controller';
import { GameSessionsService } from '../src/personal-tracking/game-sessions/game-sessions.service';
import { GameStatsController } from '../src/personal-tracking/game-stats/game-stats.controller';
import { GameStatsService } from '../src/personal-tracking/game-stats/game-stats.service';
import { ProfilesController } from '../src/personal-tracking/profiles/profiles.controller';
import { ProfilesService } from '../src/personal-tracking/profiles/profiles.service';
import { PvpHistoryController } from '../src/personal-tracking/pvp-history/pvp-history.controller';
import { PvpHistoryService } from '../src/personal-tracking/pvp-history/pvp-history.service';
import { StreaksController } from '../src/personal-tracking/streaks/streaks.controller';
import { StreaksService } from '../src/personal-tracking/streaks/streaks.service';
import { TitlesController } from '../src/personal-tracking/tittles/tittles.controller';
import { TitlesService } from '../src/personal-tracking/tittles/tittles.service';
import { RobleAuthGuard } from '../src/common/guards/roble-auth.guard';

class TestRobleAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    req.accessToken = 'token-test';
    req.robleUser = {
      sub: 'user-1',
      email: 'alice@example.com',
      name: 'Alice',
      role: 'player',
    };
    return true;
  }
}

describe('PersonalTracking controllers (e2e)', () => {
  let app: INestApplication;

  const profilesService = {
    createProfile: jest.fn(),
    getProfile: jest.fn(),
    addExperience: jest.fn(),
    updateMarco: jest.fn(),
    countProfiles: jest.fn(),
  };
  const bootstrapService = {
    ensureInitialized: jest.fn(),
  };
  const streaksService = {
    increaseStreak: jest.fn(),
    resetStreak: jest.fn(),
    useSaver: jest.fn(),
    increaseSavers: jest.fn(),
    updateMaxStreak: jest.fn(),
  };
  const achievementsService = {
    getAllAchievements: jest.fn(),
    getUserAchievements: jest.fn(),
    unlockAchievement: jest.fn(),
  };
  const gameProgressService = {
    getActiveSudokuProgress: jest.fn(),
    upsertActiveSudokuProgress: jest.fn(),
    closeActiveSudokuProgress: jest.fn(),
  };
  const gameSessionsService = {
    getRandomSudokuSeedByDifficulty: jest.fn(),
    getLatestSession: jest.fn(),
    createSession: jest.fn(),
  };
  const gameStatsService = {
    getTotalPlayedByGame: jest.fn(),
    createIfNotExists: jest.fn(),
    recordCompletedMatch: jest.fn(),
  };
  const titlesService = {
    getAll: jest.fn(),
    getById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  };
  const pvpHistoryService = {
    syncSnapshot: jest.fn(),
  };

  const sudokuProgressPayload = {
    difficultyKey: 'medio',
    difficultyLabel: 'Intermedio',
    board: [[1]],
    puzzle: [[0]],
    solution: [[1]],
    notes: [[[]]],
    selectedCell: { row: 0, col: 0 },
    noteMode: false,
    highlightEnabled: true,
    paused: false,
    completed: false,
    seconds: 12,
    errorCount: 0,
    hintsUsed: 0,
    hintsRemaining: 3,
    hintLimit: 3,
    seed: 123,
    seedId: 'seed-1',
    statusMessage: '',
  };

  const pvpHistoryPayload = {
    externalMatchId: 'match-1',
    seed: 123,
    difficultyKey: 'medio',
    mode: 'torneo',
    torneoId: 'torneo-1',
    status: 'FINISHED',
    winnerUserId: 'user-1',
    createdAt: '2026-05-14T10:00:00.000Z',
    startedAt: '2026-05-14T10:01:00.000Z',
    finishedAt: '2026-05-14T10:05:00.000Z',
    durationMs: 240000,
    players: [
      {
        userId: 'user-1',
        slot: 1,
        result: 'winner',
        finalScore: 300,
        mistakes: 1,
        correctCells: 45,
        finished: true,
      },
    ],
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [
        ProfilesController,
        StreaksController,
        AchievementsController,
        GameProgressController,
        GameSessionsController,
        GameStatsController,
        TitlesController,
        PvpHistoryController,
      ],
      providers: [
        { provide: ProfilesService, useValue: profilesService },
        { provide: PersonalTrackingBootstrapService, useValue: bootstrapService },
        { provide: StreaksService, useValue: streaksService },
        { provide: AchievementsService, useValue: achievementsService },
        { provide: GameProgressService, useValue: gameProgressService },
        { provide: GameSessionsService, useValue: gameSessionsService },
        { provide: GameStatsService, useValue: gameStatsService },
        { provide: TitlesService, useValue: titlesService },
        { provide: PvpHistoryService, useValue: pvpHistoryService },
      ],
    })
      .overrideGuard(RobleAuthGuard)
      .useClass(TestRobleAuthGuard)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
      }),
    );
    await app.init();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('creates the authenticated profile using token identity defaults', async () => {
    profilesService.createProfile.mockResolvedValue({ usuarioId: 'user-1' });

    const response = await request(app.getHttpServer())
      .post('/api/profiles')
      .set('Authorization', 'Bearer token-test')
      .send({})
      .expect(201);

    expect(profilesService.createProfile).toHaveBeenCalledWith(
      { nombre: 'Alice', correo: 'alice@example.com' },
      'token-test',
      'user-1',
    );
    expect(response.body).toEqual({ usuarioId: 'user-1' });
  });

  it('bootstraps and returns the authenticated profile on profiles/me', async () => {
    profilesService.getProfile.mockResolvedValue({ usuarioId: 'user-1' });

    const response = await request(app.getHttpServer())
      .post('/api/profiles/me')
      .set('Authorization', 'Bearer token-test')
      .expect(201);

    expect(bootstrapService.ensureInitialized).toHaveBeenCalledWith(
      'token-test',
      'user-1',
      'Alice',
      'alice@example.com',
    );
    expect(profilesService.getProfile).toHaveBeenCalledWith('user-1', 'token-test');
    expect(response.body).toEqual({ usuarioId: 'user-1' });
  });

  it('validates add-experience payloads before reaching the service', async () => {
    await request(app.getHttpServer())
      .post('/api/profiles/add-experience')
      .set('Authorization', 'Bearer token-test')
      .send({ experiencia: 'abc' })
      .expect(400);

    expect(profilesService.addExperience).not.toHaveBeenCalled();
  });

  it('delegates streak saver increments with the authenticated user', async () => {
    streaksService.increaseSavers.mockResolvedValue({
      message: 'Salvadores aumentados correctamente',
    });

    await request(app.getHttpServer())
      .post('/api/streaks/increase-savers')
      .set('Authorization', 'Bearer token-test')
      .send({ usuarioId: 'ignored', cantidad: 2 })
      .expect(201);

    expect(streaksService.increaseSavers).toHaveBeenCalledWith(
      'user-1',
      2,
      'token-test',
    );
  });

  it('lists and unlocks achievements for the authenticated user', async () => {
    achievementsService.getUserAchievements.mockResolvedValue([
      { usuarioId: 'user-1', logroId: 'logro-1' },
    ]);
    achievementsService.unlockAchievement.mockResolvedValue({
      usuarioId: 'user-1',
      logroId: 'logro-2',
    });

    const list = await request(app.getHttpServer())
      .get('/api/achievements/me')
      .set('Authorization', 'Bearer token-test')
      .expect(200);
    const unlock = await request(app.getHttpServer())
      .post('/api/achievements/unlock')
      .set('Authorization', 'Bearer token-test')
      .send({ logroId: ' logro-2 ' })
      .expect(201);

    expect(achievementsService.getUserAchievements).toHaveBeenCalledWith(
      'user-1',
      'token-test',
    );
    expect(achievementsService.unlockAchievement).toHaveBeenCalledWith(
      'user-1',
      'logro-2',
      'token-test',
    );
    expect(list.body).toEqual([{ usuarioId: 'user-1', logroId: 'logro-1' }]);
    expect(unlock.body).toEqual({ usuarioId: 'user-1', logroId: 'logro-2' });
  });

  it('rejects empty achievement unlock requests', async () => {
    await request(app.getHttpServer())
      .post('/api/achievements/unlock')
      .set('Authorization', 'Bearer token-test')
      .send({ logroId: ' ' })
      .expect(400);
  });

  it('gets, upserts and closes active Sudoku progress', async () => {
    gameProgressService.getActiveSudokuProgress.mockResolvedValue({
      _id: 'progress-1',
    });
    gameProgressService.upsertActiveSudokuProgress.mockResolvedValue({
      _id: 'progress-1',
      estado: 'activa',
    });
    gameProgressService.closeActiveSudokuProgress.mockResolvedValue({
      updated: true,
    });

    await request(app.getHttpServer())
      .get('/api/game-progress/sudoku/active')
      .set('Authorization', 'Bearer token-test')
      .expect(200);
    await request(app.getHttpServer())
      .put('/api/game-progress/sudoku/active')
      .set('Authorization', 'Bearer token-test')
      .send(sudokuProgressPayload)
      .expect(200);
    await request(app.getHttpServer())
      .post('/api/game-progress/sudoku/active/close')
      .set('Authorization', 'Bearer token-test')
      .send({ estado: 'descartada' })
      .expect(201);

    expect(gameProgressService.getActiveSudokuProgress).toHaveBeenCalledWith(
      'user-1',
      'token-test',
    );
    expect(gameProgressService.upsertActiveSudokuProgress).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({ difficultyKey: 'medio' }),
      'token-test',
    );
    expect(gameProgressService.closeActiveSudokuProgress).toHaveBeenCalledWith(
      'user-1',
      'descartada',
      'token-test',
    );
  });

  it('rejects invalid Sudoku progress close states', async () => {
    await request(app.getHttpServer())
      .post('/api/game-progress/sudoku/active/close')
      .set('Authorization', 'Bearer token-test')
      .send({ estado: 'abierta' })
      .expect(400);
  });

  it('delegates game session seed, latest and creation flows', async () => {
    gameSessionsService.getRandomSudokuSeedByDifficulty.mockResolvedValue({
      seed: '123',
    });
    gameSessionsService.getLatestSession.mockResolvedValue({ _id: 'session-1' });
    gameSessionsService.createSession.mockResolvedValue({ _id: 'session-2' });

    await request(app.getHttpServer())
      .get('/api/game-sessions/sudoku-seed?dificultad=Intermedio')
      .set('Authorization', 'Bearer token-test')
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/game-sessions/latest?juegoId=sudoku&excludeSessionId=old')
      .set('Authorization', 'Bearer token-test')
      .expect(200);
    await request(app.getHttpServer())
      .post('/api/game-sessions')
      .set('Authorization', 'Bearer token-test')
      .send({
        juegoId: 'sudoku',
        puntaje: 100,
        resultado: 'singlePlayer',
        cambioElo: 0,
        tiempo: 45,
        seed: 123,
      })
      .expect(201);

    expect(gameSessionsService.getRandomSudokuSeedByDifficulty).toHaveBeenCalledWith(
      'Intermedio',
      'token-test',
    );
    expect(gameSessionsService.getLatestSession).toHaveBeenCalledWith(
      'user-1',
      'sudoku',
      'token-test',
      'old',
      undefined,
    );
    expect(gameSessionsService.createSession).toHaveBeenCalledWith(
      'user-1',
      'sudoku',
      100,
      'singlePlayer',
      0,
      45,
      undefined,
      123,
      'token-test',
    );
  });

  it('delegates game stats summary, creation and completed match updates', async () => {
    gameStatsService.getTotalPlayedByGame.mockResolvedValue(12);
    gameStatsService.createIfNotExists.mockResolvedValue({ _id: 'stat-1' });
    gameStatsService.recordCompletedMatch.mockResolvedValue({ _id: 'stat-1' });

    await request(app.getHttpServer())
      .get('/api/game-stats/summary?juegoId=sudoku')
      .set('Authorization', 'Bearer token-test')
      .expect(200);
    await request(app.getHttpServer())
      .post('/api/game-stats/me')
      .set('Authorization', 'Bearer token-test')
      .send({ juegoId: 'sudoku' })
      .expect(201);
    await request(app.getHttpServer())
      .patch('/api/game-stats/me')
      .set('Authorization', 'Bearer token-test')
      .send({
        juegoId: 'sudoku',
        puntaje: 100,
        resultado: 'victoria',
        cambioElo: 10,
      })
      .expect(200);

    expect(gameStatsService.getTotalPlayedByGame).toHaveBeenCalledWith(
      'sudoku',
      'token-test',
    );
    expect(gameStatsService.createIfNotExists).toHaveBeenCalledWith(
      'user-1',
      'sudoku',
      'token-test',
    );
    expect(gameStatsService.recordCompletedMatch).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({ juegoId: 'sudoku', resultado: 'victoria' }),
      'token-test',
    );
  });

  it('creates and updates titles through the protected titles controller', async () => {
    titlesService.create.mockResolvedValue({ _id: 'title-1', nombre: 'Maestro' });
    titlesService.update.mockResolvedValue({ _id: 'title-1', nombre: 'Gran Maestro' });

    await request(app.getHttpServer())
      .post('/api/personal-tracking/titles')
      .set('Authorization', 'Bearer token-test')
      .send({
        nombre: 'Maestro',
        descripcion: 'Gana partidas',
        rareza: 'epico',
      })
      .expect(201);
    await request(app.getHttpServer())
      .patch('/api/personal-tracking/titles/title-1')
      .set('Authorization', 'Bearer token-test')
      .send({ nombre: 'Gran Maestro' })
      .expect(200);

    expect(titlesService.create).toHaveBeenCalledWith('token-test', {
      nombre: 'Maestro',
      descripcion: 'Gana partidas',
      rareza: 'epico',
    });
    expect(titlesService.update).toHaveBeenCalledWith('token-test', 'title-1', {
      nombre: 'Gran Maestro',
    });
  });

  it('validates and delegates PvP history synchronization', async () => {
    pvpHistoryService.syncSnapshot.mockResolvedValue({
      ok: true,
      externalMatchId: 'match-1',
    });

    const response = await request(app.getHttpServer())
      .post('/api/pvp-history/sync')
      .set('Authorization', 'Bearer token-test')
      .send(pvpHistoryPayload)
      .expect(201);

    expect(pvpHistoryService.syncSnapshot).toHaveBeenCalledWith(
      expect.objectContaining({ externalMatchId: 'match-1', mode: 'torneo' }),
      'token-test',
    );
    expect(response.body).toEqual({ ok: true, externalMatchId: 'match-1' });
  });
});
