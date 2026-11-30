#!/bin/sh
set -e

node ./node_modules/typeorm/cli.js migration:run -d dist/banco/conexao.js
node dist/banco/seed.js
exec node dist/main.js
