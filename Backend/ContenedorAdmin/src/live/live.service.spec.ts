import { LiveService } from './live.service';

describe('LiveService', () => {
  let service: LiveService;

  beforeEach(() => {
    service = new LiveService();
  });

  afterEach(() => {
    service.onModuleDestroy();
  });

  it('records heartbeats and aggregates live sessions by user, mode and difficulty', () => {
    const response = service.recordHeartbeat(
      {
        sub: 'user-1',
        email: 'alice@example.com',
        nombre: 'Alice',
        role: 'admin',
      },
      {
        sessionId: 'browser-1',
        path: '/torneos/torneo-1/jugar',
        difficulty: 'Experto',
      },
    );

    expect(response).toMatchObject({
      ok: true,
      mode: 'torneo',
      difficulty: 'Experto',
      onlineUsers: 1,
      activeSessions: 1,
    });

    const snapshot = service.getSnapshot();
    expect(snapshot.onlineUsers).toBe(1);
    expect(snapshot.activeSessions).toBe(1);
    expect(snapshot.sessionsByMode.torneo).toBe(1);
    expect(snapshot.usersByMode.torneo).toBe(1);
    expect(snapshot.sessionsByDifficulty).toEqual({ Experto: 1 });
    expect(snapshot.currentSessions[0]).toMatchObject({
      sessionId: 'browser-1',
      userId: 'user-1',
      userName: 'Alice',
      mode: 'torneo',
      state: 'playing',
    });
  });

  it('updates existing sessions and notifies subscribers with the latest snapshot', () => {
    const listener = jest.fn();
    const unsubscribe = service.subscribe(listener);

    service.recordHeartbeat(
      {
        sub: 'user-2',
        email: 'bob@example.com',
        name: 'Bob',
        role: 'admin',
      },
      {
        sessionId: 'tab-1',
        path: '/simulacion',
      },
    );

    service.recordHeartbeat(
      {
        sub: 'user-2',
        email: 'bob@example.com',
        name: 'Bob',
        role: 'admin',
      },
      {
        sessionId: 'tab-1',
        mode: 'pvp',
        state: 'finished',
        matchId: 'match-1',
      },
    );

    const snapshot = service.getSnapshot();
    expect(snapshot.activeSessions).toBe(1);
    expect(snapshot.sessionsByMode.pvp).toBe(1);
    expect(snapshot.recentEvents[0]).toMatchObject({
      type: 'updated',
      userId: 'user-2',
      mode: 'pvp',
    });
    expect(listener).toHaveBeenCalled();

    unsubscribe();
    listener.mockClear();
    service.recordHeartbeat(
      {
        sub: 'user-3',
        email: 'carol@example.com',
        role: 'admin',
      },
      {
        sessionId: 'tab-1',
        mode: 'sudoku',
      },
    );
    expect(listener).not.toHaveBeenCalled();
  });
});
