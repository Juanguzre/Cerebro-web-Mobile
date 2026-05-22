import { Test, TestingModule } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { RobleService } from './roble.service';

describe('RobleService', () => {
  let service: RobleService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RobleService,
        {
          provide: HttpService,
          useValue: {
            get: jest.fn(),
            post: jest.fn(),
            put: jest.fn(),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) =>
              key === 'ROBLE_REQUEST_TIMEOUT_MS' ? '8000' : undefined,
            ),
            getOrThrow: jest.fn((key: string) => {
              const values: Record<string, string> = {
                ROBLE_DBNAME: 'roble_db',
                ROBLE_AUTH_BASE: 'https://auth.example.com',
                ROBLE_DB_BASE: 'https://db.example.com',
              };

              return values[key];
            }),
          },
        },
      ],
    }).compile();

    service = module.get<RobleService>(RobleService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
