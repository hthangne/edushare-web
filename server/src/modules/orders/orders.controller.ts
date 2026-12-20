import { Body, Controller, Get, HttpCode, Param, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { OrdersService } from './orders.service';
import { CheckoutDto } from './orders.dto';
import { JwtAuthGuard, Roles, RolesGuard } from '../../common/auth.guard';

@Controller('api/v1/orders')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post('checkout')
  @Roles('STUDENT', 'ADMIN')
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  checkout(@Req() req: any, @Body() dto: CheckoutDto) {
    return this.ordersService.checkout(req.user, dto, req.ip);
  }

  @Get('me')
  getMyOrders(@Req() req: any) {
    return this.ordersService.getMyOrders(req.user.userId);
  }

  @Get(':ref')
  getByRef(@Req() req: any, @Param('ref') ref: string) {
    return this.ordersService.getOrderByRef(req.user, ref);
  }

  @Post(':ref/cancel')
  @HttpCode(200)
  cancelOrder(@Req() req: any, @Param('ref') ref: string) {
    return this.ordersService.cancelOrder(req.user, ref, req.ip);
  }
}
