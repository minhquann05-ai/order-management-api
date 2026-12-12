
import {
  IsString,
  IsNotEmpty,
  IsEmail,
  MinLength,
  IsByteLength,
} from 'class-validator';

export class CreateUserDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  @IsByteLength(8, 72)
  password!: string;
}
