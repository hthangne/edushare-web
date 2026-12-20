import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
} from 'class-validator';

export class CheckoutDto {
  @IsIn(['SINGLE_COURSE', 'GROUP_COURSE', 'SUBSCRIPTION_PLAN', 'PASS_FEE'])
  order_type: 'SINGLE_COURSE' | 'GROUP_COURSE' | 'SUBSCRIPTION_PLAN' | 'PASS_FEE';

  @IsOptional()
  @IsString()
  course_id?: string;

  @IsOptional()
  @IsString()
  plan_code?: string; // EDU_PLUS | EDU_TEAM

  @IsOptional()
  @IsIn(['VNPAY', 'MOMO', 'ZALOPAY', 'SEPAY'])
  payment_method?: 'VNPAY' | 'MOMO' | 'ZALOPAY' | 'SEPAY';

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @IsString({ each: true })
  member_emails?: string[];

  @IsBoolean()
  accept_terms: boolean;
}
