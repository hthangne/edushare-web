import { Module } from '@nestjs/common';
import { SharePassController } from './share-pass.controller';
import { SharePassService } from './share-pass.service';

@Module({
  controllers: [SharePassController],
  providers: [SharePassService],
  exports: [SharePassService],
})
export class SharePassModule {}
