import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { RobleService } from '../roble/roble.service';
import { RobleLoginResponse } from '../roble/roble.types';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { Perfil } from 'src/personal-tracking/profiles/interfaces/perfil.interface';

@Injectable()
export class AuthService {
  constructor(private readonly robleService: RobleService) {}

  private getPayloadEmail(payload: unknown): string | null {
    if (!payload || typeof payload !== 'object' || !('email' in payload)) {
      return null;
    }

    const email = String((payload as { email?: unknown }).email ?? '')
      .trim()
      .toLowerCase();

    return email || null;
  }

  private async rejectDeletedProfileEmail(email: string): Promise<void> {
    const perfiles = await this.robleService.readWithPublicToken<Perfil>(
      'Perfil',
      { correo: email },
    );

    if (perfiles?.some((perfil) => perfil.activa === 'Off')) {
      throw new HttpException(
        'El correo no puede ser utilizado porque pertenece a una cuenta borrada o desactivada.',
        HttpStatus.FORBIDDEN,
      );
    }
  }

  async login(email: string, password: string): Promise<RobleLoginResponse> {
    const loginResponse = await this.robleService.login(email, password);

    const userId = loginResponse.user.id;
    const perfil = await this.robleService.read<Perfil>(
      loginResponse.accessToken,
      'Perfil',
      { usuarioId: userId },
    );

    if (perfil && perfil[0]?.activa === 'Off') {
      throw new HttpException(
        'El perfil fue borrado permanentemente.',
        HttpStatus.FORBIDDEN,
      );
    }

    return loginResponse;
  }

  async refresh(refreshToken: string) {
    return this.robleService.refreshToken(refreshToken);
  }

  async signup(payload: unknown) {
    const email = this.getPayloadEmail(payload);
    if (email) {
      await this.rejectDeletedProfileEmail(email);
    }

    return this.robleService.signup(payload);
  }

  async signupDirect(payload: unknown) {
    return this.robleService.signupDirect(payload);
  }

  async verifyEmail(dto: VerifyEmailDto) {
    return this.robleService.verifyEmail(dto);
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    return this.robleService.forgotPassword(dto);
  }

  async resetPassword(dto: ResetPasswordDto) {
    return this.robleService.resetPassword(dto);
  }

  async logout(accessToken: string) {
    return this.robleService.logout(accessToken);
  }

  async listUsers(accessToken: string) {
    return this.robleService.listAuthUsers(accessToken);
  }

  async verifyToken(authHeader: string) {
    if (!authHeader?.startsWith('Bearer ')) {
      throw new Error('Invalid Authorization header');
    }

    const token = authHeader.substring(7).trim();

    return this.robleService.verifyToken(token);
  }
}
