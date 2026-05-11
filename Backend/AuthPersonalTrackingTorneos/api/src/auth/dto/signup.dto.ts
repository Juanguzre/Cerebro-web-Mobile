import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  Matches,
  MinLength,
  Validate,
} from 'class-validator';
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
  @IsEmail({}, { message: 'El correo no es valido' })
  @IsNotEmpty({ message: 'El correo es obligatorio' })
  @Validate(IsNotUniversityEmailConstraint)
  email!: string;

  @ApiProperty({
    example: '12345678Aa!',
    description:
      'Contrasena con al menos 8 caracteres, una mayuscula, una minuscula, un numero y un simbolo',
  })
  @IsString({ message: 'La contrasena debe ser texto' })
  @IsNotEmpty({ message: 'La contrasena es obligatoria' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$_.-])[A-Za-z\d!@#$_.-]{8,}$/, {
    message:
      'La contrasena debe tener minimo 8 caracteres, una mayuscula, una minuscula, un numero y un simbolo permitido (!, @, #, $, _, -, .)',
  })
  password!: string;

  @ApiProperty({
    example: 'Juan Perez',
    description: 'Nombre completo',
  })
  @IsString({ message: 'El nombre debe ser texto' })
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @MinLength(2, { message: 'El nombre debe tener al menos 2 caracteres' })
  name!: string;
}
