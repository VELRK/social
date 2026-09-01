import { ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { getRequestStore } from '../request-context';
import { AuthUser } from '../../auth/auth.types';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }
    return super.canActivate(context);
  }

  handleRequest<TUser extends AuthUser>(err: Error | undefined, user: TUser) {
    if (err || !user) {
      throw (
        err ??
        new UnauthorizedException({ message: 'Session expired', error_code: 'UNAUTHORIZED' })
      );
    }
    const store = getRequestStore();
    if (store) {
      store.userId = user.userId;
      store.tenantId = user.tenantId;
    }
    return user;
  }
}
