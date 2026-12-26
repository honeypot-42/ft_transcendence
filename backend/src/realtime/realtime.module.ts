import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { RealtimeGateway } from './realtime.gateway';
import { RealtimeService } from './realtime.service';
import { UserConnections } from './user-connections';

// AuthModule exports AuthService, which the handshake uses to check the
// cookie with the same rules as the REST API. Only RealtimeService is
// exported: other modules emit through it, never through the gateway.
@Module({
  imports: [AuthModule],
  providers: [RealtimeGateway, RealtimeService, UserConnections],
  exports: [RealtimeService],
})
export class RealtimeModule {}
