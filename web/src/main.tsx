import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ProvedorSessao, useSessao } from './api/Sessao';
import { Layout } from './componentes/Layout';
import { Login } from './paginas/Login';
import { VisaoGeral } from './paginas/VisaoGeral';
import { Uptime } from './paginas/Uptime';
import { Execucoes } from './paginas/Execucoes';
import { Historico } from './paginas/Historico';
import { PRODUTOS } from './config/ambiente';
import './estilos/global.css';

function Protegida({ children }: { children: React.ReactNode }) {
  const { usuario, carregando } = useSessao();
  const local = useLocation();
  if (carregando) return null;
  if (!usuario) return <Navigate to="/entrar" replace state={{ de: local.pathname }} />;
  return <>{children}</>;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ProvedorSessao>
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
        <Routes>
          <Route path="/entrar" element={<Login />} />
          <Route element={<Protegida><Layout /></Protegida>}>
            <Route index element={<VisaoGeral />} />
            <Route path="uptime" element={<Uptime />} />
            <Route path="execucoes" element={<Navigate to={`/execucoes/${PRODUTOS[0].id}`} replace />} />
            <Route path="execucoes/:produto" element={<Execucoes />} />
            <Route path="historico" element={<Historico />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ProvedorSessao>
  </StrictMode>,
);
