import 'reflect-metadata';
import {
  plainToInstance,
  Transform,
  type TransformFnParams,
  Type,
} from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsString,
  IsUrl,
  Matches,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

export enum Ambiente {
  Desenvolvimento = 'development',
  Producao = 'production',
  Teste = 'test',
}

export class VariaveisAmbiente {
  @IsEnum(Ambiente)
  NODE_ENV: Ambiente = Ambiente.Desenvolvimento;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3000;

  @Matches(/^postgres(ql)?:\/\/.+/, {
    message: 'DATABASE_URL deve ser uma URL de conexão postgresql://',
  })
  DATABASE_URL: string;

  @MinLength(32, {
    message: 'JWT_SECRET deve ter pelo menos 32 caracteres',
  })
  JWT_SECRET: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  JWT_EXPIRES_IN_SECONDS: number = 3600;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10)
  TRUST_PROXY_HOPS: number = 0;

  @IsString()
  @MinLength(1)
  CORS_ORIGIN: string = 'http://localhost:5173';

  @IsUrl({
    require_protocol: true,
    protocols: ['http', 'https'],
    require_tld: false,
  })
  JUNTOSEFAZ_BASE_URL: string = 'https://www.juntosefaz.com.br/gateway/api/v1';

  @Matches(/^\S+$/, {
    message:
      'JUNTOSEFAZ_TOKEN é obrigatório e não pode ter espaços nem quebras de linha. Gere o token em https://www.juntosefaz.com.br/gateway/conta e preencha o .env',
  })
  JUNTOSEFAZ_TOKEN: string;

  @Type(() => Number)
  @IsInt()
  @Min(1000)
  @Max(60000)
  JUNTOSEFAZ_TIMEOUT_MS: number = 10000;

  @MinLength(32, {
    message: 'WEBHOOK_SECRET deve ter pelo menos 32 caracteres',
  })
  WEBHOOK_SECRET: string;

  @Transform(converterBooleano)
  @IsBoolean({
    message: 'PAYMENT_SIMULATION_ENABLED deve ser true ou false',
  })
  PAYMENT_SIMULATION_ENABLED: boolean = false;
}

export function validarVariaveisAmbiente(
  valores: Record<string, unknown>,
): VariaveisAmbiente {
  const variaveis = plainToInstance(VariaveisAmbiente, valores, {
    exposeDefaultValues: true,
  });
  const detalhes = validateSync(variaveis, {
    skipMissingProperties: false,
  }).map(
    (erro) =>
      `${erro.property}: ${Object.values(erro.constraints ?? {}).join(', ')}`,
  );

  if (
    variaveis.JWT_SECRET !== undefined &&
    variaveis.JWT_SECRET === variaveis.WEBHOOK_SECRET
  ) {
    detalhes.push('WEBHOOK_SECRET deve ser diferente de JWT_SECRET');
  }

  if (detalhes.length > 0) {
    throw new Error(
      `Variáveis de ambiente inválidas:\n  - ${detalhes.join('\n  - ')}`,
    );
  }

  return variaveis;
}

function converterBooleano({ value: valor }: TransformFnParams): unknown {
  if (valor === 'true') {
    return true;
  }

  return valor === 'false' ? false : valor;
}
