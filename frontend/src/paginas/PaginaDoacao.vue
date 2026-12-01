<template>
  <section class="flex flex-col items-start gap-medio">
    <h1 class="text-3xl font-extrabold text-primaria-forte">
      Doação registrada
    </h1>
    <p class="max-w-prose text-texto-suave">
      Recebemos o seu pedido. O código PIX e o andamento do pagamento vão
      aparecer aqui em breve.
    </p>
    <RouterLink
      :to="{ name: 'doacoes' }"
      class="rounded-campo font-bold text-primaria underline"
    >
      Ver minhas doações
    </RouterLink>
  </section>
</template>
