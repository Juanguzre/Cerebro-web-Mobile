import { HealthController } from './health.controller';

describe('HealthController', () => {
  it('returns service status and docs URL from request metadata', () => {
    const controller = new HealthController();

    const result = controller.health({
      protocol: 'https',
      headers: {
        host: 'admin.example.com',
      },
    } as any);

    expect(result).toMatchObject({
      service: 'contenedor-admin',
      status: 'ok',
      docs: 'https://admin.example.com/api/admin/docs',
    });
    expect(new Date(result.timestamp).toString()).not.toBe('Invalid Date');
  });
});
