import { createPinia } from 'pinia';
import { createApp } from 'vue';
import { createWebHistory } from 'vue-router';
import App from './App.vue';
import { usarSessao } from './estados/sessao';
import './estilos.css';
import { criarRoteador } from './rotas';

const app = createApp(App);

app.use(createPinia());
void usarSessao().verificar();
app.use(criarRoteador(createWebHistory()));
app.mount('#app');
