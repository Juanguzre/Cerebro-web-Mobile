import { HttpStatus, Injectable } from '@nestjs/common';
import { RobleService } from '../roble/roble.service';
import { RobleLoginResponse } from '../roble/roble.types';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { Perfil } from 'src/personal-tracking/profiles/interfaces/perfil.interface';
import { HttpException } from '@nestjs/common';

@Injectable()
export class AuthService {
  constructor(private readonly robleService: RobleService) {}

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
        'El perfil está desactivado. Contacte al administrador.',
        HttpStatus.FORBIDDEN,
      );
    }

    return loginResponse;
  }

  async refresh(refreshToken: string) {
    return this.robleService.refreshToken(refreshToken);
  }

  async signup(payload: unknown) {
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
