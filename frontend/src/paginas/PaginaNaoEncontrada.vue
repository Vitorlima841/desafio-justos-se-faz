<template>
  <section class="flex flex-col items-start gap-medio">
    <h1 class="text-3xl font-extrabold text-primaria-forte">
      Página não encontrada
    </h1>
    <p class="text-texto-suave">
      O endereço pode estar errado ou a página pode ter mudado de lugar.
    </p>
    <RouterLink
      :to="{ name: 'inicio' }"
      class="rounded-campo font-bold text-primaria underline"
    >
      Ver as campanhas
    </RouterLink>
  </section>
</template>
