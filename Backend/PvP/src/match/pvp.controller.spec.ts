import { UnauthorizedException } from '@nestjs/common';
import { PvpController } from './pvp.controller';
import { MatchService } from './match.service';

function buildTestJwt(payload: Record<string, unknown>): string {
  const encode = (value: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');

  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode(payload)}.signature`;
}

describe('PvpController', () => {
  let controller: PvpController;
  let matchService: jest.Mocked<
    Pick<
      MatchService,
      | 'createMatch'
      | 'joinMatchByCode'
      | 'joinMatch'
      | 'makeMove'
      | 'getMatch'
      | 'forfeit'
    >
  >;

  beforeEach(() => {
    matchService = {
      createMatch: jest.fn(),
      joinMatchByCode: jest.fn(),
      joinMatch: jest.fn(),
      makeMove: jest.fn(),
      getMatch: jest.fn(),
      forfeit: jest.fn(),
    };

    controller = new PvpController(matchService as unknown as MatchService);
  });

  it('delegates match creation using the authenticated user id from the token', async () => {
    const token = buildTestJwt({ sub: 'user-1' });
    const req = { accessToken: token } as any;
    const dto = {
      torneoId: 'torneo-1',
      tokenC1: 'token-c1',
      difficultyKey: 'medio',
      displayName: 'Alice',
      maxErrores: 4,
    };
    matchService.createMatch.mockResolvedValue({ _id: 'match-1' } as never);

    const result = await controller.createMatch(req, dto);

    expect(matchService.createMatch).toHaveBeenCalledWith(
      'torneo-1',
      'user-1',
      token,
      'token-c1',
      'medio',
      'Alice',
      4,
    );
    expect(result).toEqual({ _id: 'match-1' });
  });

  it('delegates join-by-code with the current user context', async () => {
    const token = buildTestJwt({ sub: 'user-2' });
    matchService.joinMatchByCode.mockResolvedValue({ _id: 'match-2' } as never);

    const result = await controller.joinMatchByCode(
      { accessToken: token } as any,
      { joinCode: '48217', displayName: 'Maria' },
    );

    expect(matchService.joinMatchByCode).toHaveBeenCalledWith(
      '48217',
      'user-2',
      token,
      'Maria',
    );
    expect(result).toEqual({ _id: 'match-2' });
  });

  it('delegates move submission with validated payload values', async () => {
    const token = buildTestJwt({ sub: 'user-3' });
    matchService.makeMove.mockResolvedValue({ esCorrecta: true } as never);

    const result = await controller.makeMove(
      { accessToken: token } as any,
      'match-9',
      {
        row: 1,
        col: 2,
        value: 7,
        esCorrecta: true,
        attemptValues: [3, 7],
      },
    );

    expect(matchService.makeMove).toHaveBeenCalledWith(
      'match-9',
      'user-3',
      1,
      2,
      7,
      true,
      token,
      [3, 7],
    );
    expect(result).toEqual({ esCorrecta: true });
  });

  it('throws unauthorized when the token does not contain a user id', async () => {
    const token = buildTestJwt({ email: 'no-sub@example.com' });

    await expect(
      controller.getMatch({ accessToken: token } as any, 'match-1'),
    ).rejects.toThrow(UnauthorizedException);

    expect(matchService.getMatch).not.toHaveBeenCalled();
  });
});
