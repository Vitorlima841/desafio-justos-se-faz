import { MigrationInterface, QueryRunner } from 'typeorm';

export class EstruturaInicial1796045615744 implements MigrationInterface {
  name = 'EstruturaInicial1796045615744';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "usuarios" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "nome" character varying(120) NOT NULL,
                "email" character varying(254) NOT NULL,
                "senha_hash" character varying(255) NOT NULL,
                "criado_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "atualizado_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_446adfc18b35418aac32ae0b7b5" UNIQUE ("email"),
                CONSTRAINT "PK_d7281c63c176e152e4c531594a8" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."eventos_pagamento_status_anterior_enum" AS ENUM(
                'PENDENTE',
                'APROVADO',
                'RECUSADO',
                'FALHOU',
                'EXPIRADO',
                'CANCELADO',
                'ESTORNADO'
            )
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."eventos_pagamento_status_novo_enum" AS ENUM(
                'PENDENTE',
                'APROVADO',
                'RECUSADO',
                'FALHOU',
                'EXPIRADO',
                'CANCELADO',
                'ESTORNADO'
            )
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."eventos_pagamento_origem_enum" AS ENUM('API', 'WEBHOOK', 'SIMULACAO', 'USUARIO')
        `);
    await queryRunner.query(`
            CREATE TABLE "eventos_pagamento" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "pagamento_id" uuid NOT NULL,
                "status_anterior" "public"."eventos_pagamento_status_anterior_enum",
                "status_novo" "public"."eventos_pagamento_status_novo_enum" NOT NULL,
                "origem" "public"."eventos_pagamento_origem_enum" NOT NULL,
                "id_evento_externo" character varying(120),
                "dados" jsonb,
                "criado_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_a6362db8c33fe9f8783f87f5944" UNIQUE ("id_evento_externo"),
                CONSTRAINT "PK_1dd401678cfb562e54ea8d103de" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_84d670118ba408e1ab27d98582" ON "eventos_pagamento" ("pagamento_id", "criado_em")
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."pagamentos_metodo_enum" AS ENUM('PIX')
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."pagamentos_status_enum" AS ENUM(
                'PENDENTE',
                'APROVADO',
                'RECUSADO',
                'FALHOU',
                'EXPIRADO',
                'CANCELADO',
                'ESTORNADO'
            )
        `);
    await queryRunner.query(`
            CREATE TYPE "public"."pagamentos_provedor_enum" AS ENUM('JUNTOS_SE_FAZ')
        `);
    await queryRunner.query(`
            CREATE TABLE "pagamentos" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "usuario_id" uuid NOT NULL,
                "campanha_id" uuid NOT NULL,
                "valor" numeric(12, 2) NOT NULL,
                "moeda" character(3) NOT NULL DEFAULT 'BRL',
                "metodo" "public"."pagamentos_metodo_enum" NOT NULL DEFAULT 'PIX',
                "status" "public"."pagamentos_status_enum" NOT NULL DEFAULT 'PENDENTE',
                "provedor" "public"."pagamentos_provedor_enum" NOT NULL DEFAULT 'JUNTOS_SE_FAZ',
                "id_pagamento_provedor" character varying(120),
                "codigo_pix" text,
                "mensagem" character varying(280),
                "motivo_falha" text,
                "criado_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "atualizado_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_13095a517d66ef56344ee500522" UNIQUE ("provedor", "id_pagamento_provedor"),
                CONSTRAINT "PK_0127f8bc8386b0e522c7cc5a9fc" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_0e6bda20687307be1e7ef70da1" ON "pagamentos" ("campanha_id", "status")
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_06f1e27da242d371023fad0f56" ON "pagamentos" ("usuario_id", "criado_em")
        `);
    await queryRunner.query(`
            CREATE TABLE "campanhas" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "slug" character varying(80) NOT NULL,
                "titulo" character varying(120) NOT NULL,
                "descricao" text NOT NULL,
                "valor_meta" numeric(12, 2) NOT NULL,
                "url_imagem" text,
                "ativa" boolean NOT NULL DEFAULT true,
                "criado_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "atualizado_em" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_7c0ae68eaaf3f75ca3e05610f80" UNIQUE ("slug"),
                CONSTRAINT "PK_555b1dc3b81cb8ef0d3887e22b9" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            ALTER TABLE "eventos_pagamento"
            ADD CONSTRAINT "FK_d3d82d4a7d5eaa4a0586a8296dd" FOREIGN KEY ("pagamento_id") REFERENCES "pagamentos"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "pagamentos"
            ADD CONSTRAINT "FK_c04bb986861107c20831d9993ff" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "pagamentos"
            ADD CONSTRAINT "FK_dc868696f8d9fd3709356711b4f" FOREIGN KEY ("campanha_id") REFERENCES "campanhas"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "pagamentos" DROP CONSTRAINT "FK_dc868696f8d9fd3709356711b4f"
        `);
    await queryRunner.query(`
            ALTER TABLE "pagamentos" DROP CONSTRAINT "FK_c04bb986861107c20831d9993ff"
        `);
    await queryRunner.query(`
            ALTER TABLE "eventos_pagamento" DROP CONSTRAINT "FK_d3d82d4a7d5eaa4a0586a8296dd"
        `);
    await queryRunner.query(`
            DROP TABLE "campanhas"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_06f1e27da242d371023fad0f56"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_0e6bda20687307be1e7ef70da1"
        `);
    await queryRunner.query(`
            DROP TABLE "pagamentos"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."pagamentos_provedor_enum"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."pagamentos_status_enum"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."pagamentos_metodo_enum"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_84d670118ba408e1ab27d98582"
        `);
    await queryRunner.query(`
            DROP TABLE "eventos_pagamento"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."eventos_pagamento_origem_enum"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."eventos_pagamento_status_novo_enum"
        `);
    await queryRunner.query(`
            DROP TYPE "public"."eventos_pagamento_status_anterior_enum"
        `);
    await queryRunner.query(`
            DROP TABLE "usuarios"
        `);
  }
}
