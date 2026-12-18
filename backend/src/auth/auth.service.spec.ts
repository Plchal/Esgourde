import { ConflictException } from '@nestjs/common';
import { verify } from 'argon2';
import { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';
import { EmailVerificationService } from './email-verification.service.js';
import type { JwtService } from '@nestjs/jwt';

const dto = {
  email: 'alice@example.com',
  password: 'motdepasse123',
  displayName: 'Alice',
};

function setup() {
  const create = vi.fn();
  const prisma = { user: { create } } as unknown as PrismaService;
  const send = vi.fn();
  const emailVerification = { send } as unknown as EmailVerificationService;
  const jwt = { signAsync: vi.fn() } as unknown as JwtService;
  return {
    service: new AuthService(prisma, emailVerification, jwt),
    create,
    send,
  };
}

describe('AuthService.register', () => {
  it('creates the user and returns it without the password', async () => {
    const { service, create } = setup();
    create.mockResolvedValue({ id: 'user-1', email: dto.email });

    const result = await service.register(dto);

    expect(result).toEqual({
      id: 'user-1',
      email: 'alice@example.com',
      displayName: 'Alice',
    });
  });

  it('stores an argon2id hash, never the password itself', async () => {
    const { service, create } = setup();
    create.mockResolvedValue({ id: 'user-1', email: dto.email });

    await service.register(dto);

    const { data } = create.mock.calls[0][0];
    expect(data.passwordHash).toMatch(/^\$argon2id\$/);
    expect(data.passwordHash).not.toContain(dto.password);
    expect(await verify(data.passwordHash, dto.password)).toBe(true);
  });

  it('creates the profile with the user', async () => {
    const { service, create } = setup();
    create.mockResolvedValue({ id: 'user-1', email: dto.email });

    await service.register(dto);

    const { data } = create.mock.calls[0][0];
    expect(data.profile).toEqual({ create: { displayName: 'Alice' } });
  });

  it('turns a duplicate email into a 409 Conflict', async () => {
    const { service, create } = setup();
    create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await expect(service.register(dto)).rejects.toThrow(ConflictException);
  });

  it('lets the other database errors through', async () => {
    const { service, create } = setup();
    const error = new Error('connection lost');
    create.mockRejectedValue(error);

    await expect(service.register(dto)).rejects.toBe(error);
  });

  it('mails the verification link to the new user', async () => {
    const { service, create, send } = setup();
    create.mockResolvedValue({ id: 'user-1', email: dto.email });

    await service.register(dto);

    expect(send).toHaveBeenCalledWith({ id: 'user-1', email: dto.email });
  });

  it('keeps the account when the mail fails', async () => {
    const { service, create, send } = setup();
    create.mockResolvedValue({ id: 'user-1', email: dto.email });
    send.mockRejectedValue(new Error('SMTP down'));

    await expect(service.register(dto)).resolves.toMatchObject({
      id: 'user-1',
    });
  });

  it('sends no mail when the email is already used', async () => {
    const { service, create, send } = setup();
    create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await expect(service.register(dto)).rejects.toThrow(ConflictException);
    expect(send).not.toHaveBeenCalled();
  });
});
