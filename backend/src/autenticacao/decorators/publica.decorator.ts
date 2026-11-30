import { SetMetadata } from '@nestjs/common';

export const CHAVE_ROTA_PUBLICA = 'rotaPublica';

export const Publica = () => SetMetadata(CHAVE_ROTA_PUBLICA, true);
