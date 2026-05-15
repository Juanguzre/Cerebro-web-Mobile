import { IsEmail, IsString, MinLength, Validate } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { ValidatorConstraint, ValidatorConstraintInterface } from 'class-validator';

@ValidatorConstraint({ name: 'isNotUniversityEmail', async: false })
export class IsNotUniversityEmailConstraint implements ValidatorConstraintInterface {
  validate(email: string) {
    const universityDomains = ['@uninorte.edu.co', '@uninorte.co'];
    const lowerEmail = email.toLowerCase();
    return !universityDomains.some(domain => lowerEmail.endsWith(domain));
  }

  defaultMessage() {
    return 'No utilizar la cuenta institucional de la Universidad Del Norte';
  }
}

export class SignupDto {
  @ApiProperty({
    example: 'usuario@ejemplo.com',
    description: 'Correo del usuario',
  })
  @IsEmail()
  @Validate(IsNotUniversityEmailConstraint)
  email!: string;

  @ApiProperty({
    example: '12345678Aa!',
    description:
      'Contraseña con al menos 8 caracteres, una mayuscula, una minúscula, un número y un símbolo',
  })
  @IsString()
  @MinLength(6)
  password!: string;

  @ApiProperty({
    example: 'Juan Pérez',
    description: 'Nombre completo',
  })
  @IsString()
  name!: string;
}
