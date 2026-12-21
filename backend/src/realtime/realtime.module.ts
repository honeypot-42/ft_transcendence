import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { WebsocketGateway } from './websocket.gateway';

// AuthModule exports AuthService, which the handshake uses to check the
// cookie with the same rules as the REST API
@Module({
  imports: [AuthModule],
  providers: [WebsocketGateway],
})
export class WebsocketModule {}
