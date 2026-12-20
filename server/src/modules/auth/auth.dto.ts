import { IsBoolean, IsEmail, IsString, Matches, MinLength } from 'class-validator';

export class RegisterDto {
  @IsEmail({}, { message: 'Email không đúng định dạng.' })
  email: string;

  @IsString()
  @MinLength(2, { message: 'Họ tên tối thiểu 2 ký tự.' })
  fullName: string;

  @IsString()
  @MinLength(8, { message: 'Mật khẩu tối thiểu 8 ký tự.' })
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).{8,}$/, {
    message: 'Mật khẩu phải gồm ít nhất 8 ký tự, có cả chữ cái và chữ số.',
  })
  password: string;

  @IsBoolean({ message: 'Vui lòng xác nhận đồng ý Chính sách bảo mật.' })
  acceptPrivacy: boolean;
}

export class VerifyOtpDto {
  @IsEmail()
  email: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'Mã OTP phải gồm đúng 6 chữ số.' })
  otp: string;
}

export class ResendOtpDto {
  @IsEmail()
  email: string;
}

export class RequestStudentVerifyDto {
  @IsEmail({}, { message: 'Email sinh viên không đúng định dạng.' })
  studentEmail: string;
}

export class ConfirmStudentVerifyDto {
  @IsEmail({}, { message: 'Email sinh viên không đúng định dạng.' })
  studentEmail: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'Mã OTP phải gồm đúng 6 chữ số.' })
  otp: string;
}

export class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(1)
  password: string;
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(1)
  currentPassword: string;

  @IsString()
  @MinLength(8, { message: 'Mật khẩu mới tối thiểu 8 ký tự.' })
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).{8,}$/, {
    message: 'Mật khẩu mới phải gồm cả chữ cái và chữ số.',
  })
  newPassword: string;
}
