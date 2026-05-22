import { CanActivate, ExecutionContext, INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { PvpController } from '../src/match/pvp.controller';
import { MatchService } from '../src/match/match.service';
import { RankingController } from '../src/ranking/ranking.controller';
import { RankingService } from '../src/ranking/ranking.service';
import { RobleAuthGuard } from '../src/common/guards/roble-auth.guard';

function buildTestJwt(payload: Record<string, unknown>): string {
  const encode = (value: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');

  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode(payload)}.signature`;
}

const testAccessToken = buildTestJwt({
  sub: 'user-1',
  email: 'alice@example.com',
  name: 'Alice',
  role: 'player',
});

class TestRobleAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    req.accessToken = testAccessToken;
    req.robleUser = {
      sub: 'user-1',
      email: 'alice@example.com',
      name: 'Alice',
      role: 'player',
    };
    return true;
  }
}

describe('PvPController + RankingController (e2e)', () => {
  let app: INestApplication;
  const matchService = {
    createMatch: jest.fn(),
    joinMatchByCode: jest.fn(),
    joinMatch: jest.fn(),
    makeMove: jest.fn(),
    getMatch: jest.fn(),
    forfeit: jest.fn(),
  };
  const rankingService = {
    getTop20: jest.fn(),
    getMyRanking: jest.fn(),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [PvpController, RankingController],
      providers: [
        {
          provide: MatchService,
          useValue: matchService,
        },
        {
          provide: RankingService,
          useValue: rankingService,
        },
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
        forbidNonWhitelisted: true,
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

  it('rejects invalid create-match payloads before reaching the service', async () => {
    await request(app.getHttpServer())
      .post('/api/pvp/match')
      .set('Authorization', 'Bearer any-token')
      .send({ difficultyKey: 'legendario' })
      .expect(400);

    expect(matchService.createMatch).not.toHaveBeenCalled();
  });

  it('creates standalone matches with valid payloads', async () => {
    matchService.createMatch.mockResolvedValue({
      _id: 'match-1',
      estado: 'WAITING',
    });

    const response = await request(app.getHttpServer())
      .post('/api/pvp/match')
      .set('Authorization', 'Bearer any-token')
      .send({
        difficultyKey: 'medio',
        displayName: 'Alice',
        maxErrores: 4,
      })
      .expect(201);

    expect(matchService.createMatch).toHaveBeenCalledWith(
      undefined,
      'user-1',
      testAccessToken,
      undefined,
      'medio',
      'Alice',
      4,
    );
    expect(response.body).toEqual({
      _id: 'match-1',
      estado: 'WAITING',
    });
  });

  it('requires a join code when joining by code', async () => {
    await request(app.getHttpServer())
      .post('/api/pvp/match/join-by-code')
      .set('Authorization', 'Bearer any-token')
      .send({ displayName: 'Bob' })
      .expect(400);

    expect(matchService.joinMatchByCode).not.toHaveBeenCalled();
  });

  it('delegates join-by-code requests with the authenticated user', async () => {
    matchService.joinMatchByCode.mockResolvedValue({ _id: 'match-2' });

    const response = await request(app.getHttpServer())
      .post('/api/pvp/match/join-by-code')
      .set('Authorization', 'Bearer any-token')
      .send({ joinCode: '48217', displayName: 'Bob' })
      .expect(201);

    expect(matchService.joinMatchByCode).toHaveBeenCalledWith(
      '48217',
      'user-1',
      testAccessToken,
      'Bob',
    );
    expect(response.body).toEqual({ _id: 'match-2' });
  });

  it('validates move coordinates and values before calling the service', async () => {
    await request(app.getHttpServer())
      .post('/api/pvp/match/match-1/move')
      .set('Authorization', 'Bearer any-token')
      .send({
        row: 9,
        col: 0,
        value: 10,
        esCorrecta: true,
      })
      .expect(400);

    expect(matchService.makeMove).not.toHaveBeenCalled();
  });

  it('submits valid moves to the match service', async () => {
    matchService.makeMove.mockResolvedValue({
      esCorrecta: true,
      matchTerminado: false,
    });

    const response = await request(app.getHttpServer())
      .post('/api/pvp/match/match-1/move')
      .set('Authorization', 'Bearer any-token')
      .send({
        row: 2,
        col: 3,
        value: 4,
        esCorrecta: true,
        attemptValues: [1, 4],
      })
      .expect(201);

    expect(matchService.makeMove).toHaveBeenCalledWith(
      'match-1',
      'user-1',
      2,
      3,
      4,
      true,
      testAccessToken,
      [1, 4],
    );
    expect(response.body).toEqual({
      esCorrecta: true,
      matchTerminado: false,
    });
  });

  it('joins a specific match with the current player context', async () => {
    matchService.joinMatch.mockResolvedValue({ _id: 'match-3', estado: 'ACTIVE' });

    const response = await request(app.getHttpServer())
      .post('/api/pvp/match/match-3/join')
      .set('Authorization', 'Bearer any-token')
      .send({ inviteToken: '48217', displayName: 'Bob' })
      .expect(201);

    expect(matchService.joinMatch).toHaveBeenCalledWith(
      'match-3',
      'user-1',
      testAccessToken,
      undefined,
      '48217',
      'Bob',
    );
    expect(response.body).toEqual({ _id: 'match-3', estado: 'ACTIVE' });
  });

  it('returns match state for the authenticated player', async () => {
    matchService.getMatch.mockResolvedValue({ _id: 'match-4', estado: 'ACTIVE' });

    const response = await request(app.getHttpServer())
      .get('/api/pvp/match/match-4')
      .set('Authorization', 'Bearer any-token')
      .expect(200);

    expect(matchService.getMatch).toHaveBeenCalledWith(
      'match-4',
      'user-1',
      testAccessToken,
    );
    expect(response.body).toEqual({ _id: 'match-4', estado: 'ACTIVE' });
  });

  it('delegates forfeits to the match service', async () => {
    matchService.forfeit.mockResolvedValue({
      matchId: 'match-5',
      ganadorId: 'user-2',
      estado: 'FORFEIT',
    });

    const response = await request(app.getHttpServer())
      .post('/api/pvp/match/match-5/forfeit')
      .set('Authorization', 'Bearer any-token')
      .expect(201);

    expect(matchService.forfeit).toHaveBeenCalledWith(
      'match-5',
      'user-1',
      testAccessToken,
    );
    expect(response.body).toEqual({
      matchId: 'match-5',
      ganadorId: 'user-2',
      estado: 'FORFEIT',
    });
  });

  it('returns the global top 20 ranking with the access token from the guard', async () => {
    rankingService.getTop20.mockResolvedValue([{ usuarioId: 'user-1', elo: 1200 }]);

    const response = await request(app.getHttpServer())
      .get('/api/pvp/ranking')
      .set('Authorization', 'Bearer any-token')
      .expect(200);

    expect(rankingService.getTop20).toHaveBeenCalledWith(testAccessToken);
    expect(response.body).toEqual([{ usuarioId: 'user-1', elo: 1200 }]);
  });

  it('returns the current player ranking using the decoded token subject', async () => {
    rankingService.getMyRanking.mockResolvedValue({
      usuarioId: 'user-1',
      elo: 1200,
    });

    const response = await request(app.getHttpServer())
      .get('/api/pvp/ranking/me')
      .set('Authorization', 'Bearer any-token')
      .expect(200);

    expect(rankingService.getMyRanking).toHaveBeenCalledWith(
      'user-1',
      testAccessToken,
    );
    expect(response.body).toEqual({
      usuarioId: 'user-1',
      elo: 1200,
    });
  });
});
