import {
  type CanActivate,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { VariaveisAmbiente } from '../config/variaveis-ambiente.js';

@Injectable()
export class SimulacaoHabilitadaGuard implements CanActivate {
  constructor(
    private readonly config: ConfigService<VariaveisAmbiente, true>,
  ) {}

  canActivate(): boolean {
    if (!this.config.get('PAYMENT_SIMULATION_ENABLED', { infer: true })) {
      throw new ForbiddenException('A simulação de pagamentos está desligada.');
    }

    return true;
  }
}
